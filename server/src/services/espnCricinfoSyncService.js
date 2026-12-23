
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { getMatchCommentary } from "./espnCricinfoService.js";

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
    const parts = title.split(/\s+to\s+/i);

    if (parts.length !== 2) {
        return {
            bowler: "",
            batter: ""
        };
    }

    return {
        bowler: parts[0].trim(),
        batter: parts[1].trim()
    };
};

const parseScore = (score = "") => {
    const match = String(score).match(/(\d+)\s*\/\s*(\d+)/);

    if (!match) return null;

    return {
        runs: Number(match[1]),
        wickets: Number(match[2])
    };
};

export const syncProviderMatch = async (
    localMatchId,
    providerMatchId,
    broadcastBall
) => {
    const match = await Match.findOne({
        matchId: localMatchId,
        provider: "apish",
        providerMatchId: String(providerMatchId)
    });

    if (!match) {
        throw new Error(`Provider match not found: ${localMatchId}`);
    }

    const response = await getMatchCommentary(providerMatchId);
    const comments = response.comments || [];

    if (!comments.length) {
        return {
            received: 0,
            saved: 0,
            duplicates: 0
        };
    }

    // API.SH returns newest first. Provider IDs increase chronologically
    // in the sample feed we tested.
    const chronologicalComments = [...comments].sort(
        (a, b) => Number(a.id) - Number(b.id)
    );

    let saved = 0;
    let duplicates = 0;

    for (const item of chronologicalComments) {
        const providerId = String(item.id);

        if (!item.id || !Number.isInteger(Number(item.inning))) {
            continue;
        }

        // Avoid saving a delivery more than once.
        const alreadyExists = await Ball.exists({
            matchId: match._id,
            providerId
        });

        if (alreadyExists) {
            duplicates++;
            continue;
        }

        const { extraType, isLegal } = getExtraDetails(item.extras);
        const { batter, bowler } = getPlayerNames(item.title);

        const batsmanRuns = Number(item.batsman_runs || 0);
        const totalRuns = Number(item.runs ?? batsmanRuns);
        const extras = Math.max(0, totalRuns - batsmanRuns);

        // Provider overs are one-based; our model uses zero-based overs.
        const providerOver = Number(item.over);
        const over = providerOver - 1;

        if (
            !Number.isInteger(over) ||
            over < 0 ||
            !Number.isInteger(Number(item.ball)) ||
            Number(item.ball) < 1
        ) {
            continue;
        }

        // Reserve the next local sequence number.
        const updatedMatch = await Match.findOneAndUpdate(
            { _id: match._id },
            { $inc: { lastSeq: 1 } },
            { returnDocument: "after" }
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
                innings: Number(item.inning),
                over,
                ballNumber: Number(item.ball),
                batter,
                bowler,
                batsmanRuns,
                extras,
                extraType,
                totalRuns,
                isLegal,
                wicket: Boolean(item.is_wicket),
                wicketType: item.dismissal || "",
                commentary: item.comment || "",
                providerExtras: item.extras || {},
                providerTime: item.time ? new Date(item.time) : undefined
            });
        } catch (error) {
            // A duplicate-key error can happen if two syncs overlap.
            if (error.code === 11000) {
                duplicates++;
                continue;
            }

            throw error;
        }

        // Update the current innings scoreboard using the provider score.
        const score = parseScore(item.score);

        const updateFields = {
            currentInnings: Number(item.inning),
            currentOver: over,
            currentBall: Number(item.ball)
        };

        if (score) {
            updateFields.runs = score.runs;
            updateFields.wickets = score.wickets;
        }

        await Match.updateOne(
            { _id: match._id },
            { $set: updateFields }
        );

        // Broadcast only after persistence.
        if (broadcastBall) {
            broadcastBall(localMatchId, ball);
        }

        saved++;
    }

    console.log(
        `API.SH sync | ${localMatchId} | Received: ${comments.length} | Saved: ${saved} | Duplicates: ${duplicates}`
    );

    return {
        received: comments.length,
        saved,
        duplicates
    };
};
