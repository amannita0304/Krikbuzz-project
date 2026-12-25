
import { WebSocketServer } from "ws";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

const BATCH_SIZE = 500;

const sendToSocket = (socket, payload) => {
    if (socket.readyState !== 1) return false;

    try {
        socket.send(JSON.stringify(payload), (error) => {
            if (error) {
                socket.terminate();
            }
        });

        return true;
    } catch (error) {
        socket.terminate();
        return false;
    }
};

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

            // Start queuing live balls immediately.
            // This prevents events from being lost during DB lookup/replay.
            socket.matchId = matchId;
            socket.replaying = true;
            socket.pendingBalls = new Map();
            socket.lastSentSeq = since;

            const match = await Match.findOne({ matchId }).select("_id");

            if (!match) {
                socket.close(1008, "Match not found");
                return;
            }

            console.log(`Fan connected to match: ${matchId}`);

            // Replay every missed ball using pagination.
            let cursor = since;

            while (socket.readyState === 1) {
                const missedBalls = await Ball.find({
                    matchId: match._id,
                    seq: { $gt: cursor }
                })
                    .sort({ seq: 1 })
                    .limit(BATCH_SIZE)
                    .lean();

                if (missedBalls.length === 0) {
                    break;
                }

                for (const ball of missedBalls) {
                    if (socket.readyState !== 1) break;

                    if (ball.seq <= socket.lastSentSeq) {
                        continue;
                    }

                    const sent = sendToSocket(socket, {
                        type: "ball",
                        ball
                    });

                    if (sent) {
                        socket.lastSentSeq = ball.seq;
                    }
                }

                cursor = missedBalls[missedBalls.length - 1].seq;

                if (missedBalls.length < BATCH_SIZE) {
                    break;
                }
            }

            if (socket.readyState !== 1) return;

            // Flush live balls received while replay was running.
            // No await here: the queue is flushed synchronously.
            const pendingBalls = [...socket.pendingBalls.values()]
                .sort((a, b) => a.seq - b.seq);

            for (const ball of pendingBalls) {
                if (socket.readyState !== 1) break;

                if (ball.seq <= socket.lastSentSeq) {
                    continue;
                }

                const sent = sendToSocket(socket, {
                    type: "ball",
                    ball
                });

                if (sent) {
                    socket.lastSentSeq = ball.seq;
                }
            }

            socket.pendingBalls.clear();
            socket.replaying = false;

            console.log(`WebSocket replay completed: ${matchId}`);

        } catch (error) {
            console.error(
                "WebSocket connection error:",
                error.message
            );

            socket.close(1011, "Internal server error");
        }
    });

    // Ball broadcaster with replay coordination.
    const broadcastBall = (matchId, ball) => {
        const normalizedBall = ball.toObject
            ? ball.toObject()
            : ball;

        const message = {
            type: "ball",
            ball: normalizedBall
        };

        wss.clients.forEach((client) => {
            if (
                client.readyState !== 1 ||
                client.matchId !== matchId
            ) {
                return;
            }

            // Queue live events until historical replay finishes.
            if (client.replaying) {
                client.pendingBalls.set(
                    normalizedBall.seq,
                    normalizedBall
                );

                return;
            }

            // Prevent duplicate or stale delivery.
            if (normalizedBall.seq <= client.lastSentSeq) {
                return;
            }

            if (sendToSocket(client, message)) {
                client.lastSentSeq = normalizedBall.seq;
            }
        });
    };

    // Chat broadcaster.
    const broadcastChat = (matchId, chat) => {
        const message = {
            type: "chat",
            chat: chat.toObject
                ? chat.toObject()
                : chat
        };

        wss.clients.forEach((client) => {
            if (
                client.readyState === 1 &&
                client.matchId === matchId
            ) {
                sendToSocket(client, message);
            }
        });
    };

    // Commentary broadcaster.
    const broadcastCommentary = (matchId, commentary) => {
        const message = {
            type: "commentary",
            commentary: commentary.toObject
                ? commentary.toObject()
                : commentary
        };

        wss.clients.forEach((client) => {
            if (
                client.readyState === 1 &&
                client.matchId === matchId
            ) {
                sendToSocket(client, message);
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
