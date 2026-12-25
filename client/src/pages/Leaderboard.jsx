
import { useCallback, useEffect, useState } from "react";
import { Trophy, RefreshCw, Medal } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../services/api";

function Leaderboard() {
    const [leaderboard, setLeaderboard] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const matchId = "prediction-test";

    const fetchLeaderboard = useCallback(async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            }

            const response = await api.get(
                `/matches/${matchId}/leaderboard`
            );

            setLeaderboard(response.data.leaderboard || []);
            setError("");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load leaderboard."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        let active = true;

        const loadLeaderboard = async () => {
            try {
                const response = await api.get(
                    `/matches/${matchId}/leaderboard`
                );

                if (!active) return;

                setLeaderboard(response.data.leaderboard || []);
                setError("");
            } catch (err) {
                if (!active) return;

                setError(
                    err.response?.data?.message ||
                    "Unable to load leaderboard."
                );
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        loadLeaderboard();

        const interval = setInterval(() => {
            if (active) {
                fetchLeaderboard();
            }
        }, 10000);

        return () => {
            active = false;
            clearInterval(interval);
        };
    }, [fetchLeaderboard]);

    return (
        <div className="min-h-screen bg-slate-950 text-white">
            <Navbar />

            <div className="max-w-5xl mx-auto px-4 py-10">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <div className="flex items-center gap-2 text-yellow-400 mb-2">
                            <Trophy size={24} />
                            <span className="font-semibold">
                                Krikbuzz Rankings
                            </span>
                        </div>

                        <h1 className="text-3xl font-bold">
                            Leaderboard
                        </h1>

                        <p className="text-slate-400 mt-2">
                            Compete with fans and climb the rankings.
                        </p>
                    </div>

                    <button
                        onClick={() => fetchLeaderboard(true)}
                        disabled={refreshing}
                        className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 px-4 py-2 rounded-lg"
                    >
                        <RefreshCw
                            size={17}
                            className={refreshing ? "animate-spin" : ""}
                        />
                        {refreshing ? "Refreshing..." : "Refresh"}
                    </button>
                </div>

                {loading ? (
                    <p className="text-slate-400">
                        Loading leaderboard...
                    </p>
                ) : error ? (
                    <p className="text-red-400">{error}</p>
                ) : leaderboard.length === 0 ? (
                    <p className="text-slate-400">
                        No predictions have been scored yet.
                    </p>
                ) : (
                    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                        <div className="grid grid-cols-4 gap-2 px-5 py-4 text-slate-400 text-sm border-b border-slate-800">
                            <span>Rank</span>
                            <span>Player</span>
                            <span className="text-center">Correct</span>
                            <span className="text-right">Points</span>
                        </div>

                        {leaderboard.map((player, index) => (
                            <div
                                key={player.userId}
                                className="grid grid-cols-4 gap-2 px-5 py-5 items-center border-b border-slate-800 last:border-0"
                            >
                                <div className="flex items-center gap-2">
                                    {index < 3 ? (
                                        <Medal
                                            size={20}
                                            className="text-yellow-400"
                                        />
                                    ) : (
                                        <span className="text-slate-400">
                                            #{index + 1}
                                        </span>
                                    )}
                                </div>

                                <span className="font-medium truncate">
                                    {player.name}
                                </span>

                                <span className="text-center text-green-400">
                                    {player.correctPredictions}
                                </span>

                                <span className="text-right font-bold text-yellow-400">
                                    {player.totalPoints}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

export default Leaderboard;
