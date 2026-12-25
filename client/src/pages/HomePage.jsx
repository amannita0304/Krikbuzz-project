
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Activity,
    CalendarDays,
    ChevronRight,
    MapPin,
    Trophy,
    CheckCircle2
} from "lucide-react";

import Navbar from "../components/Navbar";
import api from "../services/api";

// --------------------------------------------------
// LIVE COVERAGE CHECK
// --------------------------------------------------

const hasValue = (value) => {
    if (value === null || value === undefined) return false;

    if (typeof value === "string") {
        return value.trim().length > 0;
    }

    if (Array.isArray(value)) {
        return value.length > 0;
    }

    if (typeof value === "object") {
        return Object.keys(value).length > 0;
    }

    return true;
};

const hasLiveCoverage = (match) => {
    const statusText = String(
        match.statusText || match.status_text || ""
    ).toLowerCase();

    if (
        statusText.includes("not covered live") ||
        statusText.includes("not covered")
    ) {
        return false;
    }

    const hasTeamScore = (match.teams || []).some(
        (team) =>
            hasValue(team.score) ||
            hasValue(team.score_info)
    );

    return (
        hasTeamScore ||
        hasValue(match.live_inning) ||
        hasValue(match.live_overs) ||
        hasValue(match.homeScore) ||
        hasValue(match.awayScore) ||
        hasValue(match.homeScoreInfo) ||
        hasValue(match.awayScoreInfo)
    );
};

// --------------------------------------------------
// NORMALIZE MONGODB MATCH
// --------------------------------------------------

const normalizeMatch = (match) => ({
    providerMatchId: String(match.providerMatchId),
    matchId: String(match.matchId || match.providerMatchId),

    homeTeam: match.homeTeam || "Team 1",
    awayTeam: match.awayTeam || "Team 2",

    homeScore: match.homeScore || "",
    awayScore: match.awayScore || "",

    homeScoreInfo: match.homeScoreInfo || "",
    awayScoreInfo: match.awayScoreInfo || "",

    format: match.format || "Cricket",
    matchTitle: match.matchTitle || "",
    seriesName: match.seriesName || "",

    venue: match.venue || "",
    city: match.city || "",
    country: match.country || "",

    startTime: match.startTime || null,
    statusText: match.statusText || "",

    status: match.status || "upcoming",

    teams: match.teams || [],
    live_inning: match.live_inning,
    live_overs: match.live_overs
});



// --------------------------------------------------
// VENUE FORMATTING
// --------------------------------------------------

const getVenueLabel = (match) => {
    const venue = (match.venue || "").trim();
    const city = (match.city || "").trim();

    if (!venue) return city;
    if (!city) return venue;

    // Avoid displaying the city twice.
    if (venue.toLowerCase().includes(city.toLowerCase())) {
        return venue;
    }

    return `${venue}, ${city}`;
};

// --------------------------------------------------
// MATCH CARD
// --------------------------------------------------

function MatchCard({ match, onClick }) {
    const isLive = match.status === "live";
    const isCompleted = match.status === "completed";

    const statusLabel = isLive
        ? "● LIVE"
        : isCompleted
            ? "COMPLETED"
            : "UPCOMING";

    const statusStyle = isLive
        ? "bg-red-500/15 text-red-400"
        : isCompleted
            ? "bg-slate-700 text-slate-300"
            : "bg-blue-500/15 text-blue-400";

    const matchTime = match.startTime
        ? new Date(match.startTime).toLocaleString("en-IN", {
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
            timeZone: "Asia/Kolkata"
        })
        : "";

    return (
        <button
            type="button"
            onClick={onClick}
            className="w-full rounded-xl border border-slate-700 bg-[#111a2b] p-5 text-left transition hover:border-green-500"
        >
            <div className="mb-5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {match.format} · {match.matchTitle}
                </span>

                <span className={`rounded-full px-3 py-1 text-xs ${statusStyle}`}>
                    {statusLabel}
                </span>
            </div>

            <div className="space-y-5">
                <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                        {match.homeTeam}
                    </span>

                    {(isLive || isCompleted) && match.homeScore && (
                        <span className="text-sm font-bold text-white">
                            {match.homeScore}
                        </span>
                    )}
                </div>

                <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                        {match.awayTeam}
                    </span>

                    {(isLive || isCompleted) && match.awayScore && (
                        <span className="text-sm font-bold text-white">
                            {match.awayScore}
                        </span>
                    )}
                </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-slate-700 pt-4">
                {match.seriesName && (
                    <p className="flex items-center gap-2 text-xs text-slate-400">
                        <Trophy size={14} />
                        {match.seriesName}
                    </p>
                )}

                {(match.venue || match.city) && (
    <p className="flex items-center gap-2 text-xs text-slate-400">
        <MapPin size={14} />
        {getVenueLabel(match)}
    </p>
)}

                {matchTime && (
                    <p className="text-xs text-slate-400">
                        <CalendarDays size={13} className="mr-2 inline" />
                        {matchTime} IST
                    </p>
                )}

                <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-slate-400">
                        {match.statusText ||
                            (isLive
                                ? "Match in progress"
                                : isCompleted
                                    ? "Match completed"
                                    : "Match yet to begin")}
                    </span>

                    <ChevronRight size={18} className="text-green-400" />
                </div>
            </div>
        </button>
    );
}

// --------------------------------------------------
// MATCH SECTION
// --------------------------------------------------

function MatchSection({ title, icon: Icon, matches, emptyText, onOpen }) {
    return (
        <section className="mb-12">
            <div className="mb-5 flex items-center gap-2">
                <Icon className="text-green-400" size={22} />

                <h2 className="text-2xl font-bold">{title}</h2>

                <span className="ml-2 text-sm text-slate-500">
                    ({matches.length})
                </span>
            </div>

            {matches.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-[#111a2b] p-6 text-slate-400">
                    {emptyText}
                </p>
            ) : (
                <div className="grid gap-5 md:grid-cols-2">
                    {matches.map((match) => (
                        <MatchCard
                            key={match.providerMatchId}
                            match={match}
                            onClick={() => onOpen(match)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

// --------------------------------------------------
// HOME PAGE
// --------------------------------------------------

function HomePage() {
    const navigate = useNavigate();

    const [matches, setMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

const fetchMatches = async () => {
    try {
        // Refresh live data independently.
        try {
            await api.get("/provider/live");
        } catch (liveError) {
            console.error("Live refresh failed:", liveError.message);
        }

        // Refresh upcoming fixtures independently.
        try {
            await api.get("/provider/upcoming");
        } catch (upcomingError) {
            console.error(
                "Upcoming fixtures refresh failed:",
                upcomingError.message
            );
        }

        if (!active) return;

        // Fetch whatever is already saved in MongoDB.
        const response = await api.get("/matches");

        if (!active) return;

        const databaseMatches = response.data?.matches || [];

        const providerMatches = databaseMatches.filter(
            (match) =>
                match.provider === "apish" &&
                match.providerMatchId
        );

        const normalized = providerMatches.map(normalizeMatch);

        const visibleMatches = normalized.filter((match) => {
            if (match.status !== "live") return true;
            return hasLiveCoverage(match);
        });

        setMatches(visibleMatches);
        setError("");

    } catch (err) {
        if (!active) return;

        console.error("Match loading error:", err);

        setError(
            "Unable to load saved cricket matches. Please try again."
        );

    } finally {
        if (active) {
            setLoading(false);
        }
    }
};


        /////// here 

        fetchMatches();

        const interval = setInterval(fetchMatches, 60000);

        return () => {
            active = false;
            clearInterval(interval);
        };
    }, []);

    const liveMatches = matches.filter(
        (match) => match.status === "live"
    );

   const upcomingMatches = matches
    .filter((match) => match.status === "upcoming")
    .sort((a, b) => {
        const timeA = a.startTime
            ? new Date(a.startTime).getTime()
            : Infinity;

        const timeB = b.startTime
            ? new Date(b.startTime).getTime()
            : Infinity;

        return timeA - timeB;
    });

    const completedMatches = matches.filter(
        (match) => match.status === "completed"
    );

    const openMatch = (match) => {
        navigate(`/match/provider/${match.providerMatchId}`);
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
                        <span className="text-green-400">
                            {" "}Every Moment.
                        </span>
                    </h1>

                    <p className="mt-4 max-w-xl text-slate-400">
                        Follow real cricket action, track live scores
                        and stay connected with every delivery.
                    </p>
                </section>

                {loading ? (
                    <p className="text-slate-400">
                        Loading cricket matches...
                    </p>
                ) : error ? (
                    <p className="rounded-xl bg-red-500/10 p-5 text-red-400">
                        {error}
                    </p>
                ) : (
                    <>
                        <MatchSection
                            title="Live Matches"
                            icon={Activity}
                            matches={liveMatches}
                            emptyText="No covered live matches available right now."
                            onOpen={openMatch}
                        />

                        <MatchSection
                            title="Upcoming Matches"
                            icon={CalendarDays}
                            matches={upcomingMatches}
                            emptyText="No upcoming matches available."
                            onOpen={openMatch}
                        />

                        <MatchSection
                            title="Completed Matches"
                            icon={CheckCircle2}
                            matches={completedMatches}
                            emptyText="No completed matches available."
                            onOpen={openMatch}
                        />
                    </>
                )}

                {!loading && !error && (
                    <p className="mt-6 text-center text-xs text-slate-600">
                        Match list refreshes automatically every minute.
                    </p>
                )}

            </main>
        </div>
    );
}

export default HomePage;
