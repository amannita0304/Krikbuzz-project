
import express from "express";
import Match from "../models/Match.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { startMatchSimulator } from "../services/matchSimulator.js";
import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";
import User from "../models/User.js";

const router = express.Router();

// GET all matches
router.get("/", async (req, res) => {
    try {
        const matches = await Match.find()
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: matches.length,
            matches
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch matches"
        });
    }
});

// GET match by ID
router.get("/:id", async (req, res) => {
    try {
        const match = await Match.findOne({
            matchId: req.params.id
        });

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found"
            });
        }

        res.status(200).json({
            success: true,
            match
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch match"
        });
    }
});


router.post("/:id/simulate", protect, adminOnly, async (req, res) => {
    try {
        const match = await Match.findOne({
            matchId: req.params.id
        });

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found."
            });
        }

        if (match.status !== "live") {
            return res.status(400).json({
                success: false,
                message: "This match is not live."
            });
        }

        const broadcastBall = req.app.locals.broadcastBall;

        if (!broadcastBall) {
            return res.status(500).json({
                success: false,
                message: "WebSocket broadcaster unavailable."
            });
        }

        const result = startMatchSimulator(
            match.matchId,
            broadcastBall
        );

        if (!result.started) {
            return res.status(409).json({
                success: false,
                message: result.message
            });
        }

        res.status(200).json({
            success: true,
            message: result.message
        });

    } catch (error) {
        console.error("Simulation error:", error.message);

        res.status(500).json({
            success: false,
            message: "Could not start simulator."
        });
    }
});


router.get("/:id/balls", async (req, res) => {
    try {
        const match = await Match.findOne({
            matchId: req.params.id
        });

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const since = Number(req.query.since || 0);

        if (!Number.isInteger(since) || since < 0) {
            return res.status(400).json({
                message: "Invalid sequence number"
            });
        }

      const balls = await Ball.find({
    matchId: match._id,
    seq: { $gt: since }
      })
    .sort({ seq: -1 })
    .limit(100);

   balls.reverse();

        res.status(200).json({
            success: true,
            balls
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to fetch ball history"
        });
    }
});

router.get("/:id/score", async (req, res) => {
    try {
        const match = await Match.findOne({
            matchId: req.params.id
        });

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const runRate = match.legalBalls > 0
            ? (match.runs / (match.legalBalls / 6)).toFixed(2)
            : "0.00";

        res.status(200).json({
            success: true,
            score: {
                matchId: match.matchId,
                homeTeam: match.homeTeam,
                awayTeam: match.awayTeam,
                status: match.status,
                innings: match.currentInnings,
                runs: match.runs,
                wickets: match.wickets,
                legalBalls: match.legalBalls,
                overs: `${match.currentOver}.${match.currentBall}`,
                runRate
            }
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to fetch scoreboard"
        });
    }
});

// Submit a prediction
router.post("/:id/predictions", protect, async (req, res) => {
    try {
        const { innings, over, bucket } = req.body;

        // Validate input
        if (
            !Number.isInteger(innings) ||
            !Number.isInteger(over) ||
            over < 0 ||
            !["0-5", "6-10", "11+"].includes(bucket)
        ) {
            return res.status(400).json({
                message: "Invalid prediction data."
            });
        }

        // Find match using its public matchId (e.g. "demo")
        const match = await Match.findOne({
            matchId: req.params.id
        });

        if (!match) {
            return res.status(404).json({
                message: "Match not found."
            });
        }

        if (match.status !== "live") {
            return res.status(400).json({
                message: "Predictions are available only for live matches."
            });
        }

        // Only allow prediction for the current upcoming over
        if (
            innings !== match.currentInnings ||
            over !== match.currentOver
        ) {
            return res.status(400).json({
                message: "You can only predict the current upcoming over."
            });
        }

        // Check whether this over has already started
        const existingBall = await Ball.findOne({
            matchId: match._id,
            innings,
            over
        });

        if (existingBall) {
            return res.status(400).json({
                message: "Predictions are locked. This over has already started."
            });
        }

        // Save prediction
        const prediction = await Prediction.create({
            userId: req.user._id,
            matchId: match._id,
            innings,
            over,
            bucket
        });

        return res.status(201).json({
            message: "Prediction submitted successfully!",
            prediction
        });

    } catch (error) {
        // Duplicate prediction
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already predicted for this over."
            });
        }

        console.error("Prediction error:", error);

        return res.status(500).json({
            message: "Unable to submit prediction."
        });
    }
});

// Get match leaderboard
router.get("/:id/leaderboard", async (req, res) => {
    try {
        const match = await Match.findOne({
            matchId: req.params.id
        });

        if (!match) {
            return res.status(404).json({
                message: "Match not found."
            });
        }

        const leaderboard = await Prediction.aggregate([
            {
                $match: {
                    matchId: match._id,
                    scored: true
                }
            },
            {
                $group: {
                    _id: "$userId",
                    totalPoints: { $sum: "$points" },
                    predictions: { $sum: 1 },
                    correctPredictions: {
                        $sum: {
                            $cond: [
                                { $eq: ["$points", 10] },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            {
                $sort: {
                    totalPoints: -1,
                    correctPredictions: -1
                }
            },
            {
                $lookup: {
                    from: "users",
                    localField: "_id",
                    foreignField: "_id",
                    as: "user"
                }
            },
            {
                $unwind: "$user"
            },
            {
                $project: {
                    _id: 0,
                    userId: "$_id",
                    name: "$user.name",
                    totalPoints: 1,
                    predictions: 1,
                    correctPredictions: 1
                }
            }
        ]);

        return res.status(200).json({
            matchId: match.matchId,
            leaderboard
        });

    } catch (error) {
        console.error("Leaderboard error:", error);

        return res.status(500).json({
            message: "Unable to fetch leaderboard."
        });
    }
});


export default router;
