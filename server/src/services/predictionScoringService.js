import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";
import { getPredictionPoints } from "./predictionService.js";

export const scorePredictionsForOver = async (
    matchId,
    innings,
    over
) => {
    // Fetch all deliveries from this over
    const balls = await Ball.find({
        matchId,
        innings,
        over
    });

    // Count only legal deliveries
    const legalBalls = balls.filter(ball => ball.isLegal).length;

    // An over is complete after 6 legal deliveries
    if (legalBalls < 6) {
        return;
    }

    // Calculate total runs, including extras
    const totalRuns = balls.reduce(
        (sum, ball) => sum + ball.totalRuns,
        0
    );

    // Convert actual runs into a bucket
    let actualBucket;

    if (totalRuns <= 5) {
        actualBucket = "0-5";
    } else if (totalRuns <= 10) {
        actualBucket = "6-10";
    } else {
        actualBucket = "11+";
    }

    // Fetch predictions that haven't been scored
    const predictions = await Prediction.find({
        matchId,
        innings,
        over,
        scored: false
    });

    // Score each prediction
    for (const prediction of predictions) {
        prediction.points = getPredictionPoints(
            prediction.bucket,
            actualBucket
        );

        prediction.scored = true;

        await prediction.save();
    }

    console.log(
        `Over ${over + 1} completed. Runs: ${totalRuns}, Bucket: ${actualBucket}`
    );
};