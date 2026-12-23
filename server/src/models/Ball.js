
import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
    {
        matchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        // Internal sequence used by WebSocket replay.
        seq: {
            type: Number,
            required: true
        },

        // Original ID supplied by the cricket data provider.
        providerId: {
            type: String,
            default: undefined
        },

        innings: {
            type: Number,
            required: true
        },

        // Zero-based over, consistent with the simulator.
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
        },

        // Preserve provider-specific information when needed.
        providerExtras: {
            type: mongoose.Schema.Types.Mixed,
            default: undefined
        },

        providerTime: Date
    },
    {
        timestamps: true
    }
);

// Every delivery in a match gets one internal sequence number.
ballSchema.index(
    { matchId: 1, seq: 1 },
    { unique: true }
);

// A provider delivery can only be saved once per match.
// Simulator deliveries have no providerId, so they are unaffected.
ballSchema.index(
    { matchId: 1, providerId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            providerId: { $exists: true }
        }
    }
);

const Ball = mongoose.model("Ball", ballSchema);

export default Ball;
