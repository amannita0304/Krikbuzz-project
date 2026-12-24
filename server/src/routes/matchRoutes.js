
import express from "express";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { startMatchSimulator } from "../services/matchSimulator.js";
import Chat from "../models/Chat.js";
import chatRateLimiter from "../middleware/chatRateLimiter.js";
import { moderateMessage } from "../services/moderationService.js";
import Commentary from "../models/Commentary.js";
import generateMatchAnswer from "../services/matchQAService.js";

const router = express.Router();

// ============================================
// GET ALL MATCHES
// ============================================
router.get("/", async (req, res) => {
    try {
        const matches = await Match.find()
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: matches.length,
            matches
        });

    } catch (error) {
        console.error("Fetch matches error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch matches."
        });
    }
});

// ============================================
// GET MATCH BY ID
// ============================================
router.get("/:id", async (req, res) => {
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

        return res.status(200).json({
            success: true,
            match
        });

    } catch (error) {
        console.error("Fetch match error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch match."
        });
    }
});





// ============================================
// START MATCH SIMULATOR (ADMIN ONLY)
// ============================================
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

        if (match.provider !== "simulator") {
            return res.status(400).json({
                success: false,
                message: "Only simulator matches can be simulated."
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
    req.app.locals.broadcastBall,
    req.app.locals.broadcastCommentary
);

        if (!result.started) {
            return res.status(409).json({
                success: false,
                message: result.message
            });
        }

        return res.status(200).json({
            success: true,
            message: result.message
        });

    } catch (error) {
        console.error("Simulation error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not start simulator."
        });
    }
});

// ============================================
// GET BALL HISTORY
// ============================================
router.get("/:id/balls", async (req, res) => {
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

        const since = Number(req.query.since || 0);

        if (!Number.isInteger(since) || since < 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid sequence number."
            });
        }

        const balls = await Ball.find({
            matchId: match._id,
            seq: { $gt: since }
        })
            .sort({ seq: -1 })
            .limit(100);

        balls.reverse();

        return res.status(200).json({
            success: true,
            balls
        });

    } catch (error) {
        console.error("Ball history error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch ball history."
        });
    }
});

// ============================================
// GET LIVE SCOREBOARD
// ============================================
router.get("/:id/score", async (req, res) => {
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

        const runRate = match.legalBalls > 0
            ? (match.runs / (match.legalBalls / 6)).toFixed(2)
            : "0.00";

        return res.status(200).json({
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
        console.error("Scoreboard error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch scoreboard."
        });
    }
});



// ============================================
// AI MATCH Q&A
// ============================================

router.post("/:id/ask", protect, async (req, res) => {
    try {
        const { question, conversationHistory = [] } = req.body;

        // 1. Validate question
        if (
            typeof question !== "string" ||
            !question.trim() ||
            question.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Question must contain 1-500 characters."
            });
        }

        // 2. Validate conversation history
        if (
            !Array.isArray(conversationHistory) ||
            conversationHistory.length > 10
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation history."
            });
        }

        const validHistory = conversationHistory.every(
            (item) =>
                item &&
                typeof item.question === "string" &&
                typeof item.answer === "string" &&
                item.question.trim().length > 0 &&
                item.question.length <= 500 &&
                item.answer.trim().length > 0 &&
                item.answer.length <= 1000
        );

        if (!validHistory) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation history format."
            });
        }

        // 3. Find match
        const match = await Match.findOne({
            matchId: req.params.id
        });

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found."
            });
        }

        // 4. Fetch top run scorers
        const topBatters = await Ball.aggregate([
            {
                $match: {
                    matchId: match._id,
                    innings: match.currentInnings,
                    batter: { $nin: [null, ""] }
                }
            },
            {
                $group: {
                    _id: "$batter",
                    runs: { $sum: "$batsmanRuns" }
                }
            },
            {
                $sort: { runs: -1 }
            },
            {
                $limit: 10
            }
        ]);

        // 5. Fetch recent deliveries
        const recentBalls = await Ball.find({
            matchId: match._id,
            innings: match.currentInnings
        })
            .sort({ seq: -1 })
            .limit(30)
            .select(
                "seq over ballNumber batter bowler batsmanRuns extras totalRuns extraType wicket wicketType"
            )
            .lean();

        recentBalls.reverse();

        // 6. Prepare match context
        const matchContext = {
            teams: {
                home: match.homeTeam,
                away: match.awayTeam
            },
            status: match.status,
            innings: match.currentInnings,
            score: {
                runs: match.runs,
                wickets: match.wickets,
                overs: `${match.currentOver}.${match.currentBall}`,
                legalBalls: match.legalBalls
            },
            topBatters: topBatters.map((batter) => ({
                name: batter._id,
                runs: batter.runs
            })),
            recentDeliveries: recentBalls
        };

        // 7. Generate contextual AI answer
        const answer = await generateMatchAnswer(
            question.trim(),
            matchContext,
            conversationHistory.slice(-10)
        );

        return res.status(200).json({
            success: true,
            question: question.trim(),
            answer
        });

    } catch (error) {
        console.error("Match Q&A error:", error);

        return res.status(503).json({
            success: false,
            message: "AI Match Q&A is temporarily unavailable."
        });
    }
});



// Get AI commentary history
router.get("/:id/commentary", async (req, res) => {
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

        const commentaries = await Commentary.find({
            matchId: match._id
        })
            .sort({ seq: -1 })
            .limit(50)
            .lean();

        return res.status(200).json({
            success: true,
            commentaries
        });

    } catch (error) {
        console.error("Commentary history error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load commentary history."
        });
    }
});



router.get("/:id/chat", async (req, res) => {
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

        const chats = await Chat.find({
            matchId: match._id
        })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        return res.status(200).json({
            success: true,
            chats: chats.reverse()
        });

    } catch (error) {
        console.error("Chat history error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load chat history."
        });
    }
});




// ============================================
// SEND CHAT MESSAGE
// ============================================
router.post(
    "/:id/chat",
    protect,
    chatRateLimiter,
    async (req, res) => {
        try {
            const { text } = req.body;

            if (
                typeof text !== "string" ||
                !text.trim() ||
                text.trim().length > 300
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Message must contain 1-300 characters."
                });
            }

            const match = await Match.findOne({
                matchId: req.params.id
            });

            if (!match) {
                return res.status(404).json({
                    success: false,
                    message: "Match not found."
                });
            }

            // AI MODERATION
   const isAllowed = await moderateMessage(text.trim());

   if (!isAllowed) {
    return res.status(422).json({
        success: false,
        message: "Your message was rejected by chat moderation."
    });
    }

            const message = await Chat.create({
                matchId: match._id,
                userId: req.user._id,
                name: req.user.name,
                text: text.trim()
            });

            const broadcastChat = req.app.locals.broadcastChat;

if (broadcastChat) {
    broadcastChat(match.matchId, message);
}

            return res.status(201).json({
                success: true,
                message: "Chat message sent successfully.",
                chat: message
            });

        } catch (error) {
    console.error("Chat error:", error);

    return res.status(503).json({
        success: false,
        message: "Chat moderation is temporarily unavailable. Please try again."
    });
}
    }
);


// ============================================
// SUBMIT PREDICTION
// ============================================
router.post("/:id/predictions", protect, async (req, res) => {
    try {
        const { innings, over, bucket } = req.body;

        // 1. Validate request
        const validBuckets = ["0-5", "6-10", "11+"];

        if (
            !Number.isInteger(innings) ||
            !Number.isInteger(over) ||
            innings < 1 ||
            over < 0 ||
            !validBuckets.includes(bucket)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid prediction data."
            });
        }

        // 2. Find match
        const match = await Match.findOne({
            matchId: req.params.id
        });

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found."
            });
        }

        // 3. Match must be live
        if (match.status !== "live") {
            return res.status(400).json({
                success: false,
                message: "Predictions are available only for live matches."
            });
        }

        // 4. Only current upcoming over is allowed
        if (
            innings !== match.currentInnings ||
            over !== match.currentOver
        ) {
            return res.status(400).json({
                success: false,
                message: "You can only predict the current upcoming over."
            });
        }

        // 5. Check if over has already started.
        // This includes wides and no-balls.
        const existingBall = await Ball.exists({
            matchId: match._id,
            innings,
            over
        });

        if (existingBall) {
            return res.status(400).json({
                success: false,
                message: "Predictions are locked. This over has already started."
            });
        }

        // 6. Check existing prediction
        const existingPrediction = await Prediction.exists({
            userId: req.user._id,
            matchId: match._id,
            innings,
            over
        });

        if (existingPrediction) {
            return res.status(409).json({
                success: false,
                message: "You have already predicted for this over."
            });
        }

        // 7. Save prediction
        const prediction = await Prediction.create({
            userId: req.user._id,
            matchId: match._id,
            innings,
            over,
            bucket,
            points: 0,
            scored: false
        });

        return res.status(201).json({
            success: true,
            message: "Prediction submitted successfully!",
            prediction
        });

    } catch (error) {
        // Unique index prevents duplicate submissions
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "You have already predicted for this over."
            });
        }

        console.error("Prediction error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit prediction."
        });
    }
});

// ============================================
// GET MATCH LEADERBOARD
// ============================================
router.get("/:id/leaderboard", async (req, res) => {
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
                    totalPoints: {
                        $sum: "$points"
                    },
                    predictions: {
                        $sum: 1
                    },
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
            success: true,
            matchId: match.matchId,
            leaderboard
        });

    } catch (error) {
        console.error("Leaderboard error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch leaderboard."
        });
    }
});

// ============================================
// EXPORT ROUTER
// ============================================
export default router;
