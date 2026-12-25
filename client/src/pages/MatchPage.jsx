
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import {
    Users,
    Send,
    Loader2,
    CalendarDays,
    MapPin,
    Trophy,
    Radio,
    Bot,
    MessageCircle,
    ChevronDown,
    ChevronUp,
    ClipboardList
} from "lucide-react";

import Navbar from "../components/Navbar";
import CommentaryPanel from "../components/CommentaryPanel";
import Scoreboard from "../components/Scoreboard";
import RecentDeliveries from "../components/RecentDeliveries";
import BallFeed from "../components/BallFeed";
import ChatPanel from "../components/ChatPanel";
import PredictionPanel from "../components/PredictionPanel";

import useLiveMatch from "../hooks/useLiveMatch";
import { useAuth } from "../context/useAuth";
import api from "../services/api";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const formatMatchTime = (date) => {
    if (!date) return "Time not available";

    return new Date(date).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }) + " IST";
};

const formatVenue = (venue, city) => {
    const normalizedVenue = String(venue || "").trim();
    const normalizedCity = String(city || "").trim();

    if (!normalizedVenue) return normalizedCity || "Venue unavailable";
    if (!normalizedCity) return normalizedVenue;

    const venueLower = normalizedVenue.toLowerCase();
    const cityLower = normalizedCity.toLowerCase();

    if (
        venueLower === cityLower ||
        venueLower.endsWith(`, ${cityLower}`)
    ) {
        return normalizedVenue;
    }

    return `${normalizedVenue}, ${normalizedCity}`;
};

const getProviderStatus = (match) => {
    const state = String(match?.state || "").toUpperCase();
    const stage = String(match?.stage || "").toUpperCase();
    const savedStatus = String(match?.status || "").toLowerCase();

    if (
        state.includes("LIVE") ||
        stage.includes("IN_PROGRESS") ||
        stage.includes("RUNNING") ||
        match?.teams?.some((team) => team.is_live)
    ) {
        return "live";
    }

    if (
        ["POST", "COMPLETE", "COMPLETED"].some((value) =>
            state.includes(value)
        ) ||
        Boolean(match?.result_status)
    ) {
        return "completed";
    }

    if (
        state === "PRE" ||
        stage === "SCHEDULED"
    ) {
        return "upcoming";
    }

    if (["live", "completed", "upcoming"].includes(savedStatus)) {
        return savedStatus;
    }

    return "upcoming";
};

const isCoverageUnavailable = (match) => {
    const status = String(
        match?.statusText ||
        match?.status_text ||
        match?.status ||
        ""
    ).toLowerCase();

    return (
        getProviderStatus(match) === "live" &&
        (
            status.includes("not covered live") ||
            status.includes("not covered")
        )
    );
};

const normalizeProviderCommentary = (comments = []) => {
    return comments.map((item, index) => {
        const text =
            item.text ||
            item.commentary ||
            item.description ||
            item.comment ||
            "";

        const overValue =
            item.over ??
            item.over_number ??
            item.overs_actual ??
            0;

        const parts = String(overValue).split(".");

        return {
            _id: item.id || item.comment_id || `provider-${index}`,
            innings: item.innings?.number || item.innings || 1,
            over: Number(parts[0]) || 0,
            ballNumber: Number(
                item.ball_number ??
                item.ball ??
                parts[1] ??
                0
            ),
            text
        };
    }).filter((item) => item.text);
};

// --------------------------------------------------
// PROVIDER SCORECARD COMPONENTS
// --------------------------------------------------

const BattingTable = ({ batting = [] }) => (
    <div className="overflow-x-auto">
        <table className="w-full min-w-[550px] text-left text-xs">
            <thead className="bg-[#101827] text-slate-400">
                <tr>
                    <th className="p-3">Batter</th>
                    <th className="p-3 text-right">R</th>
                    <th className="p-3 text-right">B</th>
                    <th className="p-3 text-right">4s</th>
                    <th className="p-3 text-right">6s</th>
                    <th className="p-3 text-right">SR</th>
                </tr>
            </thead>

            <tbody>
                {batting.map((batter, index) => (
                    <tr
                        key={batter.player?.id || `${batter.player?.name}-${index}`}
                        className="border-t border-slate-800"
                    >
                        <td className="p-3">
                            <p className="font-semibold text-white">
                                {batter.player?.name || "Unknown"}
                            </p>

                            <p className="mt-1 max-w-[230px] text-[10px] text-slate-500">
                                {batter.batted === "DNB"
                                    ? "Did not bat"
                                    : batter.dismissal || "Not out"}
                            </p>
                        </td>

                        <td className="p-3 text-right font-bold text-white">
                            {batter.runs ?? "-"}
                        </td>

                        <td className="p-3 text-right text-slate-300">
                            {batter.balls ?? "-"}
                        </td>

                        <td className="p-3 text-right text-slate-300">
                            {batter.fours ?? "-"}
                        </td>

                        <td className="p-3 text-right text-slate-300">
                            {batter.sixes ?? "-"}
                        </td>

                        <td className="p-3 text-right text-slate-300">
                            {batter.strike_rate ?? "-"}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

const BowlingTable = ({ bowling = [] }) => (
    <div className="overflow-x-auto">
        <table className="w-full min-w-[500px] text-left text-xs">
            <thead className="bg-[#101827] text-slate-400">
                <tr>
                    <th className="p-3">Bowler</th>
                    <th className="p-3 text-right">O</th>
                    <th className="p-3 text-right">M</th>
                    <th className="p-3 text-right">R</th>
                    <th className="p-3 text-right">W</th>
                    <th className="p-3 text-right">Econ</th>
                </tr>
            </thead>

            <tbody>
                {bowling.map((bowler, index) => (
                    <tr
                        key={bowler.player?.id || `${bowler.player?.name}-${index}`}
                        className="border-t border-slate-800"
                    >
                        <td className="p-3 font-semibold text-white">
                            {bowler.player?.name || "Unknown"}
                        </td>

                        <td className="p-3 text-right">
                            {bowler.overs ?? "-"}
                        </td>

                        <td className="p-3 text-right">
                            {bowler.maidens ?? "-"}
                        </td>

                        <td className="p-3 text-right">
                            {bowler.runs ?? "-"}
                        </td>

                        <td className="p-3 text-right font-bold text-emerald-400">
                            {bowler.wickets ?? "-"}
                        </td>

                        <td className="p-3 text-right">
                            {bowler.economy ?? "-"}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

const InningsScorecard = ({ innings }) => {
    const extras = innings.extras || {};

    const extraDetails = [
        ["Byes", extras.byes],
        ["Leg byes", extras.leg_byes],
        ["Wides", extras.wides],
        ["No balls", extras.no_balls],
        ["Penalties", extras.penalties]
    ].filter(([, value]) => Number(value) > 0);

    return (
        <div className="overflow-hidden rounded-xl border border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1A2639] p-4">
                <h3 className="font-bold text-white">
                    {innings.team?.name || `Innings ${innings.number}`}
                </h3>

                <p className="text-lg font-bold text-emerald-400">
                    {innings.runs ?? 0}/{innings.wickets ?? 0}

                    <span className="ml-2 text-xs font-normal text-slate-400">
                        ({innings.overs ?? 0} overs)
                    </span>
                </p>
            </div>

            <div className="p-3 sm:p-4">
                <p className="mb-3 text-sm font-semibold text-white">
                    Batting
                </p>

                <BattingTable batting={innings.batting || []} />
            </div>

            <div className="border-t border-slate-800 bg-[#101827] px-4 py-3 text-xs text-slate-300">
                <span className="font-semibold text-white">Extras:</span>
                {extras.total ?? 0}

                {extraDetails.length > 0 && (
                    <span className="text-slate-400">
                        {" "}
                        ({extraDetails.map(([label, value]) =>
                            `${label} ${value}`
                        ).join(", ")})
                    </span>
                )}
            </div>

            <div className="border-t border-slate-800 p-3 sm:p-4">
                <p className="mb-3 text-sm font-semibold text-white">
                    Bowling
                </p>

                <BowlingTable bowling={innings.bowling || []} />
            </div>

            {innings.fall_of_wickets?.length > 0 && (
                <div className="border-t border-slate-800 p-4">
                    <h4 className="mb-3 text-sm font-semibold text-white">
                        Fall of Wickets
                    </h4>

                    <div className="flex flex-wrap gap-2">
                        {innings.fall_of_wickets.map((wicket, index) => (
                            <span
                                key={index}
                                className="rounded-lg bg-[#101827] px-3 py-2 text-xs text-slate-300"
                            >
                                {wicket.runs}/{wicket.wicket}
                                {" "}({wicket.overs} ov)
                                {wicket.player?.name
                                    ? ` - ${wicket.player.name}`
                                    : ""}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {innings.partnerships?.length > 0 && (
                <div className="border-t border-slate-800 p-4">
                    <h4 className="mb-3 text-sm font-semibold text-white">
                        Partnerships
                    </h4>

                    <div className="space-y-2">
                        {innings.partnerships.map((partnership, index) => (
                            <div
                                key={index}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#101827] p-3 text-xs"
                            >
                                <span className="text-slate-300">
                                    {partnership.player1?.name || "Batter 1"}
                                    {" & "}
                                    {partnership.player2?.name || "Batter 2"}
                                </span>

                                <span className="font-bold text-emerald-400">
                                    {partnership.runs ?? 0} runs
                                    {" "}({partnership.balls ?? 0} balls)
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

// --------------------------------------------------
// PROVIDER MATCH PAGE
// --------------------------------------------------

const ProviderMatchDetails = ({ providerMatchId }) => {
    const [match, setMatch] = useState(null);
    const [commentaries, setCommentaries] = useState([]);
    const [scorecard, setScorecard] = useState(null);

    const [squads, setSquads] = useState(null);
    const [squadsLoading, setSquadsLoading] = useState(false);
    const [squadsError, setSquadsError] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [activeTab, setActiveTab] = useState("commentary");

    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState([]);
    const [aiLoading, setAiLoading] = useState(false);

    const { user } = useAuth();

    const conversationKey = `krikbuzz-provider-ai-${providerMatchId}`;

    const status = match
        ? getProviderStatus(match)
        : "upcoming";

    const isLive = status === "live";
    const isCompleted = status === "completed";
    const isUpcoming = status === "upcoming";

    // ----------------------------------------
    // LOAD SAVED MATCH DETAILS
    // ----------------------------------------

    const loadMatch = useCallback(async () => {
        try {
            const response = await api.get(
                `/provider/${providerMatchId}`
            );

            const data =
                response.data?.data ||
                response.data?.match ||
                response.data;

            setMatch(data);
            setError("");

            return data;
        } catch (err) {
            console.error("Provider match loading error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to load match details."
            );

            return null;
        }
    }, [providerMatchId]);

    // ----------------------------------------
    // LOAD COMMENTARY
    // ----------------------------------------

    const loadCommentary = useCallback(async () => {
        try {
            const response = await api.get(
                `/provider/${providerMatchId}/commentary`
            );

            const data = response.data?.data;

            if (data?.match) {
                setMatch((previous) => ({
                    ...(previous || {}),
                    ...data.match
                }));
            }

            const comments =
                data?.commentary ||
                data?.comments ||
                data?.data ||
                [];

            setCommentaries(
                normalizeProviderCommentary(
                    Array.isArray(comments) ? comments : []
                )
            );
        } catch (err) {
            console.error("Commentary loading error:", err);
        }
    }, [providerMatchId]);

    // ----------------------------------------
    // LOAD SCORECARD
    // ----------------------------------------

    const loadScorecard = useCallback(async () => {
        try {
            const response = await api.get(
                `/provider/${providerMatchId}/scorecard`
            );

            setScorecard(response.data?.data || null);
        } catch (err) {
            console.error("Scorecard loading error:", err);
        }
    }, [providerMatchId]);

    // ----------------------------------------
    // INITIAL MATCH LOAD
    // ----------------------------------------

    useEffect(() => {
        let cancelled = false;

        const initialize = async () => {
            setLoading(true);

            const savedMatch = await loadMatch();

            if (cancelled) return;

            if (!savedMatch) {
                setLoading(false);
                return;
            }

            if (isCoverageUnavailable(savedMatch)) {
                setLoading(false);
                return;
            }

            const savedStatus = getProviderStatus(savedMatch);

            if (
                savedStatus === "live" ||
                savedStatus === "completed"
            ) {
                await Promise.all([
                    loadCommentary(),
                    loadScorecard()
                ]);
            }

            if (!cancelled) {
                setLoading(false);
            }
        };

        initialize();

        return () => {
            cancelled = true;
        };
    }, [loadMatch, loadCommentary, loadScorecard]);

    // ----------------------------------------
    // LIVE MATCH REFRESH
    // ----------------------------------------

    useEffect(() => {
        if (!isLive || isCoverageUnavailable(match)) return;

        const interval = setInterval(() => {
            loadCommentary();
            loadScorecard();
        }, 60000);

        return () => clearInterval(interval);
    }, [isLive, match, loadCommentary, loadScorecard]);

    // ----------------------------------------
    // LOAD SAVED AI CONVERSATION
    // ----------------------------------------

    useEffect(() => {
        try {
            const saved = localStorage.getItem(conversationKey);
            setMessages(saved ? JSON.parse(saved) : []);
        } catch {
            setMessages([]);
        }
    }, [conversationKey]);

    // ----------------------------------------
    // LOAD SQUADS ON TAB OPEN
    // ----------------------------------------

    const loadSquads = async () => {
        if (squads || squadsLoading) return;

        setSquadsLoading(true);
        setSquadsError("");

        try {
            const response = await api.get(
                `/provider/${providerMatchId}/squads`
            );

            const data = response.data?.data;

            if (!data) {
                throw new Error("Squad data is unavailable.");
            }

            setSquads(data);
        } catch (err) {
            console.error("Squad loading error:", err);

            setSquadsError(
                err.response?.data?.message ||
                err.message ||
                "Unable to load squads."
            );
        } finally {
            setSquadsLoading(false);
        }
    };

    const handleTabChange = (tab) => {
        setActiveTab(tab);

        if (tab === "squads") {
            loadSquads();
        }
    };

    // ----------------------------------------
    // ASK KRICKBUZZ AI
    // ----------------------------------------

    const askAI = async (event) => {
        event.preventDefault();

        const trimmedQuestion = question.trim();

        if (!trimmedQuestion || aiLoading) return;

        if (!user) {
            alert("Please log in to use the AI Assistant.");
            return;
        }

        const previousMessages = messages;

        const nextMessages = [
            ...previousMessages,
            {
                role: "user",
                text: trimmedQuestion
            }
        ];

        setMessages(nextMessages);
        setQuestion("");
        setAiLoading(true);

        try {
            const conversationHistory = previousMessages
                .filter(
                    (message) =>
                        message.role === "user" ||
                        message.role === "assistant"
                )
                .reduce((history, message, index, array) => {
                    if (message.role !== "user") return history;

                    const answer = array[index + 1];

                    if (answer?.role === "assistant") {
                        history.push({
                            question: message.text,
                            answer: answer.text
                        });
                    }

                    return history;
                }, [])
                .slice(-10);

            const response = await api.post(
                `/matches/provider/${providerMatchId}/ask`,
                {
                    question: trimmedQuestion,
                    conversationHistory
                }
            );

            const answer = response.data?.answer;

            if (!answer) {
                throw new Error("AI returned an empty response.");
            }

            const updatedMessages = [
                ...nextMessages,
                {
                    role: "assistant",
                    text: answer
                }
            ];

            setMessages(updatedMessages);

            localStorage.setItem(
                conversationKey,
                JSON.stringify(updatedMessages)
            );
        } catch (err) {
            console.error("Provider AI error:", err);

            setMessages((previous) => [
                ...previous,
                {
                    role: "assistant",
                    text:
                        err.response?.data?.message ||
                        "Sorry, I couldn't answer that right now."
                }
            ]);
        } finally {
            setAiLoading(false);
        }
    };

    // ----------------------------------------
    // LOADING STATE
    // ----------------------------------------

    if (loading) {
        return (
            <>
                <Navbar />

                <div className="min-h-screen bg-[#0A0E17] text-white flex items-center justify-center">
                    <div className="text-center">
                        <Loader2
                            className="animate-spin mx-auto mb-3 text-emerald-400"
                            size={32}
                        />

                        <p className="text-slate-400">
                            Loading match centre...
                        </p>
                    </div>
                </div>
            </>
        );
    }

    if (error || !match) {
        return (
            <>
                <Navbar />

                <div className="min-h-screen bg-[#0A0E17] text-white flex items-center justify-center px-4">
                    <div className="text-center">
                        <p className="text-red-400 mb-3">
                            {error || "Match not found."}
                        </p>

                        <button
                            onClick={() => window.location.reload()}
                            className="px-4 py-2 rounded-lg bg-emerald-500 text-black font-semibold"
                        >
                            Retry
                        </button>
                    </div>
                </div>
            </>
        );
    }

    // ----------------------------------------
    // COVERAGE UNAVAILABLE STATE
    // ----------------------------------------

    if (isCoverageUnavailable(match)) {
        return (
            <>
                <Navbar />

                <div className="min-h-screen bg-[#0A0E17] text-white flex items-center justify-center px-4">
                    <div className="max-w-md text-center">
                        <Radio
                            size={36}
                            className="mx-auto mb-4 text-slate-500"
                        />

                        <h2 className="text-xl font-bold mb-2">
                            Live coverage unavailable
                        </h2>

                        <p className="text-sm leading-6 text-slate-400">
                            The provider lists this match as live, but does
                            not provide live score coverage for it.
                        </p>
                    </div>
                </div>
            </>
        );
    }

    // ----------------------------------------
    // MATCH DATA
    // ----------------------------------------

    const homeTeam =
        match.homeTeam ||
        match.teams?.[0]?.team?.name ||
        "Team 1";

    const awayTeam =
        match.awayTeam ||
        match.teams?.[1]?.team?.name ||
        "Team 2";

    const homeTeamData = match.teams?.find(
        (item) => item.team?.name === homeTeam
    );

    const awayTeamData = match.teams?.find(
        (item) => item.team?.name === awayTeam
    );

    const homeScore =
        homeTeamData?.score ??
        match.homeScore ??
        match.homeTeamScore ??
        "Yet to bat";

    const awayScore =
        awayTeamData?.score ??
        match.awayScore ??
        match.awayTeamScore ??
        "Yet to bat";

    const innings = scorecard?.innings || [];
    const squadTeams = squads?.teams || [];

    const format = match.format || "Cricket";

    const matchTitle =
        match.title ||
        match.matchTitle ||
        `${homeTeam} vs ${awayTeam}`;

    // ----------------------------------------
    // RENDER
    // ----------------------------------------

    return (
        <>
            <Navbar />

            <div className="min-h-screen bg-[#0A0E17] text-white px-3 sm:px-6 py-6">
                <div className="max-w-7xl mx-auto space-y-5">

                    <div className="bg-[#131A29] border border-slate-800/80 rounded-2xl p-5 sm:p-7">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                            <div className="flex items-center gap-2 text-sm text-slate-400">
                                <Trophy size={16} />
                                <span>{format}</span>
                                <span>•</span>
                                <span>
                                    {match.seriesName ||
                                        match.series?.name ||
                                        "Match Centre"}
                                </span>
                            </div>

                            <span
                                className={`text-xs font-bold px-3 py-1 rounded-full ${
                                    isLive
                                        ? "bg-red-500/15 text-red-400"
                                        : isCompleted
                                            ? "bg-slate-700 text-slate-300"
                                            : "bg-amber-500/15 text-amber-400"
                                }`}
                            >
                                {isLive
                                    ? "LIVE"
                                    : isCompleted
                                        ? "COMPLETED"
                                        : "UPCOMING"}
                            </span>
                        </div>

                        <h1 className="text-xl sm:text-2xl font-bold mb-6">
                            {matchTitle}
                        </h1>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-[#0A0E17] rounded-xl p-4">
                                <p className="text-slate-400 text-sm mb-2">
                                    {homeTeam}
                                </p>
                                <p className="text-2xl sm:text-3xl font-bold">
                                    {homeScore}
                                </p>
                            </div>

                            <div className="bg-[#0A0E17] rounded-xl p-4">
                                <p className="text-slate-400 text-sm mb-2">
                                    {awayTeam}
                                </p>
                                <p className="text-2xl sm:text-3xl font-bold">
                                    {awayScore}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-4 mt-5 text-xs sm:text-sm text-slate-400">
                            {(match.ground?.name || match.venue) && (
                                <span className="flex items-center gap-2">
                                    <MapPin size={15} />
                                    {formatVenue(
                                        match.ground?.name || match.venue,
                                        match.ground?.town || match.city
                                    )}
                                </span>
                            )}

                            {(match.start_time || match.startTime) && (
                                <span className="flex items-center gap-2">
                                    <CalendarDays size={15} />
                                    {formatMatchTime(
                                        match.start_time || match.startTime
                                    )}
                                </span>
                            )}
                        </div>

                        {(match.statusText || match.status_text) && (
                            <p className="text-emerald-400 text-sm mt-4">
                                {match.statusText || match.status_text}
                            </p>
                        )}
                    </div>

                    {/* MATCH TABS */}

                    <div className="flex gap-2 overflow-x-auto border-b border-slate-800 pb-3">
                        {[
                            { id: "commentary", label: "Commentary", icon: Radio },
                            { id: "scorecard", label: "Scorecard", icon: ClipboardList },
                            { id: "squads", label: "Squads", icon: Users },
                            { id: "ai", label: "AI Assistant", icon: Bot }
                        ].map((tab) => {
                            const Icon = tab.icon;

                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => handleTabChange(tab.id)}
                                    className={`flex items-center gap-2 whitespace-nowrap px-4 py-2.5 rounded-lg text-sm font-medium transition ${
                                        activeTab === tab.id
                                            ? "bg-emerald-500 text-black"
                                            : "bg-[#131A29] text-slate-400 hover:text-white"
                                    }`}
                                >
                                    <Icon size={16} />
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* COMMENTARY TAB */}

                    {activeTab === "commentary" && (
                        <div className="bg-[#131A29] border border-slate-800/80 rounded-2xl p-4 sm:p-6">
                            <div className="flex items-center justify-between mb-5">
                                <h2 className="text-lg font-bold">
                                    Ball-by-ball Commentary
                                </h2>

                                {isLive && (
                                    <span className="flex items-center gap-2 text-xs text-emerald-400">
                                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                        Live updates
                                    </span>
                                )}
                            </div>

                            {commentaries.length > 0 ? (
                                <div className="space-y-3">
                                    {commentaries.map((item, index) => (
                                        <div
                                            key={item._id || index}
                                            className="border-b border-slate-800 pb-3 last:border-0"
                                        >
                                            <div className="flex gap-3">
                                                <span className="text-emerald-400 font-semibold text-sm min-w-12">
                                                    {item.over !== undefined ? item.over : ""}
                                                </span>

                                                <p className="text-slate-300 text-sm leading-6">
                                                    {item.text}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-slate-500 text-sm py-8 text-center">
                                    {isLive
                                        ? "Commentary is not available yet."
                                        : isCompleted
                                            ? "No commentary available for this match."
                                            : "Commentary will be available when the match begins."}
                                </p>
                            )}
                        </div>
                    )}

                    {/* SCORECARD TAB */}

                    {activeTab === "scorecard" && (
                        <div className="bg-[#131A29] border border-slate-800/80 rounded-2xl p-4 sm:p-6">
                            <h2 className="text-lg font-bold mb-5">
                                Match Scorecard
                            </h2>

                            {innings.length > 0 ? (
                                <div className="space-y-5">
                                    {innings.map((item, index) => (
                                        <InningsScorecard
                                            key={item.innings_id || index}
                                            innings={item}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-slate-500 text-sm text-center py-8">
                                    {isUpcoming
                                        ? "Scorecard will be available after the match begins."
                                        : "Scorecard data is not available."}
                                </p>
                            )}
                        </div>
                    )}

                    {/* SQUADS TAB */}

                    {activeTab === "squads" && (
                        <div className="bg-[#131A29] border border-slate-800/80 rounded-2xl p-4 sm:p-6">
                            <div className="flex items-center justify-between gap-3 mb-6">
                                <div>
                                    <h2 className="text-lg font-bold">
                                        Match Squads
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Official player information from the match provider
                                    </p>
                                </div>

                                <Users
                                    className="text-emerald-400"
                                    size={22}
                                />
                            </div>

                            {squadsLoading ? (
                                <div className="py-12 text-center">
                                    <Loader2
                                        className="animate-spin mx-auto mb-3 text-emerald-400"
                                        size={28}
                                    />
                                    <p className="text-slate-400 text-sm">
                                        Loading squads...
                                    </p>
                                </div>
                            ) : squadsError ? (
                                <div className="text-center py-8">
                                    <p className="text-red-400 text-sm mb-4">
                                        {squadsError}
                                    </p>

                                    <button
                                        onClick={() => {
                                            setSquadsError("");
                                            loadSquads();
                                        }}
                                        className="px-4 py-2 bg-emerald-500 text-black rounded-lg text-sm font-semibold"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : squadTeams.length > 0 ? (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                    {squadTeams.map((teamItem, teamIndex) => {
                                        const team = teamItem.team || {};
                                        const players = teamItem.players || [];

                                        return (
                                            <div
                                                key={team.id || teamIndex}
                                                className="bg-[#0A0E17] rounded-xl border border-slate-800 p-4"
                                            >
                                                <div className="flex items-center justify-between mb-4">
                                                    <h3 className="font-bold">
                                                        {team.name || `Team ${teamIndex + 1}`}
                                                    </h3>

                                                    <span className="text-xs text-slate-500">
                                                        {players.length} players
                                                    </span>
                                                </div>

                                                {players.length > 0 ? (
                                                    <div className="space-y-2">
                                                        {players.map((player, playerIndex) => {
                                                            const roles = Array.isArray(player.playing_roles)
                                                                ? player.playing_roles
                                                                : [];

                                                            const playerRole = String(
                                                                player.role || ""
                                                            ).toLowerCase();

                                                            const isCaptain =
                                                                playerRole.includes("captain");

                                                            const isKeeper =
                                                                playerRole.includes("wicketkeeper") ||
                                                                playerRole.includes("wicket keeper") ||
                                                                roles.some((role) =>
                                                                    String(role).toLowerCase().includes("wicket")
                                                                );

                                                            return (
                                                                <div
                                                                    key={player.id || playerIndex}
                                                                    className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-2 last:border-0"
                                                                >
                                                                    <div className="min-w-0">
                                                                        <p className="text-sm font-medium text-slate-200">
                                                                            {player.name || "Unknown player"}

                                                                            {player.is_withdrawn && (
                                                                                <span className="text-red-400 text-xs ml-2">
                                                                                    Withdrawn
                                                                                </span>
                                                                            )}
                                                                        </p>

                                                                        <p className="text-xs text-slate-500 mt-1">
                                                                            {roles.length > 0
                                                                                ? roles.join(", ")
                                                                                : "Role not specified"}
                                                                        </p>

                                                                        {(player.batting_styles?.length > 0 ||
                                                                            player.bowling_styles?.length > 0) && (
                                                                            <p className="text-[11px] text-slate-500 mt-1">
                                                                                {player.batting_styles?.join(", ") || ""}
                                                                                {player.batting_styles?.length > 0 &&
                                                                                    player.bowling_styles?.length > 0
                                                                                    ? " • "
                                                                                    : ""}
                                                                                {player.bowling_styles?.join(", ") || ""}
                                                                            </p>
                                                                        )}
                                                                    </div>

                                                                    <div className="flex flex-wrap justify-end gap-1">
                                                                        {isCaptain && (
                                                                            <span className="text-[10px] bg-amber-500/15 text-amber-400 px-2 py-1 rounded">
                                                                                Captain
                                                                            </span>
                                                                        )}

                                                                        {isKeeper && (
                                                                            <span className="text-[10px] bg-blue-500/15 text-blue-400 px-2 py-1 rounded">
                                                                                WK
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <p className="text-slate-500 text-sm">
                                                        Squad not announced yet.
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-slate-500 text-sm text-center py-8">
                                    Squad not announced yet.
                                </p>
                            )}

                            {(squads?.bench?.length > 0 ||
                                squads?.impact_players?.length > 0) && (
                                <div className="mt-6 space-y-4">
                                    {squads.bench?.length > 0 && (
                                        <div>
                                            <h3 className="font-semibold mb-2">
                                                Bench
                                            </h3>

                                            <p className="text-sm text-slate-400">
                                                {squads.bench
                                                    .flatMap((item) => item.players || [])
                                                    .map((player) => player.name)
                                                    .filter(Boolean)
                                                    .join(", ") || "No bench players listed."}
                                            </p>
                                        </div>
                                    )}

                                    {squads.impact_players?.length > 0 && (
                                        <div>
                                            <h3 className="font-semibold mb-2">
                                                Impact Players
                                            </h3>

                                            {squads.impact_players.map((item, index) => (
                                                <p
                                                    key={index}
                                                    className="text-sm text-slate-400"
                                                >
                                                    {item.team?.name}:{" "}
                                                    {(item.players || [])
                                                        .map((player) => player.name)
                                                        .filter(Boolean)
                                                        .join(", ") || "Not announced"}
                                                </p>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* AI ASSISTANT TAB */}

                    {activeTab === "ai" && (
                        <div className="bg-[#131A29] border border-slate-800/80 rounded-2xl p-4 sm:p-6">
                            <div className="flex items-center gap-3 mb-5">
                                <div className="p-3 bg-emerald-500/10 rounded-xl">
                                    <Bot
                                        className="text-emerald-400"
                                        size={24}
                                    />
                                </div>

                                <div>
                                    <h2 className="text-lg font-bold">
                                        Krikbuzz AI
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Ask questions about this match
                                    </p>
                                </div>
                            </div>

                            {!user ? (
                                <div className="text-center py-10">
                                    <Bot
                                        className="mx-auto text-slate-600 mb-3"
                                        size={32}
                                    />
                                    <p className="text-slate-400 text-sm">
                                        Please log in to use the AI Assistant.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className="min-h-[250px] max-h-[480px] overflow-y-auto space-y-4 mb-5">
                                        {messages.length === 0 && (
                                            <div className="text-center py-12">
                                                <p className="text-slate-300 font-medium mb-2">
                                                    Your match, your questions.
                                                </p>
                                                <p className="text-slate-500 text-sm">
                                                    Ask about squads, player roles, match status, scorecard or commentary.
                                                </p>
                                            </div>
                                        )}

                                        {messages.map((message, index) => (
                                            <div
                                                key={index}
                                                className={`flex ${
                                                    message.role === "user"
                                                        ? "justify-end"
                                                        : "justify-start"
                                                }`}
                                            >
                                                <div
                                                    className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-6 whitespace-pre-wrap ${
                                                        message.role === "user"
                                                            ? "bg-emerald-500 text-black"
                                                            : "bg-[#0A0E17] text-slate-300 border border-slate-800"
                                                    }`}
                                                >
                                                    {message.text}
                                                </div>
                                            </div>
                                        ))}

                                        {aiLoading && (
                                            <div className="flex items-center gap-2 text-slate-400 text-sm">
                                                <Loader2
                                                    className="animate-spin text-emerald-400"
                                                    size={17}
                                                />
                                                Krikbuzz AI is thinking...
                                            </div>
                                        )}
                                    </div>

                                    <form
                                        onSubmit={askAI}
                                        className="flex gap-2"
                                    >
                                        <input
                                            type="text"
                                            value={question}
                                            onChange={(event) =>
                                                setQuestion(event.target.value)
                                            }
                                            maxLength={500}
                                            placeholder="Ask something about this match..."
                                            className="flex-1 min-w-0 bg-[#0A0E17] border border-slate-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-emerald-500"
                                        />

                                        <button
                                            type="submit"
                                            disabled={!question.trim() || aiLoading}
                                            className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-black rounded-xl px-4 flex items-center justify-center"
                                        >
                                            <Send size={18} />
                                        </button>
                                    </form>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};

// --------------------------------------------------
// EXISTING LOCAL MATCH PAGE
// --------------------------------------------------

const LocalMatchDetails = ({ matchId }) => {
    const {
        score,
        balls,
        chatMessages,
        setChatMessages,
        commentaries,
        connected,
        loading,
        error
    } = useLiveMatch(matchId, Boolean(matchId));

    const { user } = useAuth();

    const [activeTab, setActiveTab] = useState("commentary");
    const [showAllCommentary, setShowAllCommentary] = useState(false);
    const [showAllBalls, setShowAllBalls] = useState(false);

    const [question, setQuestion] = useState("");
    const [qaLoading, setQaLoading] = useState(false);
    const [qaError, setQaError] = useState("");

    const [qaHistory, setQaHistory] = useState(() => {
        try {
            const savedHistory = localStorage.getItem(
                `krikbuzz-ai-chat-${matchId}`
            );

            return savedHistory ? JSON.parse(savedHistory) : [];
        } catch {
            return [];
        }
    });

    const handleAskQuestion = async (e) => {
        e.preventDefault();

        if (!question.trim() || qaLoading) return;

        const currentQuestion = question.trim();

        try {
            setQaLoading(true);
            setQaError("");

            const response = await api.post(
                `/matches/${matchId}/ask`,
                {
                    question: currentQuestion,
                    conversationHistory: qaHistory.slice(-10)
                }
            );

            setQaHistory((prev) => [
                ...prev,
                {
                    question: currentQuestion,
                    answer: response.data.answer
                }
            ].slice(-10));

            setQuestion("");
        } catch (err) {
            setQaError(
                err.response?.data?.message ||
                "Unable to get an answer. Please try again."
            );
        } finally {
            setQaLoading(false);
        }
    };

    useEffect(() => {
        try {
            localStorage.setItem(
                `krikbuzz-ai-chat-${matchId}`,
                JSON.stringify(qaHistory)
            );
        } catch (err) {
            console.error("AI history save failed:", err);
        }
    }, [qaHistory, matchId]);

    if (loading) {
        return (
            <>
                <Navbar />
                <div className="flex min-h-[60vh] items-center justify-center bg-[#0A0E17]">
                    <p className="text-sm text-slate-400">
                        Loading match centre...
                    </p>
                </div>
            </>
        );
    }

    if (error || !score) {
        return (
            <>
                <Navbar />
                <div className="min-h-[60vh] bg-[#0A0E17] px-4 py-16 text-center">
                    <p className="text-sm text-red-400">
                        {error || "Match data unavailable."}
                    </p>
                </div>
            </>
        );
    }

    const allCommentaries = commentaries || [];
    const allBalls = balls || [];

    const visibleCommentaries = showAllCommentary
        ? allCommentaries
        : allCommentaries.slice(-8);

    const visibleBalls = showAllBalls
        ? allBalls
        : allBalls.slice(0, 8);

    const tabs = [
        { id: "commentary", label: "Commentary", icon: Radio },
        { id: "assistant", label: "AI Assistant", icon: Bot },
        { id: "chat", label: "Live Chat", icon: MessageCircle },
        { id: "predictions", label: "Predictions", icon: Trophy }
    ];

    return (
        <>
            <Navbar />

            <main className="min-h-screen bg-[#0A0E17] pb-12">
                <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                    <Scoreboard
                        score={score}
                        connected={connected}
                    />

                    <nav className="sticky top-[64px] z-40 -mx-4 border-b border-slate-800/80 bg-[#0A0E17]/95 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                        <div className="flex gap-5 overflow-x-auto sm:gap-8">
                            {tabs.map((tab) => {
                                const Icon = tab.icon;
                                const isActive = activeTab === tab.id;

                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`flex shrink-0 items-center gap-2 border-b-2 py-4 text-xs font-semibold transition sm:text-sm ${
                                            isActive
                                                ? "border-emerald-400 text-emerald-400"
                                                : "border-transparent text-slate-500 hover:text-slate-200"
                                        }`}
                                    >
                                        <Icon size={16} />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    </nav>

                    {/* LOCAL COMMENTARY */}

                    {activeTab === "commentary" && (
                        <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                            <div className="space-y-5 lg:col-span-5">
                                <RecentDeliveries
                                    balls={allBalls.slice(0, 6)}
                                />

                                <section className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#131A29] p-4 sm:p-5">
                                    <div className="mb-4 flex items-center justify-between">
                                        <div>
                                            <h2 className="text-sm font-semibold text-white">
                                                Ball-by-Ball Details
                                            </h2>
                                            <p className="mt-1 text-xs text-slate-500">
                                                {allBalls.length} deliveries recorded
                                            </p>
                                        </div>

                                        <Radio
                                            size={18}
                                            className="text-emerald-400"
                                        />
                                    </div>

                                    <BallFeed balls={visibleBalls} />

                                    {allBalls.length > 8 && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setShowAllBalls((prev) => !prev)
                                            }
                                            className="mt-4 flex w-full items-center justify-center gap-2 border-t border-slate-800 pt-4 text-xs font-semibold text-emerald-400"
                                        >
                                            {showAllBalls
                                                ? "Show latest deliveries"
                                                : "View all deliveries"}

                                            {showAllBalls
                                                ? <ChevronUp size={15} />
                                                : <ChevronDown size={15} />}
                                        </button>
                                    )}
                                </section>
                            </div>

                            <div className="min-w-0 lg:col-span-7">
                                <section className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#131A29]">
                                    <div className="border-b border-slate-800/80 px-4 py-4">
                                        <h2 className="text-sm font-semibold text-white">
                                            AI Match Commentary
                                        </h2>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {allCommentaries.length} commentary updates
                                        </p>
                                    </div>

                                    <div className="p-4 sm:p-5">
                                        <CommentaryPanel
                                            commentaries={visibleCommentaries}
                                        />

                                        {allCommentaries.length > 8 && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowAllCommentary((prev) => !prev)
                                                }
                                                className="mt-4 flex w-full items-center justify-center gap-2 border-t border-slate-800 pt-4 text-xs font-semibold text-emerald-400"
                                            >
                                                {showAllCommentary
                                                    ? "Show latest only"
                                                    : "View all commentary"}

                                                {showAllCommentary
                                                    ? <ChevronUp size={15} />
                                                    : <ChevronDown size={15} />}
                                            </button>
                                        )}
                                    </div>
                                </section>
                            </div>
                        </section>
                    )}

                    {/* LOCAL AI ASSISTANT */}

                    {activeTab === "assistant" && (
                        <section className="space-y-5">
                            <div className="flex items-center gap-3">
                                <Bot
                                    className="text-emerald-400"
                                    size={22}
                                />

                                <div>
                                    <h2 className="font-bold text-white">
                                        AI Match Assistant
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Ask questions about scores, players and match events.
                                    </p>
                                </div>
                            </div>

                            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#131A29]">
                                <div className="max-h-[450px] min-h-[300px] space-y-5 overflow-y-auto bg-[#0F1725] p-4">
                                    {qaHistory.map((item, index) => (
                                        <div
                                            key={index}
                                            className="space-y-3"
                                        >
                                            <div className="flex justify-end">
                                                <div className="max-w-[85%] rounded-xl bg-emerald-500 px-4 py-3 text-sm text-slate-950">
                                                    {item.question}
                                                </div>
                                            </div>

                                            <div className="flex justify-start">
                                                <div className="max-w-[85%] rounded-xl border border-slate-700 bg-[#182438] px-4 py-3 text-sm text-slate-200">
                                                    {item.answer}
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    {qaLoading && (
                                        <p className="animate-pulse text-sm text-emerald-400">
                                            Krikbuzz AI is thinking...
                                        </p>
                                    )}
                                </div>

                                {qaError && (
                                    <p className="p-3 text-xs text-red-400">
                                        {qaError}
                                    </p>
                                )}

                                <form
                                    onSubmit={handleAskQuestion}
                                    className="flex flex-col gap-3 border-t border-slate-800 p-4"
                                >
                                    <textarea
                                        value={question}
                                        onChange={(e) =>
                                            setQuestion(e.target.value)
                                        }
                                        placeholder="Ask something about this match..."
                                        rows={2}
                                        maxLength={500}
                                        disabled={qaLoading || !user}
                                        className="w-full resize-none rounded-xl border border-slate-700 bg-[#0F1725] p-3 text-sm text-white outline-none focus:border-emerald-500"
                                    />

                                    <div className="flex items-center justify-between gap-3">
                                        <p className="text-xs text-slate-500">
                                            {user
                                                ? "Answers are based on stored match data."
                                                : "Please log in to ask questions."}
                                        </p>

                                        <button
                                            type="submit"
                                            disabled={!question.trim() || qaLoading || !user}
                                            className="rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-40"
                                        >
                                            {qaLoading ? "Thinking..." : "Ask AI"}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </section>
                    )}

                    {/* LOCAL LIVE CHAT */}

                    {activeTab === "chat" && (
                        <section className="space-y-5">
                            <h2 className="font-bold text-white">
                                Live Fan Chat
                            </h2>

                            <ChatPanel
                                matchId={matchId}
                                messages={chatMessages}
                                setMessages={setChatMessages}
                                user={user}
                            />
                        </section>
                    )}

                    {/* LOCAL PREDICTIONS */}

                    {activeTab === "predictions" && (
                        <section className="space-y-5">
                            <h2 className="font-bold text-white">
                                Match Predictions
                            </h2>

                            <div className="max-w-2xl">
                                <PredictionPanel
                                    matchId={matchId}
                                    score={score}
                                    balls={balls}
                                />
                            </div>
                        </section>
                    )}
                </div>
            </main>
        </>
    );
};

// --------------------------------------------------
// MAIN MATCH PAGE
// --------------------------------------------------

const MatchPage = () => {
    const { matchId, providerMatchId } = useParams();

    if (providerMatchId) {
        return (
            <ProviderMatchDetails
                key={`provider-${providerMatchId}`}
                providerMatchId={providerMatchId}
            />
        );
    }

    if (matchId) {
        return (
            <LocalMatchDetails
                key={`local-${matchId}`}
                matchId={matchId}
            />
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#0A0E17] text-slate-400">
            Match ID not found.
        </div>
    );
};

export default MatchPage;
