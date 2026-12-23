
import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";

const buckets = ["0-5", "6-10", "11+"];

export const getPredictionPoints = (predicted, actual) => {
    const predictedIndex = buckets.indexOf(predicted);
    const actualIndex = buckets.indexOf(actual);

    // Invalid buckets should never receive points.
    if (predictedIndex === -1 || actualIndex === -1) {
        return 0;
    }

    if (predictedIndex === actualIndex) return 10;

    if (Math.abs(predictedIndex - actualIndex) === 1) {
        return 3;
    }

    return 0;
};

const getActualBucket = (totalRuns) => {
    if (totalRuns <= 5) return "0-5";
    if (totalRuns <= 10) return "6-10";
    return "11+";
};

/**
 * Scores predictions for an over once six legal deliveries
 * have been recorded.
 *
 * over is zero-based.
 */
export const scoreCompletedOver = async ({
    matchObjectId,
    innings,
    over
}) => {
    const deliveries = await Ball.find({
        matchId: matchObjectId,
        innings,
        over
    }).sort({ seq: 1 });

    const legalDeliveries = deliveries.filter(
        (ball) => ball.isLegal
    );

    // Do not score an incomplete over.
    if (legalDeliveries.length < 6) {
        return {
            completed: false,
            scored: 0
        };
    }

    // Use the first six legal balls for this over.
    const completedDeliveries = [];
    let legalCount = 0;

    for (const ball of deliveries) {
        completedDeliveries.push(ball);

        if (ball.isLegal) {
            legalCount++;
        }

        if (legalCount === 6) break;
    }

    const totalRuns = completedDeliveries.reduce(
        (sum, ball) => sum + Number(ball.totalRuns || 0),
        0
    );

    const actualBucket = getActualBucket(totalRuns);

    // Only score predictions that have not already been processed.
    const predictions = await Prediction.find({
        matchId: matchObjectId,
        innings,
        over,
        scored: false
    });

    let scored = 0;

    for (const prediction of predictions) {
        const points = getPredictionPoints(
            prediction.bucket,
            actualBucket
        );

        const result = await Prediction.updateOne(
            {
                _id: prediction._id,
                scored: false
            },
            {
                $set: {
                    points,
                    scored: true
                }
            }
        );

        if (result.modifiedCount > 0) {
            scored++;
        }
    }

    console.log(
        `Prediction scoring | Innings ${innings} | Over ${over + 1} | Runs ${totalRuns} | Bucket ${actualBucket} | Scored ${scored}`
    );

    return {
        completed: true,
        totalRuns,
        actualBucket,
        scored
    };
};
