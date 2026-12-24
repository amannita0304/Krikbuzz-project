
import { WebSocketServer } from "ws";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

export const createWebSocketHub = (server) => {
    const wss = new WebSocketServer({
        server,
        path: "/ws"
    });

    wss.on("connection", async (socket, request) => {
        try {
            const url = new URL(request.url, "http://localhost");

            const matchId = url.searchParams.get("matchId");
            const since = Number(url.searchParams.get("since") || 0);

            if (
                !matchId ||
                !Number.isSafeInteger(since) ||
                since < 0
            ) {
                socket.close(1008, "Invalid matchId or sequence");
                return;
            }

            const match = await Match.findOne({ matchId });

            if (!match) {
                socket.close(1008, "Match not found");
                return;
            }

            socket.matchId = matchId;

            console.log(`Fan connected to match: ${matchId}`);

            const missedBalls = await Ball.find({
                matchId: match._id,
                seq: { $gt: since }
            })
                .sort({ seq: 1 })
                .limit(500);

            for (const ball of missedBalls) {
                if (socket.readyState !== 1) break;

                socket.send(JSON.stringify({
                    type: "ball",
                    ball: ball.toObject()
                }));
            }

        } catch (error) {
            console.error("WebSocket connection error:", error.message);
            socket.close(1011, "Internal server error");
        }
    });

    // Existing ball broadcaster — preserved
    const broadcastBall = (matchId, ball) => {
        const message = JSON.stringify({
            type: "ball",
            ball: ball.toObject
                ? ball.toObject()
                : ball
        });

        wss.clients.forEach((client) => {
            if (
                client.readyState === 1 &&
                client.matchId === matchId
            ) {
                client.send(message);
            }
        });
    };

    // NEW: Chat broadcaster
    const broadcastChat = (matchId, chat) => {
        const message = JSON.stringify({
            type: "chat",
            chat: chat.toObject
                ? chat.toObject()
                : chat
        });

        wss.clients.forEach((client) => {
            if (
                client.readyState === 1 &&
                client.matchId === matchId
            ) {
                client.send(message);
            }
        });
    };


    const broadcastCommentary = (matchId, commentary) => {
    const message = JSON.stringify({
        type: "commentary",
        commentary: commentary.toObject
            ? commentary.toObject()
            : commentary
    });

    wss.clients.forEach((client) => {
        if (
            client.readyState === 1 &&
            client.matchId === matchId
        ) {
            client.send(message);
        }
    });
};

    console.log("WebSocket hub initialized");

return {
    wss,
    broadcastBall,
    broadcastChat,
    broadcastCommentary
};
};
