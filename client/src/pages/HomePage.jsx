import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, CalendarDays, ChevronRight } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../services/api";

function MatchCard({ match, onClick }) {
    const isLive = match.status === "live";

    return (
        <button
            onClick={onClick}
            className="w-full rounded-xl border border-slate-700 bg-[#111a2b] p-5 text-left transition hover:border-green-500"
        >
            <div className="mb-5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {match.provider === "simulator" ? "Practice Match" : "Cricket"}
                </span>

                <span className={`rounded-full px-3 py-1 text-xs ${
                    isLive
                        ? "bg-red-500/15 text-red-400"
                        : "bg-slate-700 text-slate-300"
                }`}>
                    {isLive ? "● LIVE" : "UPCOMING"}
                </span>
            </div>

            <div className="space-y-5">
                <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                        {match.homeTeam}
                    </span>

                    {isLive && (
                        <span className="text-sm font-bold text-white">
                            {match.runs}/{match.wickets}
                        </span>
                    )}
                </div>

                <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                        {match.awayTeam}
                    </span>

                    <span className="text-sm text-slate-400">
                        {isLive
                            ? `${Math.floor((match.legalBalls || 0) / 6)}.${(match.legalBalls || 0) % 6} Overs`
                            : ""}
                    </span>
                </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-700 pt-4">
                <span className="text-xs text-slate-400">
                    {isLive ? "Match in progress" : "Fixture"}
                </span>

                <ChevronRight size={18} className="text-green-400" />
            </div>
        </button>
    );
}

function HomePage() {
    const navigate = useNavigate();

    const [liveMatches, setLiveMatches] = useState([]);
    const [upcomingMatches, setUpcomingMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        const fetchMatches = async () => {
            try {
                const response = await api.get("/matches");

                if (!active) return;

                const matches = response.data.matches || [];

                // Show simulator matches only.
                // Old provider records may have stale live statuses.
                const localMatches = matches.filter(
                    (match) => match.provider === "simulator"
                );

                setLiveMatches(
                    localMatches.filter((match) => match.status === "live")
                );

                setUpcomingMatches(
                    localMatches.filter((match) => match.status === "upcoming")
                );

                setError("");
            } catch (err) {
                if (!active) return;

                console.error("Match discovery error:", err);
                setError("Unable to load matches. Please try again.");
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchMatches();

        return () => {
            active = false;
        };
    }, []);

    const openMatch = (match) => {
        navigate(`/match/${match.matchId}`);
    };

    return (
        <div className="min-h-screen bg-[#080d18] text-white">
            <Navbar />

            <main className="mx-auto max-w-7xl px-5 py-10">
                <section className="mb-12">
                    <p className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-green-400">
                        <Activity size={16} />
                        Your Cricket Universe
                    </p>

                    <h1 className="text-4xl font-extrabold sm:text-5xl">
                        Every Ball.
                        <span className="text-green-400"> Every Moment.</span>
                    </h1>

                    <p className="mt-4 max-w-xl text-slate-400">
                        Follow cricket action, track scores and stay
                        connected with every delivery.
                    </p>
                </section>

                {loading ? (
                    <p className="text-slate-400">Loading matches...</p>
                ) : error ? (
                    <p className="text-red-400">{error}</p>
                ) : (
                    <>
                        <section className="mb-12">
                            <div className="mb-5 flex items-center gap-2">
                                <span className="h-3 w-3 rounded-full bg-red-500" />
                                <h2 className="text-2xl font-bold">
                                    Live Matches
                                </h2>
                            </div>

                            {liveMatches.length === 0 ? (
                                <div className="rounded-xl border border-slate-700 bg-[#111a2b] p-8 text-center">
                                    <Activity
                                        className="mx-auto mb-3 text-slate-500"
                                        size={32}
                                    />
                                    <p className="font-semibold">
                                        No covered live matches right now.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid gap-5 md:grid-cols-2">
                                    {liveMatches.map((match) => (
                                        <MatchCard
                                            key={match.matchId}
                                            match={match}
                                            onClick={() => openMatch(match)}
                                        />
                                    ))}
                                </div>
                            )}
                        </section>

                        <section>
                            <div className="mb-5 flex items-center gap-2">
                                <CalendarDays
                                    className="text-green-400"
                                    size={22}
                                />
                                <h2 className="text-2xl font-bold">
                                    Upcoming Matches
                                </h2>
                            </div>

                            {upcomingMatches.length === 0 ? (
                                <p className="text-slate-400">
                                    No upcoming matches available.
                                </p>
                            ) : (
                                <div className="grid gap-5 md:grid-cols-2">
                                    {upcomingMatches.map((match) => (
                                        <MatchCard
                                            key={match.matchId}
                                            match={match}
                                            onClick={() => openMatch(match)}
                                        />
                                    ))}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </main>
        </div>
    );
}

export default HomePage;
