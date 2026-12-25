
import mongoose from "mongoose";

const scorecardSchema = new mongoose.Schema(
    {
        provider: {
            type: String,
            default: "apish"
        },

        providerMatchId: {
            type: String,
            required: true,
            unique: true
        },

        // Complete scorecard returned by API.SH.
        data: {
            type: mongoose.Schema.Types.Mixed,
            required: true
        },

        // When we last fetched this scorecard.
        fetchedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

const Scorecard = mongoose.model("Scorecard", scorecardSchema);

export default Scorecard;
