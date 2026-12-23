
import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";

import Scoreboard from "../components/Scoreboard";
import RecentDeliveries from "../components/RecentDeliveries";
import PredictionPanel from "../components/PredictionPanel";
import BallFeed from "../components/BallFeed";
import Navbar from "../components/Navbar";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import useLiveMatch from "../hooks/useLiveMatch";

const formatMatchTime = (startTime) => {
    if (!startTime) return "Time not available";

    const date = new Date(startTime);

    if (Number.isNaN(date.getTime())) {
        return "Time not available";
    }

    return date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata"
    }) + " IST";
};

const ProviderMatchDetails = ({ match }) => {
    const teams = match.teams || [];

    return (
        <div className="max-w-4xl mx-auto px-4 py-8">
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">

                <div className="flex items-center justify-between gap-3 mb-6">
                    <span className="text-sm font-semibold text-blue-600">
                        {match.format || "Cricket"}
                    </span>

                    <span className="text-sm bg-blue-50 text-blue-700 px-3 py-1 rounded-full">
                        Upcoming
                    </span>
                </div>

                <h1 className="text-xl font-bold text-gray-900">
                    {teams.map(t => t.team?.name).filter(Boolean).join(" vs ")
                        || match.series?.name
                        || "Match details"}
                </h1>

                <p className="text-sm text-gray-500 mt-1">
                    {match.series?.name || ""}
                </p>

                <div className="grid grid-cols-2 gap-6 mt-8">
                    {teams.slice(0, 2).map((item, index) => {
                        const team = item.team || {};

                        return (
                            <div
                                key={team.id || index}
                                className="flex flex-col items-center text-center"
                            >
                                {team.logo && (
                                    <img
                                        src={team.logo}
                                        alt={team.name}
                                        className="w-16 h-16 object-contain mb-3"
                                    />
                                )}

                                <h2 className="font-bold text-gray-800">
                                    {team.name || "Team"}
                                </h2>

                                <p className="text-xs text-gray-500 mt-1">
                                    {team.abbreviation || ""}
                                </p>

                                {item.score && (
                                    <p className="text-sm text-gray-600 mt-1">
                                        {item.score}
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="border-t border-gray-100 mt-8 pt-5 space-y-4">

                    <div className="flex items-center gap-3 text-gray-600">
                        <CalendarDays size={18} />
                        <span className="text-sm">
                            {formatMatchTime(match.start_time)}
                        </span>
                    </div>

                    <div className="flex items-center gap-3 text-gray-600">
                        <MapPin size={18} />
                        <span className="text-sm">
                            {match.ground?.name || "Venue not available"}
                        </span>
                    </div>

                    <p className="text-xs text-gray-500">
                        {match.ground?.country || ""}
                    </p>
                </div>
            </div>

            <div className="mt-6 bg-blue-50 border border-blue-100 rounded-xl p-5">
                <h3 className="font-semibold text-blue-900">
                    Live coverage
                </h3>

                <p className="text-sm text-blue-800 mt-2">
                    This fixture is currently upcoming. Live ball-by-ball
                    coverage will appear when the provider makes it available.
                </p>
            </div>
        </div>
    );
};

const LocalMatchDetails = ({ matchId }) => {
    const { score, balls, connected, loading, error } =
        useLiveMatch(matchId);

    const { user } = useAuth();

    const [simulatorLoading, setSimulatorLoading] = useState(false);
    const [simulatorMessage, setSimulatorMessage] = useState("");
    const [simulatorError, setSimulatorError] = useState(false);

    const handleStartSimulator = async () => {
        try {
            setSimulatorLoading(true);
            setSimulatorMessage("");
            setSimulatorError(false);

            const response = await api.post(
                `/matches/${matchId}/simulate`
            );

            setSimulatorMessage(
                response.data.message || "Simulator started successfully!"
            );

        } catch (error) {
            setSimulatorError(true);

            setSimulatorMessage(
                error.response?.data?.message ||
                "Unable to start simulator."
            );

        } finally {
            setSimulatorLoading(false);
        }
    };

    if (loading) {
        return <p className="text-center py-12">Loading match...</p>;
    }

    if (error || !score) {
        return (
            <p className="text-center py-12 text-red-500">
                {error || "Match data unavailable."}
            </p>
        );
    }

    return (
        <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">

            {/* Match Centre Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">

                <h1 className="text-xl font-bold">
                    Match Centre
                </h1>

                <div className="flex items-center gap-3">

                    {user?.role === "admin" && (
                        <button
                            onClick={handleStartSimulator}
                            disabled={simulatorLoading}
                            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
                        >
                            {simulatorLoading
                                ? "Starting..."
                                : "Start Simulator"}
                        </button>
                    )}

                    <span
                        className={
                            connected
                                ? "text-green-600"
                                : "text-orange-500"
                        }
                    >
                        {connected ? "● Connected" : "● Reconnecting"}
                    </span>

                </div>
            </div>

            {/* Simulator Response */}
            {simulatorMessage && (
                <div
                    className={`p-3 rounded-lg text-sm ${
                        simulatorError
                            ? "bg-red-50 text-red-700"
                            : "bg-green-50 text-green-700"
                    }`}
                >
                    {simulatorMessage}
                </div>
            )}

            {/* Scoreboard */}
            <Scoreboard
                score={score}
                connected={connected}
            />

            {/* Match Content */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                <div className="lg:col-span-2 space-y-6">

                    <RecentDeliveries balls={balls} />

                    <BallFeed balls={balls} />

                </div>

                <div>
                    <PredictionPanel
                        matchId={matchId}
                        score={score}
                        balls={balls}
                    />
                </div>

            </div>

        </div>
    );
};

const MatchPage = () => {
    const { matchId } = useParams();
    const location = useLocation();

    const isProviderMatch = matchId.startsWith("apish-");

    const providerMatchId = isProviderMatch
        ? matchId.replace("apish-", "")
        : null;

    const [providerMatch, setProviderMatch] = useState(
        location.state?.providerMatch || null
    );

    const [loading, setLoading] = useState(
        isProviderMatch && !providerMatch
    );

    const [error, setError] = useState("");

    useEffect(() => {
        if (!isProviderMatch) return;

        let cancelled = false;

        const fetchProviderMatch = async () => {
            try {
                setLoading(true);

                const response = await api.get(
                    `/matches/provider/${providerMatchId}`
                );

                if (!cancelled) {
                    setProviderMatch(response.data.match);
                    setError("");
                }

            } catch (err) {
                if (!cancelled) {
                    setError(
                        err.response?.data?.message ||
                        "Unable to load match details."
                    );
                }

            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchProviderMatch();

        return () => {
            cancelled = true;
        };

    }, [isProviderMatch, providerMatchId]);

    return (
        <>
            <Navbar />

            {isProviderMatch ? (
                loading ? (
                    <p className="text-center py-12">
                        Loading match details...
                    </p>
                ) : error ? (
                    <p className="text-center py-12 text-red-500">
                        {error}
                    </p>
                ) : providerMatch ? (
                    <ProviderMatchDetails match={providerMatch} />
                ) : (
                    <p className="text-center py-12">
                        Match not found.
                    </p>
                )
            ) : (
                <LocalMatchDetails matchId={matchId} />
            )}
        </>
    );
};

export default MatchPage;
