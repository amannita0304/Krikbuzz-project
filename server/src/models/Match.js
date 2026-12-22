import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
    {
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
},
    },
    {
        timestamps: true
    }
);

const Match = mongoose.model("Match", matchSchema);

export default Match;