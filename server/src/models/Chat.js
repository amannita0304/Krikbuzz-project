import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        matchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        text: {
            type: String,
            required: true,
            trim: true,
            maxlength: 500
        }
    },
    {
        timestamps: true
    }
);

chatSchema.index({ matchId: 1, createdAt: -1 });

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;