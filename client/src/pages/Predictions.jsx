
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ChevronRight, Trophy } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../services/api";

function Predictions() {
    const navigate = useNavigate();

    const [matches, setMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        const fetchMatches = async () => {
            try {
                const response = await api.get("/matches");

                if (!active) return;

                const allMatches = response.data.matches || [];

              const liveMatches = allMatches.filter(
    (match) =>
        match.provider === "apish" &&
        match.status === "live"
);

                setMatches(liveMatches);
            } catch (err) {
                if (!active) return;

                console.error("Prediction matches error:", err);
                setError("Unable to load matches.");
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchMatches();

        return () => {
            active = false;
        };
    }, []);

    return (
        <div className="min-h-screen bg-[#080d18] text-white">
            <Navbar />

            <main className="mx-auto max-w-7xl px-5 py-10">
                <div className="mb-10">
                    <p className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-green-400">
                        <Trophy size={17} />
                        Cricket Predictions
                    </p>

                    <h1 className="text-4xl font-extrabold">
                        Make Your <span className="text-green-400">Call.</span>
                    </h1>

                    <p className="mt-3 text-slate-400">
                        Predict the next over of a live cricket match
                        and compete with other fans.
                    </p>
                </div>

                {loading ? (
                    <p className="text-slate-400">
                        Loading live matches...
                    </p>
                ) : error ? (
                    <p className="text-red-400">{error}</p>
                ) : matches.length === 0 ? (
                    <div className="rounded-2xl border border-slate-700 bg-[#111a2b] p-10 text-center">
                        <Activity
                            size={36}
                            className="mx-auto mb-4 text-slate-500"
                        />

                        <h2 className="text-xl font-bold">
                            No live matches available
                        </h2>

                        <p className="mt-2 text-sm text-slate-400">
                            Predictions will appear here when real
                            matches are live.
                        </p>

                        <button
                            onClick={() => navigate("/")}
                            className="mt-6 rounded-lg bg-green-500 px-5 py-2.5 text-sm font-bold text-black hover:bg-green-400"
                        >
                            Explore Live Matches
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-5 md:grid-cols-2">
                        {matches.map((match) => (
                            <button
                                key={match._id}
                                onClick={() =>
                                    navigate(`/match/${match.matchId}`)
                                }
                                className="rounded-2xl border border-slate-700 bg-[#111a2b] p-6 text-left transition hover:border-green-500"
                            >
                                <div className="mb-5 flex items-center justify-between">
                                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                        {match.format || "Cricket"}
                                    </span>

                                    <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-400">
                                        ● LIVE
                                    </span>
                                </div>

                                <h2 className="text-xl font-bold">
                                    {match.homeTeam}
                                </h2>

                                <p className="my-2 text-sm text-slate-500">
                                    VS
                                </p>

                                <h2 className="text-xl font-bold">
                                    {match.awayTeam}
                                </h2>

                                <div className="mt-6 flex items-center justify-between border-t border-slate-700 pt-4">
                                    <span className="text-sm text-green-400">
                                        Open Match & Predict
                                    </span>

                                    <ChevronRight
                                        size={19}
                                        className="text-green-400"
                                    />
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}

export default Predictions;
