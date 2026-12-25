
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { getMatchCommentary } from "./espnCricinfoService.js";
import { scoreCompletedOver } from "./predictionScoringService.js";

const getExtraDetails = (extras = {}) => {
    const wides = Number(extras.wides || 0);
    const noBalls = Number(extras.no_balls || 0);
    const byes = Number(extras.byes || 0);
    const legByes = Number(extras.leg_byes || 0);

    let extraType = "none";

    if (wides > 0) extraType = "wide";
    else if (noBalls > 0) extraType = "no-ball";
    else if (byes > 0) extraType = "bye";
    else if (legByes > 0) extraType = "leg-bye";

    return {
        extraType,
        isLegal: wides === 0 && noBalls === 0
    };
};

const getPlayerNames = (title = "") => {
    const parts = String(title).split(/\s+to\s+/i);

    if (parts.length !== 2) {
        return { bowler: "", batter: "" };
    }

    return {
        bowler: parts[0].trim(),
        batter: parts[1].trim()
    };
};

const parseScore = (score = "") => {
    const result = String(score).match(/(\d+)\s*\/\s*(\d+)/);

    if (!result) return null;

    return {
        runs: Number(result[1]),
        wickets: Number(result[2])
    };
};

const parseBoolean = (value) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value === 1;

    if (typeof value === "string") {
        return ["true", "1", "yes"].includes(value.toLowerCase());
    }

    return false;
};

const isMatchResultCommentary = (comment = "") => {
    const text = String(comment).toLowerCase();

    return (
        /\bwin(?:s)? by \d+ runs?\b/.test(text) ||
        /\bwin(?:s)? by \d+ wickets?\b/.test(text) ||
        /\bwon by \d+ runs?\b/.test(text) ||
        /\bwon by \d+ wickets?\b/.test(text) ||
        /\bmatch tied\b/.test(text) ||
        /\bmatch drawn\b/.test(text) ||
        /\bmatch abandoned\b/.test(text) ||
        /\bno result\b/.test(text)
    );
};

export const syncProviderMatch = async (
    localMatchId,
    providerMatchId,
    broadcastBall,
    commentaryResponse = null
) => {
    const match = await Match.findOne({
        matchId: localMatchId,
        provider: "apish",
        providerMatchId: String(providerMatchId)
    });

    if (!match) {
        throw new Error(`Provider match not found: ${localMatchId}`);
    }

    // Reuse the response supplied by providerRoutes.
    // Fetch independently only when no response was supplied.
    const response =
        commentaryResponse ??
        await getMatchCommentary(providerMatchId);

    const comments = response?.comments || [];

    if (!comments.length) {
        return {
            received: 0,
            saved: 0,
            duplicates: 0,
            scoredOvers: 0
        };
    }

    const chronologicalComments = [...comments].sort(
        (a, b) => Number(a.id) - Number(b.id)
    );

    // Ignore invalid deliveries before querying MongoDB.
    const validComments = chronologicalComments.filter((item) => {
        if (
            !item.id ||
            !Number.isInteger(Number(item.inning))
        ) {
            return false;
        }

        const over = Number(item.over) - 1;
        const ballNumber = Number(item.ball);

        return (
            Number.isInteger(over) &&
            over >= 0 &&
            Number.isInteger(ballNumber) &&
            ballNumber >= 1
        );
    });

    // Fetch existing provider IDs in one query instead of
    // executing Ball.exists() separately for every delivery.
    const providerIds = [
        ...new Set(validComments.map((item) => String(item.id)))
    ];

    const existingBalls = providerIds.length
        ? await Ball.find({
            matchId: match._id,
            providerId: { $in: providerIds }
        })
            .select("providerId")
            .lean()
        : [];

    const knownProviderIds = new Set(
        existingBalls.map((ball) => String(ball.providerId))
    );

    let saved = 0;
    let duplicates = 0;
    let scoredOvers = 0;

    let currentInnings = match.currentInnings;
    let legalBalls = match.legalBalls;

    for (const item of validComments) {
        const providerId = String(item.id);

        // Already stored in MongoDB or already processed
        // during this sync.
        if (knownProviderIds.has(providerId)) {
            duplicates++;
            continue;
        }

        const innings = Number(item.inning);
        const providerOver = Number(item.over);
        const ballNumber = Number(item.ball);
        const over = providerOver - 1;

        const { extraType, isLegal } = getExtraDetails(item.extras);
        const { batter, bowler } = getPlayerNames(item.title);

        const batsmanRuns = Number(item.batsman_runs || 0);
        const totalRuns = Number(item.runs ?? batsmanRuns);
        const extras = Math.max(0, totalRuns - batsmanRuns);

        const wicket = parseBoolean(item.is_wicket);
        const score = parseScore(item.score);

        if (innings !== currentInnings) {
            currentInnings = innings;
            legalBalls = 0;
        }

        const previousLegalBalls = legalBalls;

        if (isLegal) {
            legalBalls++;
        }

        const updatedMatch = await Match.findOneAndUpdate(
            { _id: match._id },
            { $inc: { lastSeq: 1 } },
            { new: true }
        );

        if (!updatedMatch) {
            throw new Error("Could not reserve delivery sequence");
        }

        let ball;

        try {
            ball = await Ball.create({
                matchId: match._id,
                seq: updatedMatch.lastSeq,
                providerId,
                innings,
                over,
                ballNumber,
                batter,
                bowler,
                batsmanRuns,
                extras,
                extraType,
                totalRuns,
                isLegal,
                wicket,
                wicketType: item.dismissal || "",
                commentary: item.comment || "",
                providerExtras: item.extras || {},
                providerTime: item.time
                    ? new Date(item.time)
                    : undefined
            });
        } catch (error) {
            if (error.code === 11000) {
                legalBalls = previousLegalBalls;
                knownProviderIds.add(providerId);
                duplicates++;
                continue;
            }

            throw error;
        }

        knownProviderIds.add(providerId);

        const updateFields = {
            currentInnings: innings,
            currentOver: Math.floor(legalBalls / 6),
            currentBall: legalBalls % 6,
            legalBalls
        };

        if (score) {
            updateFields.runs = score.runs;
            updateFields.wickets = score.wickets;
        }

        if (isMatchResultCommentary(item.comment)) {
            updateFields.status = "completed";
            updateFields.statusText = item.comment;
            updateFields.endTime = item.time
                ? new Date(item.time)
                : new Date();
        }

        await Match.updateOne(
            { _id: match._id },
            { $set: updateFields }
        );

        if (broadcastBall) {
            broadcastBall(localMatchId, ball);
        }

        saved++;

        const overCompleted =
            isLegal &&
            previousLegalBalls > 0 &&
            previousLegalBalls % 6 === 5;

        if (overCompleted) {
            const scoringResult = await scoreCompletedOver({
                matchObjectId: match._id,
                innings,
                over
            });

            if (scoringResult.completed) {
                scoredOvers++;

                console.log(
                    `Provider predictions scored | ` +
                    `Innings ${innings} | Over ${over + 1} | ` +
                    `Runs: ${scoringResult.totalRuns} | ` +
                    `Bucket: ${scoringResult.actualBucket} | ` +
                    `Predictions: ${scoringResult.scored}`
                );
            }
        }
    }

    console.log(
        `API.SH sync | ${localMatchId} | ` +
        `Received: ${comments.length} | ` +
        `Saved: ${saved} | ` +
        `Duplicates: ${duplicates} | ` +
        `Scored overs: ${scoredOvers}`
    );

    return {
        received: comments.length,
        saved,
        duplicates,
        scoredOvers
    };
};
