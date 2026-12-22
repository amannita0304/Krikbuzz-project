
import dotenv from "dotenv";
import { createServer } from "http";

import app from "./app.js";
import connectDB from "./config/db.js";
import { createWebSocketHub } from "./sockets/wsHub.js";



dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {

    try {

        // Connect MongoDB
        await connectDB();

        // Create HTTP server
        const server = createServer(app);

        // Attach WebSocket
        const { wss, broadcastBall } = createWebSocketHub(server);

        app.locals.broadcastBall = broadcastBall;

        // Start listening
        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {

        console.error("Server startup failed:", error.message);
        process.exit(1);

    }
};

startServer();
