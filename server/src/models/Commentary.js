
import mongoose from "mongoose";

const commentarySchema = new mongoose.Schema(
    {
        matchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        ballId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Ball",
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

        text: {
            type: String,
            required: true,
            maxlength: 500
        }
    },
    {
        timestamps: true
    }
);

// One commentary per delivery
commentarySchema.index(
    { matchId: 1, seq: 1 },
    { unique: true }
);

export default mongoose.model("Commentary", commentarySchema);
