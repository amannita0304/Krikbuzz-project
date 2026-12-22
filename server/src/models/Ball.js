
import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
    {
        matchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        seq: {
            type: Number,
            required: true
        },

        innings: {
            type: Number,
            required: true
        },

        over: {
            type: Number,
            required: true
        },

        ballNumber: {
            type: Number,
            required: true
        },

        batter: String,

        bowler: String,

        batsmanRuns: {
            type: Number,
            default: 0
        },

        extras: {
            type: Number,
            default: 0
        },

        extraType: {
            type: String,
            enum: ["none", "wide", "no-ball", "bye", "leg-bye"],
            default: "none"
        },

        totalRuns: {
            type: Number,
            default: 0
        },

        isLegal: {
            type: Boolean,
            default: true
        },

        wicket: {
            type: Boolean,
            default: false
        },

        wicketType: String,

        commentary: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

ballSchema.index(
    { matchId: 1, seq: 1 },
    { unique: true }
);

const Ball = mongoose.model("Ball", ballSchema);

export default Ball;