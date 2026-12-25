
import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
    {
        // Internal public match ID.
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

        // Match lifecycle status.
        status: {
            type: String,
            enum: ["live", "completed", "upcoming"],
            default: "upcoming"
        },

        // Match data source.
        provider: {
            type: String,
            enum: ["simulator", "apish"],
            default: "simulator"
        },

        // External provider match ID.
        providerMatchId: {
            type: String,
            default: undefined
        },

        // Match metadata.
        format: { type: String, default: "" },
        seriesName: { type: String, default: "" },
        season: { type: String, default: "" },
        venue: { type: String, default: "" },
        city: { type: String, default: "" },
        country: { type: String, default: "" },
        matchTitle: { type: String, default: "" },
        providerUrl: { type: String, default: "" },
        startTime: { type: Date, default: null },
        endTime: { type: Date, default: null },
        statusText: { type: String, default: "" },

        // Simulator / local match scoring fields.
        currentInnings: { type: Number, default: 1 },
        currentOver: { type: Number, default: 0 },
        currentBall: { type: Number, default: 0 },
        runs: { type: Number, default: 0 },
        wickets: { type: Number, default: 0 },
        legalBalls: { type: Number, default: 0 },
        lastSeq: { type: Number, default: 0 },

        inningsScores: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        },

        toss: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        // Cached provider commentary.
        providerCommentary: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        providerCommentaryFetched: {
            type: Boolean,
            default: false
        },

        providerCommentaryFetchedAt: {
            type: Date,
            default: null
        },

        // Cached provider Playing XI / squads.
        providerSquads: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        providerSquadsFetchedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);


// Unique provider match ID when it exists.
matchSchema.index(
    {
        provider: 1,
        providerMatchId: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            providerMatchId: { $exists: true }
        }
    }
);


// Efficient provider match filtering and sorting.
matchSchema.index({
    provider: 1,
    status: 1,
    startTime: 1
});


const Match = mongoose.model("Match", matchSchema);

export default Match;
