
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
import Scorecard from "../models/Scorecard.js";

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
// GET REAL PROVIDER MATCH DETAILS
// ============================================
router.get("/provider/:providerMatchId", async (req, res) => {
    try {
        const { providerMatchId } = req.params;

        const match = await Match.findOne({
            provider: "apish",
            providerMatchId: String(providerMatchId)
        }).lean();

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Provider match not found."
            });
        }

        return res.status(200).json({
            success: true,
            match
        });

    } catch (error) {
        console.error("Provider match details error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch provider match details."
        });
    }
});



// ============================================
// PROVIDER MATCH AI Q&A
// ============================================

router.post(
    "/provider/:providerMatchId/ask",
    protect,
    async (req, res) => {
        try {
            const { providerMatchId } = req.params;
            const { question, conversationHistory = [] } = req.body;

            // 1. Validate question.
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

           // 2. Validate conversation history.
if (
    !Array.isArray(conversationHistory) ||
    conversationHistory.length > 10
) {
    return res.status(400).json({
        success: false,
        message: "Invalid conversation history."
    });
}

const validHistory = conversationHistory.every((item) =>
    item &&
    typeof item.question === "string" &&
    typeof item.answer === "string" &&
    item.question.trim().length > 0 &&
    item.question.trim().length <= 500 &&
    item.answer.trim().length > 0 &&
    item.answer.trim().length <= 12000
);

if (!validHistory) {
    return res.status(400).json({
        success: false,
        message: "Invalid conversation history format."
    });
}
            // 3. Fetch provider match from MongoDB.
            const match = await Match.findOne({
                provider: "apish",
                providerMatchId: String(providerMatchId)
            }).lean();

            if (!match) {
                return res.status(404).json({
                    success: false,
                    message: "Provider match not found."
                });
            }

            // 4. Fetch already-saved scorecard from MongoDB.
            // This does NOT call API.SH.
            const savedScorecard = await Scorecard.findOne({
                providerMatchId: String(providerMatchId)
            }).lean();

            // Support both direct and wrapped response structures.
            const scorecardData =
                savedScorecard?.data?.data ||
                savedScorecard?.data ||
                null;


            

            const scorecardMatch = scorecardData?.match || null;

            // 5. Prepare final match result from scorecard.
            const providerScore = (scorecardMatch?.teams || []).map(
                (item) => ({
                    team: item.team?.name || "Unknown team",
                    score: item.score || item.score_info || null,
                    isWinner: item.is_winner ?? false
                })
            );

            // 6. Prepare detailed innings information.
            const innings = (scorecardData?.innings || []).map(
                (inning) => ({
                    inningsNumber: inning.number,
                    team: inning.team?.name || "Unknown team",

                    score: {
                        runs: inning.runs,
                        wickets: inning.wickets,
                        overs: inning.overs,
                        balls: inning.balls,
                        target: inning.target ?? null,
                        extras: inning.extras || null
                    },

                    batting: (inning.batting || []).map((item) => ({
                        player: item.player?.name || "Unknown player",
                        runs: item.runs,
                        balls: item.balls,
                        fours: item.fours,
                        sixes: item.sixes,
                        strikeRate: item.strike_rate,
                        dismissal: item.dismissal || null,
                        isOut: item.is_out
                    })),

                    bowling: (inning.bowling || []).map((item) => ({
                        player: item.player?.name || "Unknown player",
                        overs: item.overs,
                        maidens: item.maidens,
                        runs: item.runs,
                        wickets: item.wickets,
                        economy: item.economy,
                        dots: item.dots,
                        wides: item.wides,
                        noBalls: item.no_balls
                    })),

                    fallOfWickets: (inning.fall_of_wickets || []).map(
                        (item) => ({
                            wicket: item.wicket,
                            runs: item.runs,
                            overs: item.overs,
                            player: item.player?.name || "Unknown player"
                        })
                    ),

                    partnerships: (inning.partnerships || []).map(
                        (item) => ({
                            player1: item.player1?.name,
                            player2: item.player2?.name,
                            runs: item.runs,
                            balls: item.balls,
                            player1Runs: item.player1_runs,
                            player2Runs: item.player2_runs
                        })
                    )
                })
            );

            // 7. Prepare awards and match milestones.
            const awards = (scorecardData?.awards || []).map(
                (award) => ({
                    type: award.type || award.award_type || null,
                    name:
                        award.player?.name ||
                        award.name ||
                        null,
                    stats: award.inningStats || null
                })
            );

            const matchNotes = scorecardData?.notes?.groups || [];

            // 8. Prepare squads from previously saved MongoDB data.
            const squadData = match.providerSquads || null;

            const squads = squadData
                ? {
                    teams: (squadData.teams || []).map((teamItem) => ({
                        team: teamItem.team?.name || "Unknown team",
                        type: teamItem.type || null,

                        players: (teamItem.players || []).map((player) => ({
                            name: player.name,
                            role: player.role || null,
                            playingRoles: player.playing_roles || [],
                            battingStyles: player.batting_styles || [],
                            bowlingStyles: player.bowling_styles || [],
                            withdrawn: player.is_withdrawn || false
                        }))
                    })),

                    bench: squadData.bench || [],
                    impactPlayers: squadData.impact_players || []
                }
                : "Squad data has not been fetched yet.";

            // 9. Prepare recent commentary.
            const recentCommentary = Array.isArray(
                match.providerCommentary?.comments
            )
                ? match.providerCommentary.comments.slice(-20)
                : [];

            // 10. Build complete AI context.
            const matchContext = {
                match: {
                    providerMatchId: match.providerMatchId,
                    homeTeam: match.homeTeam,
                    awayTeam: match.awayTeam,
                    status: match.status,
                    statusText: match.statusText,
                    format: match.format,
                    series: match.seriesName,
                    season: match.season,
                    venue: match.venue,
                    city: match.city,
                    country: match.country,
                    startTime: match.startTime
                },

                result: providerScore.length > 0
                    ? providerScore
                    : "Full result is not available in the saved scorecard.",

                currentScore: {
                    innings: match.currentInnings,
                    runs: match.runs,
                    wickets: match.wickets,
                    overs: `${match.currentOver}.${match.currentBall}`,
                    legalBalls: match.legalBalls,
                    inningsScores: match.inningsScores || []
                },

                scorecard: innings.length > 0
                    ? innings
                    : "Detailed scorecard is not available yet.",

                awards,

                matchNotes,

                squads,

                recentCommentary
            };

            // 11. Generate answer using the existing Gemini service.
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
            console.error("Provider match Q&A error:", error);

            return res.status(503).json({
                success: false,
                message: "AI Match Q&A is temporarily unavailable."
            });
        }
    }
);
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
        }).select("_id");

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found."
            });
        }

        const since = Number(req.query.since || 0);
        const limit = Number(req.query.limit || 100);
        const latest = req.query.latest === "true";

        if (
            !Number.isSafeInteger(since) ||
            since < 0 ||
            !Number.isSafeInteger(limit) ||
            limit < 1 ||
            limit > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid sequence number or limit."
            });
        }

        let balls;
        let hasMore = false;

        if (latest) {
            // Initial page load: get the most recent deliveries.
            balls = await Ball.find({
                matchId: match._id
            })
                .sort({ seq: -1 })
                .limit(limit)
                .lean();

            balls.reverse();
        } else {
            // Recovery: fetch deliveries after the given sequence.
            const results = await Ball.find({
                matchId: match._id,
                seq: { $gt: since }
            })
                .sort({ seq: 1 })
                .limit(limit + 1)
                .lean();

            hasMore = results.length > limit;
            balls = results.slice(0, limit);
        }

        return res.status(200).json({
            success: true,
            balls,
            hasMore,
            nextSince: balls.length
                ? balls[balls.length - 1].seq
                : since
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
