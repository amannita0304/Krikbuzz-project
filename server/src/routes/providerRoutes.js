
import express from "express";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import Scorecard from "../models/Scorecard.js";


import {
    getLiveMatches,
    getRecentResults,
    getUpcomingFixtures,
    getMatchCommentary,
    getMatchScorecard,
    getMatchPlayingXI
} from "../services/espnCricinfoService.js";

import {
    importProviderMatches,
    importUpcomingFixtures
} from "../services/providerMatchImportService.js";

import {
    syncProviderMatch
} from "../services/espnCricinfoSyncService.js";

const router = express.Router();

// --------------------------------------------------
// LIVE MATCH CACHE
// --------------------------------------------------

let cachedMatches = null;
let lastFetchedAt = 0;
let fetchInProgress = null;

const CACHE_DURATION = 120000;

// --------------------------------------------------
// RECENT RESULTS CACHE
// --------------------------------------------------

let lastResultsFetchedAt = 0;
let resultsFetchInProgress = null;

const RESULTS_CACHE_DURATION = 30 * 60 * 1000;




// --------------------------------------------------
// UPCOMING FIXTURES CACHE
// --------------------------------------------------

let upcomingFixturesCache = null;
let upcomingFixturesFetchedAt = 0;
let upcomingFixturesRequest = null;

const UPCOMING_FIXTURES_CACHE_DURATION =
    6 * 60 * 60 * 1000; // 6 hours

// --------------------------------------------------
// SCORECARD CACHE
// --------------------------------------------------

const scorecardCache = new Map();
const scorecardRequests = new Map();

const SCORECARD_CACHE_DURATION = 60000;

// --------------------------------------------------
// COMMENTARY CACHE
// --------------------------------------------------

const commentaryCache = new Map();
const commentaryRequests = new Map();

const COMMENTARY_CACHE_DURATION = 60000;

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const getMatchStatus = (match) => {
    const state = String(match?.state || "").toUpperCase();
    const stage = String(match?.stage || "").toUpperCase();
    const result = match?.result_status;

    if (
        state.includes("LIVE") ||
        stage.includes("IN_PROGRESS") ||
        match?.teams?.some((team) => team.is_live)
    ) {
        return "live";
    }

    if (
        ["POST", "COMPLETE", "COMPLETED"].some((value) =>
            state.includes(value)
        ) ||
        Boolean(result)
    ) {
        return "completed";
    }

    return "upcoming";
};

const STATUS_PRIORITY = {
    upcoming: 1,
    live: 2,
    completed: 3
};

const hasMatchResultCommentary = (comments = []) => {
    return comments.some((item) => {
        const text = String(item?.comment || "").toLowerCase();

        return (
            /\bwin(?:s)? by \d+ runs?\b/.test(text) ||
            /\bwin(?:s)? by \d+ wickets?\b/.test(text) ||
            /\bwon by \d+ runs?\b/.test(text) ||
            /\bwon by \d+ wickets?\b/.test(text) ||
            /\bmatch tied\b/.test(text) ||
            /\bmatch drawn\b/.test(text) ||
            /\bmatch abandoned\b/.test(text) ||
            /\bno result\b/.test(text)
        );
    });
};


// Check whether a provider value contains meaningful data.
const hasValue = (value) => {
    if (value === null || value === undefined) {
        return false;
    }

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


// Only consider a live match covered when actual score data exists.
const hasLiveCoverage = (match) => {
    const providerStatus = String(
        match?.status || match?.status_text || ""
    ).toLowerCase();

    // Explicitly reject matches marked as not covered.
    if (providerStatus.includes("not covered live")) {
        return false;
    }

    const teams = match?.teams || [];

    const hasTeamScore = teams.some((team) =>
        hasValue(team?.score) ||
        hasValue(team?.score_info)
    );

    return (
        hasTeamScore ||
        hasValue(match?.live_inning) ||
        hasValue(match?.live_overs)
    );
};


// Preserve upcoming and completed matches.
// Filter only live matches without actual coverage.
const filterDisplayMatches = (matches = []) => {
    return matches.filter((match) => {
        if (getMatchStatus(match) !== "live") {
            return true;
        }

        return hasLiveCoverage(match);
    });
};


// Normalize provider match data before saving to MongoDB.
const normalizeProviderMatch = (match) => {
    const teams = match.teams || [];

    const homeTeam =
        teams.find((team) => team.is_home)?.team?.name ||
        teams[0]?.team?.name;

    const awayTeam =
        teams.find((team) => !team.is_home)?.team?.name ||
        teams[1]?.team?.name;

    return {
        providerMatchId: String(match.id),
        homeTeam,
        awayTeam,
        status: getMatchStatus(match),
        format: match.format || "",
        seriesName: match.series?.name || "",
        season: match.series?.season || "",
        venue: match.ground?.name || "",
        city: match.ground?.town || "",
        country: match.ground?.country || "",
        matchTitle: match.title || "",
        providerUrl: match.url || "",
        statusText: match.status_text || "",
        startTime: match.start_time || null
    };
};


// Get match metadata from a saved scorecard.
const getSavedProviderMatch = (scorecardData, match) => {
    const savedMatch =
        scorecardData?.match ||
        scorecardData?.data?.match;

    if (savedMatch) {
        return savedMatch;
    }

    return {
        id: match.providerMatchId,
        state: match.status === "completed" ? "POST" : "LIVE",
        stage: match.status === "completed" ? "FINISHED" : "",
        status_text: match.statusText || "",
        format: match.format || "",
        title: match.matchTitle || "",
        start_time: match.startTime,
        ground: {
            name: match.venue || "",
            town: match.city || "",
            country: match.country || ""
        },
        series: {
            name: match.seriesName || ""
        },
        teams: [
            {
                is_home: true,
                team: {
                    name: match.homeTeam || ""
                }
            },
            {
                is_home: false,
                team: {
                    name: match.awayTeam || ""
                }
            }
        ]
    };
};


// Convert saved MongoDB deliveries into the format
// expected by the existing MatchPage.jsx.
const buildCommentaryFromMongoDB = (balls) => {
    return balls
        .filter((ball) => ball.commentary)
        .map((ball) => ({
            id: ball.providerId || String(ball._id),
            innings: ball.innings,
            over: ball.over,
            ball_number: ball.ballNumber,
            text: ball.commentary
        }));
};


// Return completed commentary stored in MongoDB.
const sendSavedCommentary = (res, match) => {
    const data = match.providerCommentary || {
        match: {
            id: match.providerMatchId,
            state: "POST",
            stage: "FINISHED",
            status_text: match.statusText || "",
            format: match.format || "",
            title: match.matchTitle || "",
            ground: {
                name: match.venue || "",
                town: match.city || "",
                country: match.country || ""
            },
            series: {
                name: match.seriesName || ""
            },
            teams: [
                {
                    is_home: true,
                    team: { name: match.homeTeam || "" }
                },
                {
                    is_home: false,
                    team: { name: match.awayTeam || "" }
                }
            ]
        },
        comments: []
    };

    console.log(
        `Completed commentary served from MongoDB | ${match.providerMatchId}`
    );

    return res.status(200).json({
        success: true,
        cached: true,
        source: "mongodb",
        data
    });
};


// --------------------------------------------------
// IMPORT RECENT COMPLETED MATCHES
// --------------------------------------------------

const importRecentResults = async () => {
    const now = Date.now();

    if (
        lastResultsFetchedAt &&
        now - lastResultsFetchedAt < RESULTS_CACHE_DURATION
    ) {
        return;
    }

    if (!resultsFetchInProgress) {
        resultsFetchInProgress = (async () => {
            const data = await getRecentResults();

            const providerMatches = (data.matches || [])
                .filter((match) => match.id)
                .map(normalizeProviderMatch)
                .filter(
                    (match) => match.homeTeam && match.awayTeam
                );

            const importResult =
                await importProviderMatches(providerMatches);

            console.log(
                "Recent results import:",
                JSON.stringify(importResult)
            );

            lastResultsFetchedAt = Date.now();
        })().finally(() => {
            resultsFetchInProgress = null;
        });
    }

    await resultsFetchInProgress;
};


// --------------------------------------------------
// GET LIVE / UPCOMING / COMPLETED MATCHES
// --------------------------------------------------

router.get("/live", async (req, res) => {
    try {
        const now = Date.now();

        // Return cached display matches.
        if (
            cachedMatches &&
            now - lastFetchedAt < CACHE_DURATION
        ) {
            try {
                await importRecentResults();
            } catch (resultsError) {
                console.error(
                    "Recent results fetch error:",
                    resultsError.message
                );
            }

            return res.status(200).json({
                success: true,
                cached: true,
                data: cachedMatches
            });
        }

        // Prevent duplicate simultaneous live-feed requests.
        if (!fetchInProgress) {
            fetchInProgress = (async () => {
                const data = await getLiveMatches();

                // IMPORTANT:
                // Import ALL provider matches into MongoDB.
                // Filtering is only for the display response.
                const providerMatches = (data.matches || [])
                    .filter((match) => match.id)
                    .map(normalizeProviderMatch)
                    .filter(
                        (match) =>
                            match.homeTeam && match.awayTeam
                    );

                const importResult =
                    await importProviderMatches(providerMatches);

                console.log(
                    "Provider match import:",
                    JSON.stringify(importResult)
                );

                try {
                    await importRecentResults();
                } catch (resultsError) {
                    console.error(
                        "Recent results fetch error:",
                        resultsError.message
                    );
                }

                // Filter only the matches returned to the frontend.
                const displayMatches = filterDisplayMatches(
                    data.matches || []
                );

                const responseData = {
                    ...data,
                    matches: displayMatches,
                    count: displayMatches.length,
                    total: displayMatches.length
                };

                cachedMatches = responseData;
                lastFetchedAt = Date.now();

                console.log(
                    `Live match filtering: ${data.matches?.length || 0} received, ` +
                    `${displayMatches.length} displayed`
                );

                return responseData;
            })().finally(() => {
                fetchInProgress = null;
            });
        }

        const data = await fetchInProgress;

        return res.status(200).json({
            success: true,
            cached: false,
            data
        });

    } catch (error) {
        console.error(
            "Cricket provider error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message: "Unable to fetch cricket matches."
        });
    }
});



// --------------------------------------------------
// GET AND IMPORT UPCOMING FIXTURES
// --------------------------------------------------

router.get("/upcoming", async (req, res) => {
    try {
        const now = Date.now();

        // Return fixtures from the six-hour cache.
        if (
            upcomingFixturesCache &&
            now - upcomingFixturesFetchedAt <
                UPCOMING_FIXTURES_CACHE_DURATION
        ) {
            return res.status(200).json({
                success: true,
                cached: true,
                source: "memory",
                data: upcomingFixturesCache
            });
        }

        // Prevent duplicate simultaneous fixtures requests.
        if (!upcomingFixturesRequest) {
            upcomingFixturesRequest = (async () => {

                // This API request costs 2 API.SH credits.
                const response = await getUpcomingFixtures({
                    format: "international",
                    limit: 50
                });

               const fixtures = (response?.matches || []).filter(
    (fixture) =>
        fixture?.id &&
        (
            fixture.state === "PRE" ||
            fixture.stage === "SCHEDULED"
        )
);

// Import only valid upcoming fixtures.
const importResult =
    await importUpcomingFixtures(fixtures);

const result = {
    count: fixtures.length,
    imported: importResult,
    matches: fixtures
};

                upcomingFixturesCache = result;
                upcomingFixturesFetchedAt = Date.now();

                console.log(
                    "Upcoming fixtures import:",
                    JSON.stringify(importResult)
                );

                return result;

            })().finally(() => {
                upcomingFixturesRequest = null;
            });
        }

        const data = await upcomingFixturesRequest;

        return res.status(200).json({
            success: true,
            cached: false,
            source: "apish",
            data
        });

    } catch (error) {
        console.error(
            "Upcoming fixtures error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message: "Unable to fetch upcoming fixtures."
        });
    }
});






// --------------------------------------------------
// GET SAVED PROVIDER MATCH DETAILS
// --------------------------------------------------

router.get("/:providerMatchId", async (req, res) => {
    try {
        const { providerMatchId } = req.params;

        if (!/^\d+$/.test(providerMatchId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider match ID."
            });
        }

        const match = await Match.findOne({
            provider: "apish",
            providerMatchId: String(providerMatchId)
        }).lean();

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Provider match not found in database."
            });
        }

        const state =
            match.status === "completed"
                ? "POST"
                : match.status === "live"
                    ? "LIVE"
                    : "PRE";

        return res.status(200).json({
            success: true,
            cached: true,
            source: "mongodb",
            data: {
                ...match,
                state,
                stage:
                    match.status === "completed"
                        ? "FINISHED"
                        : match.status === "live"
                            ? "IN_PROGRESS"
                            : "UPCOMING",
                title: match.matchTitle,
                status_text: match.statusText,
                start_time: match.startTime,
                ground: {
                    name: match.venue || "",
                    town: match.city || "",
                    country: match.country || ""
                },
                series: {
                    name: match.seriesName || "",
                    season: match.season || ""
                },
                teams: [
                    {
                        is_home: true,
                        team: {
                            name: match.homeTeam || ""
                        }
                    },
                    {
                        is_home: false,
                        team: {
                            name: match.awayTeam || ""
                        }
                    }
                ]
            }
        });

    } catch (error) {
        console.error(
            "Provider match details error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to load provider match details."
        });
    }
});


// --------------------------------------------------
// GET PROVIDER MATCH COMMENTARY
// --------------------------------------------------

router.get("/:providerMatchId/commentary", async (req, res) => {
    try {
        const { providerMatchId } = req.params;

        if (!/^\d+$/.test(providerMatchId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider match ID."
            });
        }

        const match = await Match.findOne({
            provider: "apish",
            providerMatchId: String(providerMatchId)
        });

        // COMPLETED MATCH:
        // If commentary has already been fetched, MongoDB is the source.
        if (
            match?.status === "completed" &&
            match.providerCommentaryFetched
        ) {
            return sendSavedCommentary(res, match);
        }

        // LIVE / FIRST-TIME COMPLETED FETCH:
        const now = Date.now();
        const cached = commentaryCache.get(providerMatchId);

        let data;
        let wasCached = false;

        if (
            match?.status !== "completed" &&
            cached &&
            now - cached.fetchedAt < COMMENTARY_CACHE_DURATION
        ) {
            data = cached.data;
            wasCached = true;

        } else {
            // Prevent duplicate simultaneous provider requests.
            let request = commentaryRequests.get(providerMatchId);

            if (!request) {
                request = getMatchCommentary(providerMatchId)
                    .then((response) => {
                        commentaryCache.set(providerMatchId, {
                            data: response,
                            fetchedAt: Date.now()
                        });

                        return response;
                    })
                    .finally(() => {
                        commentaryRequests.delete(providerMatchId);
                    });

                commentaryRequests.set(providerMatchId, request);
            }

            data = await request;
        }

        // Update match status and save commentary.
        if (match) {
                        const providerMatch = data?.match || {};
            const providerStatus = getMatchStatus(providerMatch);

            // Determine whether the commentary itself confirms a result.
            const resultFound = hasMatchResultCommentary(
                data?.comments || []
            );

            // Never allow match status to move backwards.
            const savedPriority =
                STATUS_PRIORITY[match.status] || 1;

            const providerPriority =
                STATUS_PRIORITY[providerStatus] || 1;

            let effectiveStatus =
                savedPriority >= providerPriority
                    ? match.status
                    : providerStatus;

            // Commentary result is also evidence of completion.
            if (resultFound) {
                effectiveStatus = "completed";
            }

            const statusText =
                providerMatch.status_text ||
                (resultFound
                    ? (data.comments || []).find((item) =>
                        hasMatchResultCommentary([item])
                    )?.comment
                    : "") ||
                match.statusText;

            const updateFields = {
                status: effectiveStatus,
                statusText
            };

            if (effectiveStatus === "completed") {
                updateFields.endTime = match.endTime || new Date();
            }

            if (effectiveStatus !== match.status || resultFound) {
                await Match.updateOne(
                    { _id: match._id },
                    { $set: updateFields }
                );

                match.status = effectiveStatus;
                match.statusText = statusText;
            }

            // Save completed commentary in MongoDB.
            if (effectiveStatus === "completed") {
                await Match.updateOne(
                    { _id: match._id },
                    {
                        $set: {
                            status: "completed",
                            providerCommentary: data,
                            providerCommentaryFetched: true,
                            providerCommentaryFetchedAt: new Date(),
                            statusText,
                            endTime: match.endTime || new Date()
                        }
                    }
                );

                match.status = "completed";
                match.providerCommentary = data;
                match.providerCommentaryFetched = true;

                console.log(
                    `Completed commentary saved to MongoDB | ${providerMatchId}`
                );
            }

            // Sync deliveries for live and completed matches.
            if (
                effectiveStatus === "live" ||
                effectiveStatus === "completed"
            ) {
                const syncResult = await syncProviderMatch(
                    match.matchId,
                    providerMatchId,
                    req.app.locals.broadcastBall,
                    data
                );

                if (syncResult.saved > 0) {
                    console.log(
                        `Provider commentary saved | ${providerMatchId} | ` +
                        `${syncResult.saved} new deliveries`
                    );
                }
            }
        
        }

        return res.status(200).json({
            success: true,
            cached: wasCached,
            source: "apish",
            data
        });

    } catch (error) {
        console.error(
            "Provider commentary error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message: "Unable to fetch match commentary."
        });
    }
});


// --------------------------------------------------
// GET PROVIDER MATCH SCORECARD
// --------------------------------------------------

router.get("/:providerMatchId/scorecard", async (req, res) => {
    try {
        const { providerMatchId } = req.params;

        if (!/^\d+$/.test(providerMatchId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider match ID."
            });
        }

        const match = await Match.findOne({
            provider: "apish",
            providerMatchId: String(providerMatchId)
        });

        // COMPLETED MATCH: MongoDB first.
        if (match?.status === "completed") {
            const savedScorecard = await Scorecard.findOne({
                providerMatchId: String(providerMatchId)
            });

            if (savedScorecard) {
                console.log(
                    `Scorecard served from MongoDB | ${providerMatchId}`
                );

                return res.status(200).json({
                    success: true,
                    cached: true,
                    source: "mongodb",
                    data: savedScorecard.data
                });
            }
        }

        // LIVE MATCH: short memory cache.
        const now = Date.now();
        const cached = scorecardCache.get(providerMatchId);

        if (
            match?.status !== "completed" &&
            cached &&
            now - cached.fetchedAt < SCORECARD_CACHE_DURATION
        ) {
            return res.status(200).json({
                success: true,
                cached: true,
                source: "memory",
                data: cached.data
            });
        }

        // Prevent duplicate simultaneous API requests.
        let request = scorecardRequests.get(providerMatchId);

        if (!request) {
            request = (async () => {
                const response = await getMatchScorecard(
                    providerMatchId
                );

                const innings =
                    response?.data?.innings ||
                    response?.innings ||
                    [];

                if (
                    Array.isArray(innings) &&
                    innings.length > 0
                ) {
                    await Scorecard.findOneAndUpdate(
                        {
                            providerMatchId: String(providerMatchId)
                        },
                        {
                            $set: {
                                provider: "apish",
                                data: response,
                                fetchedAt: new Date()
                            }
                        },
                        {
                            upsert: true,
                            new: true,
                            setDefaultsOnInsert: true
                        }
                    );

                    console.log(
                        `Scorecard saved to MongoDB | ${providerMatchId}`
                    );
                }

                scorecardCache.set(providerMatchId, {
                    data: response,
                    fetchedAt: Date.now()
                });

                return response;
            })().finally(() => {
                scorecardRequests.delete(providerMatchId);
            });

            scorecardRequests.set(providerMatchId, request);
        }

        const data = await request;

        return res.status(200).json({
            success: true,
            cached: false,
            source: "apish",
            data
        });

    } catch (error) {
        console.error(
            "Provider scorecard error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message: "Unable to fetch match scorecard."
        });
    }
});


// --------------------------------------------------
// GET PROVIDER MATCH SQUADS
// --------------------------------------------------

const squadRequests = new Map();
const SQUAD_CACHE_DURATION = 6 * 60 * 60 * 1000;

router.get("/:providerMatchId/squads", async (req, res) => {
    try {
        const { providerMatchId } = req.params;

        if (!/^\d+$/.test(providerMatchId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider match ID."
            });
        }

        const match = await Match.findOne({
            provider: "apish",
            providerMatchId: String(providerMatchId)
        });

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Provider match not found."
            });
        }

        const fetchedAt = match.providerSquadsFetchedAt
            ? new Date(match.providerSquadsFetchedAt).getTime()
            : 0;

        const cacheIsFresh =
            match.providerSquads &&
            fetchedAt > 0 &&
            Date.now() - fetchedAt < SQUAD_CACHE_DURATION;

        if (cacheIsFresh) {
            return res.status(200).json({
                success: true,
                cached: true,
                data: match.providerSquads
            });
        }

        let fetchPromise = squadRequests.get(providerMatchId);

        if (!fetchPromise) {
            fetchPromise = (async () => {
                const data = await getMatchPlayingXI(providerMatchId);

                await Match.updateOne(
                    {
                        provider: "apish",
                        providerMatchId: String(providerMatchId)
                    },
                    {
                        $set: {
                            providerSquads: data,
                            providerSquadsFetchedAt: new Date()
                        }
                    }
                );

                return data;
            })();

            squadRequests.set(providerMatchId, fetchPromise);
        }

        try {
            const data = await fetchPromise;

            return res.status(200).json({
                success: true,
                cached: false,
                data
            });
        } finally {
            if (squadRequests.get(providerMatchId) === fetchPromise) {
                squadRequests.delete(providerMatchId);
            }
        }

    } catch (error) {
        console.error("Provider squads error:", error);

        // If refresh fails, preserve and serve previously saved data.
        const savedMatch = await Match.findOne({
            provider: "apish",
            providerMatchId: String(req.params.providerMatchId)
        }).catch(() => null);

        if (savedMatch?.providerSquads) {
            return res.status(200).json({
                success: true,
                cached: true,
                stale: true,
                data: savedMatch.providerSquads
            });
        }

        return res.status(503).json({
            success: false,
            message: "Unable to load squads right now."
        });
    }
});

export default router;
