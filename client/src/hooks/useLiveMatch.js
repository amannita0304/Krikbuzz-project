import { useEffect, useState } from "react";
import api from "../services/api";

const useLiveMatch = (matchId) => {
    const [score, setScore] = useState(null);
    const [balls, setBalls] = useState([]);
    const [connected, setConnected] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let socket;

        const loadMatch = async () => {
            try {
                const [scoreResponse, ballsResponse] = await Promise.all([
                    api.get(`/matches/${matchId}/score`),
                    api.get(`/matches/${matchId}/balls?since=0`)
                ]);

                setScore(scoreResponse.data.score);
                setBalls(ballsResponse.data.balls.slice(-10).reverse());
                setError("");
            } catch (err) {
                setError("Unable to load match data.");
            } finally {
                setLoading(false);
            }
        };

        loadMatch();

        socket = new WebSocket(
            `ws://${window.location.host}/ws?matchId=${matchId}&since=0`
        );

        socket.onopen = () => setConnected(true);

        socket.onmessage = async (event) => {
            const message = JSON.parse(event.data);

            if (message.type !== "ball") return;

            setBalls((previous) => [
                message.ball,
                ...previous.filter(
                    (ball) => ball.seq !== message.ball.seq
                )
            ].slice(0, 10));

            try {
                const response = await api.get(`/matches/${matchId}/score`);
                setScore(response.data.score);
            } catch (err) {
                console.error("Score refresh failed:", err);
            }
        };

        socket.onclose = () => setConnected(false);
        socket.onerror = () => setConnected(false);

        return () => {
            if (socket) socket.close();
        };
    }, [matchId]);

    return { score, balls, connected, loading, error };
};

export default useLiveMatch;