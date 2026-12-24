
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { scoreCompletedOver } from "./predictionScoringService.js";

const activeSimulators = new Map();
import { generateAndSaveCommentary } from "./commentaryPipeline.js";

const MAX_OVERS = 20;
const MAX_LEGAL_BALLS = MAX_OVERS * 6;
const MAX_WICKETS = 10;
const TEST_MAX_DELIVERIES = 1;

const generateDelivery = () => {
    const outcomes = [0, 0, 1, 1, 1, 2, 2, 3, 4, 6];

    const random = Math.random();

    if (random < 0.04) {
        return {
            batsmanRuns: 0,
            extras: 1,
            extraType: "wide",
            isLegal: false,
            wicket: false
        };
    }

    if (random < 0.07) {
        return {
            batsmanRuns: 0,
            extras: 1,
            extraType: "no-ball",
            isLegal: false,
            wicket: false
        };
    }

    const batsmanRuns =
        outcomes[Math.floor(Math.random() * outcomes.length)];

    const wicket = Math.random() < 0.05;

    return {
        batsmanRuns,
        extras: 0,
        extraType: "none",
        isLegal: true,
        wicket
    };
};

export const startMatchSimulator = (matchId, broadcastBall, broadcastCommentary) => {
    if (activeSimulators.has(matchId)) {
        return {
            started: false,
            message: "Simulator already running."
        };
    }

    let stopped = false;
    let timeout;
    let testDeliveries = 0;

    const stop = () => {
        stopped = true;
        clearTimeout(timeout);
        activeSimulators.delete(matchId);
    };

    const run = async () => {
        if (stopped) return;

        try {
            const match = await Match.findOne({ matchId });

            if (!match || match.status !== "live") {
                stop();
                return;
            }

            // Never simulate a real provider match.
            if (match.provider !== "simulator") {
                stop();
                console.log(
                    `Simulator blocked for provider match: ${matchId}`
                );
                return;
            }

            if (
                match.legalBalls >= MAX_LEGAL_BALLS ||
                match.wickets >= MAX_WICKETS
            ) {
                await Match.updateOne(
                    { _id: match._id, status: "live" },
                    { $set: { status: "completed" } }
                );

                console.log(`Match ${matchId} completed.`);
                stop();
                return;
            }

    if (testDeliveries >= TEST_MAX_DELIVERIES) {
    console.log("One-delivery test completed. Stopping simulator.");
    stop();
    return;
}

testDeliveries++;

            


            const delivery = generateDelivery();

            const updatedMatch = await Match.findOneAndUpdate(
                { _id: match._id, status: "live" },
                { $inc: { lastSeq: 1 } },
                { new: true }
            );

            if (!updatedMatch) {
                stop();
                return;
            }

            const over = Math.floor(match.legalBalls / 6);
            const ballNumber = (match.legalBalls % 6) + 1;

            const totalRuns =
                delivery.batsmanRuns + delivery.extras;

            const newLegalBalls =
                match.legalBalls + (delivery.isLegal ? 1 : 0);

            const newWickets =
                match.wickets + (delivery.wicket ? 1 : 0);

            const inningsCompleted =
                newLegalBalls >= MAX_LEGAL_BALLS ||
                newWickets >= MAX_WICKETS;

            const ball = await Ball.create({
                matchId: match._id,
                seq: updatedMatch.lastSeq,
                innings: match.currentInnings,
                over,
                ballNumber,
                batter: "Demo Batter",
                bowler: "Demo Bowler",
                batsmanRuns: delivery.batsmanRuns,
                extras: delivery.extras,
                extraType: delivery.extraType,
                totalRuns,
                isLegal: delivery.isLegal,
                wicket: delivery.wicket,
                commentary: delivery.wicket
                    ? "OUT! The batter loses their wicket!"
                    : `${totalRuns} run(s) scored.`
            });

        const finalMatch = await Match.findOneAndUpdate(
    { _id: match._id, status: "live" },
    {
        $inc: {
            runs: totalRuns,
            wickets: delivery.wicket ? 1 : 0
        },
        $set: {
            legalBalls: newLegalBalls,
            currentOver: Math.floor(newLegalBalls / 6),
            currentBall: newLegalBalls % 6,
            ...(inningsCompleted
                ? { status: "completed" }
                : {})
        }
    },
    { new: true }
);

            // Broadcast the saved delivery.
            broadcastBall(matchId, ball);
            // Generate AI commentary without blocking live match updates.
                  generateAndSaveCommentary(
    ball,
    finalMatch,
    // Pass the broadcaster into the pipeline.
    broadcastCommentary
);

            console.log(
                `Match ${matchId} | Seq ${ball.seq} | ${over}.${ballNumber} | Runs ${totalRuns}`
            );

            // Score predictions after six legal deliveries.
            const overCompleted =
                delivery.isLegal &&
                newLegalBalls > 0 &&
                newLegalBalls % 6 === 0;

            if (overCompleted) {
                const scoringResult = await scoreCompletedOver({
                    matchObjectId: match._id,
                    innings: match.currentInnings,
                    over
                });

                if (scoringResult.completed) {
                    console.log(
                        `Predictions scored for over ${over + 1}. ` +
                        `Runs: ${scoringResult.totalRuns}, ` +
                        `Bucket: ${scoringResult.actualBucket}, ` +
                        `Predictions: ${scoringResult.scored}`
                    );
                }
            }

            if (inningsCompleted) {
                console.log(
                    `Innings completed: ${newLegalBalls} legal balls, ${newWickets} wickets.`
                );

                stop();
                return;
            }

        } catch (error) {
            console.error("Simulator error:", error.message);
        }

        if (!stopped) {
            timeout = setTimeout(run, 3000);
        }
    };

    activeSimulators.set(matchId, stop);

    timeout = setTimeout(run, 3000);

    return {
        started: true,
        message: "Simulator started."
    };
};
