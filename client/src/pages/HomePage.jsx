
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, CalendarDays, ChevronRight } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../services/api";


const getMatchTime = (startTime, statusText) => {
    if (!startTime) return statusText || "Time not available";

    const date = new Date(startTime);

    if (Number.isNaN(date.getTime())) {
        return statusText || "Time not available";
    }

    const formatted = date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata"
    });

    if (date.getTime() < Date.now()) {
        return `Scheduled: ${formatted} · Awaiting provider update`;
    }

    return `Starts: ${formatted} IST`;
};

function MatchCard({ match, onClick }) {
    const teams = match.teams || [];

    return (
        <button
            onClick={onClick}
            className="w-full rounded-xl border border-slate-700 bg-[#111a2b] p-5 text-left transition hover:border-green-500"
        >
            <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {match.series?.name || match.format || "Cricket"}
                </span>

                <span className="rounded-full bg-slate-700 px-3 py-1 text-xs text-slate-200">
                    {getMatchTime(match.start_time, match.status_text)}
                </span>
            </div>

            <div className="space-y-4">
                {teams.map((item) => (
                    <div
                        key={item.team.id}
                        className="flex items-center justify-between"
                    >
                        <div className="flex items-center gap-3">
                            {item.team.logo && (
                                <img
                                    src={item.team.logo}
                                    alt=""
                                    className="h-8 w-8 object-contain"
                                />
                            )}

                            <span className="font-semibold text-white">
                                {item.team.name}
                            </span>
                        </div>

                        <span className="text-sm text-slate-400">
                            {item.score || ""}
                        </span>
                    </div>
                ))}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-700 pt-4">
                <span className="text-xs text-slate-400">
                    {match.ground?.name || "Venue TBA"}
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
                const [liveResponse, upcomingResponse] = await Promise.all([
                    api.get("/matches/live"),
                    api.get("/matches/upcoming")
                ]);

                if (!active) return;

                setLiveMatches(liveResponse.data.matches || []);
                setUpcomingMatches(upcomingResponse.data.matches || []);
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
        navigate(`/match/apish-${match.id}`, {
            state: { providerMatch: match }
        });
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
                                    <p className="mt-2 text-sm text-slate-400">
                                        Upcoming fixtures are available below.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid gap-5 md:grid-cols-2">
                                    {liveMatches.map((match) => (
                                        <MatchCard
                                            key={match.id}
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
                                            key={match.id}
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
