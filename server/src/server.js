
import dotenv from "dotenv";
dotenv.config();

import { createServer } from "http";
import app from "./app.js";
import connectDB from "./config/db.js";
import { createWebSocketHub } from "./sockets/wsHub.js";
import { startProviderSync } from "./services/providerSyncManager.js";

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

            // Provider polling stays disabled unless explicitly enabled.
            if (process.env.APISH_SYNC_ENABLED === "true") {
                startProviderSync({
                    broadcastBall,
                    intervalMs: 120000
                });
            } else {
                console.log("Provider sync is disabled.");
            }
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
