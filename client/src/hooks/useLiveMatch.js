
import { useEffect, useRef, useState } from "react";
import api from "../services/api";

const useLiveMatch = (matchId, enabled = true) => {
    const [state, setState] = useState({
        score: null,
        balls: [],
        chatMessages: [],
        commentaries: [],
        connected: false,
        loading: Boolean(enabled && matchId),
        error: ""
    });

    const lastSeqRef = useRef(0);

    useEffect(() => {
        if (!enabled || !matchId) {
            return;
        }

        let socket = null;
        let reconnectTimer = null;
        let scoreRefreshTimer = null;
        let reconnectDelay = 2000;
        let active = true;

        let messageQueue = Promise.resolve();

        lastSeqRef.current = 0;

        const updateState = (updater) => {
            if (active) {
                setState((previous) => updater(previous));
            }
        };

        // ------------------------------------------
        // UPDATE BALLS
        // ------------------------------------------

        const updateBalls = (incomingBalls) => {
            if (!incomingBalls?.length) return;

            updateState((previous) => {
                const merged = new Map();

                [...previous.balls, ...incomingBalls].forEach((ball) => {
                    if (ball?.seq != null) {
                        merged.set(ball.seq, ball);
                    }
                });

                return {
                    ...previous,
                    balls: [...merged.values()]
                        .sort((a, b) => b.seq - a.seq)
                        .slice(0, 10)
                };
            });
        };

        // ------------------------------------------
        // EVENT QUEUE
        // ------------------------------------------

        const enqueue = (task) => {
            messageQueue = messageQueue
                .then(async () => {
                    if (active) {
                        await task();
                    }
                })
                .catch((err) => {
                    console.error(
                        "Live event processing failed:",
                        err
                    );
                });

            return messageQueue;
        };

        // ------------------------------------------
        // SCORE REFRESH
        // ------------------------------------------

        const refreshScore = async () => {
            if (!active) return;

            try {
                const response = await api.get(
                    `/matches/${matchId}/score`
                );

                updateState((previous) => ({
                    ...previous,
                    score: response.data.score
                }));
            } catch (err) {
                console.error("Score refresh failed:", err);
            }
        };

        const scheduleScoreRefresh = () => {
            clearTimeout(scoreRefreshTimer);

            scoreRefreshTimer = setTimeout(() => {
                if (active) {
                    refreshScore();
                }
            }, 300);
        };

        // ------------------------------------------
        // RECOVER MISSED BALLS
        // ------------------------------------------

        const recoverMissingBalls = async (since) => {
            let cursor = since;
            let recovered = false;

            try {
                while (active) {
                    const response = await api.get(
                        `/matches/${matchId}/balls?since=${cursor}&limit=100`
                    );

                    if (!active) return recovered;

                    const data = response.data;
                    const page = data.balls || [];

                    if (page.length === 0) break;

                    const sortedBalls = [...page].sort(
                        (a, b) => a.seq - b.seq
                    );

                    updateBalls(sortedBalls);

                    const pageLastSeq =
                        sortedBalls[sortedBalls.length - 1].seq;

                    lastSeqRef.current = Math.max(
                        lastSeqRef.current,
                        pageLastSeq
                    );

                    recovered = true;

                    if (
                        !data.hasMore ||
                        data.nextSince <= cursor
                    ) {
                        break;
                    }

                    cursor = data.nextSince;
                }
            } catch (err) {
                console.error("Ball recovery failed:", err);
            }

            return recovered;
        };

        // ------------------------------------------
        // PROCESS INCOMING BALL
        // ------------------------------------------

        const processBall = async (newBall) => {
            if (
                !newBall ||
                !Number.isSafeInteger(newBall.seq) ||
                newBall.seq <= lastSeqRef.current
            ) {
                return;
            }

            if (newBall.seq > lastSeqRef.current + 1) {
                await recoverMissingBalls(lastSeqRef.current);
            }

            if (!active) return;

            if (newBall.seq > lastSeqRef.current) {
                updateBalls([newBall]);
                lastSeqRef.current = newBall.seq;
            }

            scheduleScoreRefresh();
        };

        // ------------------------------------------
        // INITIAL MATCH DATA
        // ------------------------------------------

        const loadMatch = async () => {
            try {
                const [
                    scoreResponse,
                    ballsResponse,
                    commentaryResponse
                ] = await Promise.all([
                    api.get(`/matches/${matchId}/score`),

                    api.get(
                        `/matches/${matchId}/balls?latest=true&limit=100`
                    ),

                    api.get(`/matches/${matchId}/commentary`)
                ]);

                if (!active) return;

                const fetchedBalls =
                    ballsResponse.data.balls || [];

                const latestSeq = fetchedBalls.reduce(
                    (max, ball) => Math.max(max, ball.seq),
                    0
                );

                lastSeqRef.current = latestSeq;

                updateState((previous) => ({
                    ...previous,
                    score: scoreResponse.data.score,
                    commentaries:
                        commentaryResponse.data.commentaries || [],
                    balls: [...fetchedBalls]
                        .sort((a, b) => b.seq - a.seq)
                        .slice(0, 10)
                }));
            } catch (err) {
                if (!active) return;

                console.error("Match loading failed:", err);

                updateState((previous) => ({
                    ...previous,
                    error: "Unable to load match data."
                }));
            } finally {
                updateState((previous) => ({
                    ...previous,
                    loading: false
                }));
            }
        };

        // ------------------------------------------
        // WEBSOCKET CONNECTION
        // ------------------------------------------

        const connectWebSocket = () => {
            if (!active) return;

            const wsBase =
                import.meta.env.VITE_WS_URL ||
                `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:5000`;

            const wsUrl =
                `${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;

            const ws = new WebSocket(wsUrl);

            socket = ws;

            ws.onopen = () => {
                if (!active) {
                    ws.close();
                    return;
                }

                console.log(
                    "WebSocket connected:",
                    matchId
                );

                updateState((previous) => ({
                    ...previous,
                    connected: true
                }));

                reconnectDelay = 2000;

                enqueue(async () => {
                    await recoverMissingBalls(lastSeqRef.current);
                    await refreshScore();
                });
            };

            ws.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data);

                    if (message.type === "chat") {
                        const newMessage = message.chat;

                        if (!newMessage?._id) return;

                        updateState((previous) => {
                            if (
                                previous.chatMessages.some(
                                    (item) => item._id === newMessage._id
                                )
                            ) {
                                return previous;
                            }

                            return {
                                ...previous,
                                chatMessages: [
                                    ...previous.chatMessages,
                                    newMessage
                                ].slice(-100)
                            };
                        });

                        return;
                    }

                    if (message.type === "commentary") {
                        const newCommentary = message.commentary;

                        if (!newCommentary?._id) return;

                        updateState((previous) => {
                            if (
                                previous.commentaries.some(
                                    (item) => item._id === newCommentary._id
                                )
                            ) {
                                return previous;
                            }

                            return {
                                ...previous,
                                commentaries: [
                                    newCommentary,
                                    ...previous.commentaries
                                ].slice(0, 50)
                            };
                        });

                        return;
                    }

                    if (message.type === "ball") {
                        enqueue(() =>
                            processBall(message.ball)
                        );
                    }
                } catch (err) {
                    console.error(
                        "Invalid WebSocket message:",
                        err
                    );
                }
            };

            ws.onclose = () => {
                if (!active) return;

                updateState((previous) => ({
                    ...previous,
                    connected: false
                }));

                reconnectTimer = setTimeout(() => {
                    reconnectDelay = Math.min(
                        reconnectDelay * 2,
                        30000
                    );

                    connectWebSocket();
                }, reconnectDelay);
            };

            ws.onerror = (err) => {
                console.error("WebSocket error:", err);
                ws.close();
            };
        };

        // ------------------------------------------
        // INITIALIZATION
        // ------------------------------------------

        const initialize = async () => {
            await loadMatch();

            if (active) {
                connectWebSocket();
            }
        };

        initialize();

        // ------------------------------------------
        // CLEANUP
        // ------------------------------------------

        return () => {
            active = false;

            clearTimeout(reconnectTimer);
            clearTimeout(scoreRefreshTimer);

            if (socket) {
                socket.close();
            }
        };
    }, [matchId, enabled]);

    return {
        ...state,
        setChatMessages: (updater) => {
            setState((previous) => ({
                ...previous,
                chatMessages:
                    typeof updater === "function"
                        ? updater(previous.chatMessages)
                        : updater
            }));
        }
    };
};

export default useLiveMatch;