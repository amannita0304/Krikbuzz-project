
import { useEffect, useRef, useState } from "react";
import api from "../services/api";

const useLiveMatch = (matchId, enabled = true) => {
    const [score, setScore] = useState(null);
    const [balls, setBalls] = useState([]);
    const [chatMessages, setChatMessages] = useState([]);
    const [commentaries, setCommentaries] = useState([]);
    const [connected, setConnected] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const lastSeqRef = useRef(0);

    useEffect(() => {
        if (!enabled || !matchId) {
            setLoading(false);
            setConnected(false);
            return;
        }

        let socket;
        let reconnectTimer;
        let reconnectDelay = 2000;
        let shouldReconnect = true;

        lastSeqRef.current = 0;

        setLoading(true);
        setScore(null);
        setBalls([]);
        setChatMessages([]);
        setCommentaries([]);
        setError("");
        setConnected(false);

        const loadMatch = async () => {
            try {
                const [
    scoreResponse,
    ballsResponse,
    commentaryResponse
] = await Promise.all([
    api.get(`/matches/${matchId}/score`),
    api.get(`/matches/${matchId}/balls?since=0`),
    api.get(`/matches/${matchId}/commentary`)
]);

                if (!shouldReconnect) return;

                const fetchedBalls = ballsResponse.data.balls || [];

                const latestSeq = fetchedBalls.reduce(
                    (max, ball) => Math.max(max, ball.seq),
                    0
                );

                lastSeqRef.current = latestSeq;

                setScore(scoreResponse.data.score);

                setCommentaries(
    commentaryResponse.data.commentaries || []
);

                setBalls(
                    [...fetchedBalls]
                        .sort((a, b) => b.seq - a.seq)
                        .slice(0, 10)
                );

            } catch (err) {
                if (!shouldReconnect) return;

                console.error("Match loading failed:", err);
                setError("Unable to load match data.");
            } finally {
                if (shouldReconnect) {
                    setLoading(false);
                }
            }
        };

        const connectWebSocket = () => {
            if (!shouldReconnect) return;

            const wsBase =
                import.meta.env.VITE_WS_URL ||
                `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:5000`;

            const wsUrl =
                `${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;

            socket = new WebSocket(wsUrl);

            socket.onopen = () => {
                if (!shouldReconnect) {
                    socket.close();
                    return;
                }

                console.log("WebSocket connected:", matchId);
                setConnected(true);
                reconnectDelay = 2000;
            };

            socket.onmessage = async (event) => {
                try {
                    const message = JSON.parse(event.data);

                    // Handle live chat messages
                    if (message.type === "chat") {
                        const newMessage = message.chat;

                        if (!newMessage?._id) return;

                        setChatMessages((previous) => {
                            if (
                                previous.some(
                                    (chat) => chat._id === newMessage._id
                                )
                            ) {
                                return previous;
                            }

                            return [...previous, newMessage].slice(-100);
                        });

                        return;
                    }

                    // Handle AI commentary
                    if (message.type === "commentary") {
                        const newCommentary = message.commentary;

                        if (!newCommentary?._id) return;

                        setCommentaries((previous) => {
                            if (
                                previous.some(
                                    (item) => item._id === newCommentary._id
                                )
                            ) {
                                return previous;
                            }

                            return [newCommentary, ...previous].slice(0, 50);
                        });

                        return;
                    }

                    // Handle live ball updates
                    if (message.type !== "ball") return;

                    const newBall = message.ball;

                    if (newBall.seq <= lastSeqRef.current) return;

                    lastSeqRef.current = newBall.seq;

                    setBalls((previous) =>
                        [
                            newBall,
                            ...previous.filter(
                                (ball) => ball.seq !== newBall.seq
                            )
                        ]
                            .sort((a, b) => b.seq - a.seq)
                            .slice(0, 10)
                    );

                    try {
                        const response = await api.get(
                            `/matches/${matchId}/score`
                        );

                        if (shouldReconnect) {
                            setScore(response.data.score);
                        }
                    } catch (err) {
                        console.error("Score refresh failed:", err);
                    }

                } catch (err) {
                    console.error("Invalid WebSocket message:", err);
                }
            };

            socket.onclose = () => {
                setConnected(false);

                if (!shouldReconnect) return;

                reconnectTimer = setTimeout(() => {
                    reconnectDelay = Math.min(
                        reconnectDelay * 2,
                        30000
                    );

                    connectWebSocket();
                }, reconnectDelay);
            };

            socket.onerror = (err) => {
                console.error("WebSocket error:", err);
                socket.close();
            };
        };

        const initialize = async () => {
            await loadMatch();

            if (shouldReconnect) {
                connectWebSocket();
            }
        };

        initialize();

        return () => {
            shouldReconnect = false;

            clearTimeout(reconnectTimer);

            if (socket) {
                socket.close();
            }

            setConnected(false);
        };

    }, [matchId, enabled]);

    return {
        score,
        balls,
        chatMessages,
        setChatMessages,
        commentaries,
        connected,
        loading,
        error
    };
};

export default useLiveMatch;
