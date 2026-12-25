
const BASE_URL = "https://api.api.sh/espncricinfo/v1";

async function apiRequest(endpoint, params = {}) {
    const apiKey = process.env.APISH_KEY;

    if (!apiKey) {
        throw new Error("APISH_KEY is missing from server/.env");
    }

    const url = new URL(`${BASE_URL}/${endpoint}`);

    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
            url.searchParams.set(key, value);
        }
    }

    const response = await fetch(url, {
        method: "GET",
        headers: {
            "x-api-key": apiKey
        },
        signal: AbortSignal.timeout(30000)
    });

    const data = await response.json();

    if (!response.ok || data.success === false) {
        throw new Error(
            `API.SH request failed (${response.status}): ${
                data.error || response.statusText
            }`
        );
    }

    return data;
}

// Live matches.
export const getLiveMatches = () => apiRequest("live");

// Recent completed matches.
export const getRecentResults = (params = {}) =>
    apiRequest("results", params);

// Upcoming fixtures.
// IMPORTANT: Each successful API.SH fixtures request costs 2 credits.
export const getUpcomingFixtures = (params = {}) =>
    apiRequest("fixtures", params);

// Match commentary.
export const getMatchCommentary = (matchId) => {
    if (!matchId) {
        throw new Error("A provider match ID is required");
    }

    return apiRequest("commentary", { id: matchId });
};

// Match scorecard.
export const getMatchScorecard = (matchId) => {
    if (!matchId) {
        throw new Error("A provider match ID is required");
    }

    return apiRequest("scorecard", { id: matchId });
};

// Playing XI, captain, wicketkeeper, roles and impact players.
export const getMatchPlayingXI = (matchId) => {
    if (!matchId) {
        throw new Error("A provider match ID is required");
    }

    return apiRequest("playing-xi", { id: matchId });
};
