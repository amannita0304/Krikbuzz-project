
const BASE_URL = "https://api.api.sh/espncricinfo/v1";

async function apiRequest(endpoint, params = {}) {
    const apiKey = process.env.APISH_KEY;

    if (!apiKey) {
        throw new Error("APISH_KEY is missing from server/.env");
    }

    const url = new URL(`${BASE_URL}/${endpoint}`);

    for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, value);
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

export const getLiveMatches = () => {
    return apiRequest("live");
};

export const getMatchCommentary = (matchId) => {
    if (!matchId) {
        throw new Error("A provider match ID is required");
    }

    return apiRequest("commentary", { id: matchId });
};
