
import dotenv from "dotenv";
import { createServer } from "http";

import app from "./app.js";
import connectDB from "./config/db.js";
import { createWebSocketHub } from "./sockets/wsHub.js";
import { startProviderSync } from "./services/providerSyncManager.js";


dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();

        const server = createServer(app);

     const {
              broadcastBall,
              broadcastChat,
              broadcastCommentary
        } = createWebSocketHub(server);

         app.locals.broadcastBall = broadcastBall;
        app.locals.broadcastChat = broadcastChat;
        app.locals.broadcastCommentary = broadcastCommentary;

        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);

            // Start provider sync only when explicitly configured.
            const localMatchId = process.env.APISH_SYNC_LOCAL_MATCH_ID;
            const providerMatchId = process.env.APISH_SYNC_PROVIDER_MATCH_ID;

            if (localMatchId && providerMatchId) {
                startProviderSync({
                    localMatchId,
                    providerMatchId,
                    broadcastBall,
                    intervalMs: 120000
                });
            }
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
