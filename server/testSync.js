
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "./src/config/db.js";
import Match from "./src/models/Match.js";
import { syncProviderMatch } from "./src/services/espnCricinfoSyncService.js";

const PROVIDER_MATCH_ID = "1543895";
const LOCAL_MATCH_ID = `apish-${PROVIDER_MATCH_ID}`;

const run = async () => {
    try {
        await connectDB();

        // Create the provider match only if it doesn't exist.
        await Match.findOneAndUpdate(
            {
                matchId: LOCAL_MATCH_ID
            },
            {
                $setOnInsert: {
                    matchId: LOCAL_MATCH_ID,
                    homeTeam: "India Women",
                    awayTeam: "South Africa Women",
                    provider: "apish",
                    providerMatchId: PROVIDER_MATCH_ID,
                    status: "live",
                    currentInnings: 2
                }
            },
           {
    upsert: true,
    returnDocument: "after"
}
        );

        console.log("Provider match ready:", LOCAL_MATCH_ID);

        const result = await syncProviderMatch(
            LOCAL_MATCH_ID,
            PROVIDER_MATCH_ID
        );

        console.log("Sync result:", result);

        const match = await Match.findOne({
            matchId: LOCAL_MATCH_ID
        });

        console.log("Updated scoreboard:", {
            matchId: match.matchId,
            innings: match.currentInnings,
            runs: match.runs,
            wickets: match.wickets,
            lastSeq: match.lastSeq
        });

    } catch (error) {
        console.error("Sync test failed:", error.message);
    } finally {
        await mongoose.disconnect();
    }
};

run();
