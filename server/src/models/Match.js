
import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
    {
        // Public ID used in API routes and WebSocket connections.
        matchId: {
            type: String,
            required: true,
            unique: true
        },

        homeTeam: {
            type: String,
            required: true
        },

        awayTeam: {
            type: String,
            required: true
        },

        status: {
            type: String,
            enum: ["live", "completed", "upcoming"],
            default: "live"
        },

        // demo = simulator; apish = real provider feed.
        provider: {
            type: String,
            enum: ["simulator", "apish"],
            default: "simulator"
        },

        // Original match ID from API.SH.
        providerMatchId: {
            type: String,
            default: undefined
        },

        currentInnings: {
            type: Number,
            default: 1
        },

        currentOver: {
            type: Number,
            default: 0
        },

        currentBall: {
            type: Number,
            default: 0
        },

        runs: {
            type: Number,
            default: 0
        },

        wickets: {
            type: Number,
            default: 0
        },

        legalBalls: {
            type: Number,
            default: 0
        },

        lastSeq: {
            type: Number,
            default: 0
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate provider matches.
matchSchema.index(
    { provider: 1, providerMatchId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            providerMatchId: { $exists: true }
        }
    }
);

const Match = mongoose.model("Match", matchSchema);

export default Match;
