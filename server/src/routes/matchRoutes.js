
import express from "express";
import Match from "../models/Match.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { startMatchSimulator } from "../services/matchSimulator.js";
import Ball from "../models/Ball.js";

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


export default router;
