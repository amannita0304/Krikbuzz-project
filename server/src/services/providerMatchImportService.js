
import Match from "../models/Match.js";

const VALID_STATUSES = ["live", "upcoming", "completed"];

// Higher number means a later match lifecycle state.
const STATUS_PRIORITY = {
    upcoming: 1,
    live: 2,
    completed: 3
};

const toDate = (value) => {
    if (!value) return null;

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

// --------------------------------------------------
// NORMALIZE PROVIDER MATCH
// --------------------------------------------------

const normalizeMatch = (item) => {
    if (!item || !item.providerMatchId) {
        throw new Error("Provider match ID is required.");
    }

    const providerMatchId = String(item.providerMatchId);

    if (!item.homeTeam || !item.awayTeam) {
        throw new Error(
            `Team names missing for provider match ${providerMatchId}`
        );
    }

    const status = VALID_STATUSES.includes(item.status)
        ? item.status
        : "upcoming";

    return {
        provider: "apish",
        providerMatchId,
        matchId: `apish-${providerMatchId}`,

        homeTeam: String(item.homeTeam),
        awayTeam: String(item.awayTeam),

        status,
        format: item.format || "",
        seriesName: item.seriesName || "",
        season: item.season || "",
        venue: item.venue || "",
        city: item.city || "",
        country: item.country || "",
        matchTitle: item.matchTitle || "",
        providerUrl: item.providerUrl || "",
        statusText: item.statusText || "",

        startTime: toDate(item.startTime),
        endTime: toDate(item.endTime)
    };
};

// --------------------------------------------------
// IMPORT MATCHES INTO MONGODB
// --------------------------------------------------

export const importProviderMatches = async (providerMatches = []) => {
    if (!Array.isArray(providerMatches)) {
        throw new Error("Provider matches must be an array.");
    }

    const results = {
        received: providerMatches.length,
        imported: 0,
        updated: 0,
        failed: []
    };

    for (const item of providerMatches) {
        try {
            const normalized = normalizeMatch(item);

            const {
                matchId,
                provider,
                providerMatchId,
                ...metadata
            } = normalized;

            const existing = await Match.findOne({
    provider,
    providerMatchId
}).select("_id status statusText endTime");

            // Never move a match backwards in its lifecycle.
            if (existing) {
                const existingPriority =
                    STATUS_PRIORITY[existing.status] || 0;

                const incomingPriority =
                    STATUS_PRIORITY[metadata.status] || 0;

                if (existingPriority > incomingPriority) {
    metadata.status = existing.status;
    metadata.statusText =
        existing.statusText || metadata.statusText;
}

if (existing.status === "completed") {
    metadata.endTime = existing.endTime || metadata.endTime;
}
            }

            await Match.findOneAndUpdate(
                {
                    provider,
                    providerMatchId
                },
                {
                    $set: metadata,
                    $setOnInsert: {
                        matchId,
                        provider,
                        providerMatchId
                    }
                },
                {
                    upsert: true,
                    new: true,
                    runValidators: true,
                    setDefaultsOnInsert: true
                }
            );

            if (existing) {
                results.updated++;
            } else {
                results.imported++;
            }

        } catch (error) {
            results.failed.push({
                providerMatchId: item?.providerMatchId || null,
                message: error.message
            });
        }
    }

    return results;
};

// --------------------------------------------------
// MAP API.SH FIXTURE TO OUR MATCH FORMAT
// --------------------------------------------------

const normalizeFixture = (fixture) => {
    if (!fixture?.id) {
        throw new Error("Fixture provider ID is missing.");
    }

    const teams = fixture.teams || [];

    const home = teams.find((item) => item.is_home) || teams[0];
    const away = teams.find((item) => !item.is_home) || teams[1];

    if (!home?.team?.name || !away?.team?.name) {
        throw new Error(
            `Team information missing for fixture ${fixture.id}`
        );
    }

    return {
        providerMatchId: String(fixture.id),

        homeTeam: home.team.name,
        awayTeam: away.team.name,

        status: "upcoming",

        format: fixture.format || "",
        matchTitle: fixture.title || "",
        seriesName: fixture.series?.name || "",
        season: fixture.season || fixture.series?.season || "",

        venue: fixture.ground?.name || "",
        city: fixture.ground?.town || "",
        country: fixture.ground?.country || "",

        providerUrl: fixture.url || "",
        statusText: fixture.status_text || "Match yet to begin",

        startTime: fixture.start_time || fixture.start_date,
        endTime: fixture.end_date
    };
};

// --------------------------------------------------
// IMPORT UPCOMING FIXTURES
// --------------------------------------------------

export const importUpcomingFixtures = async (fixtures = []) => {
    if (!Array.isArray(fixtures)) {
        throw new Error("Fixtures must be an array.");
    }

    const upcomingFixtures = fixtures.filter((fixture) => {
        const state = String(fixture?.state || "").toUpperCase();
        const stage = String(fixture?.stage || "").toUpperCase();

        return state === "PRE" || stage === "SCHEDULED";
    });

    const normalizedFixtures = [];
    const normalizationFailures = [];

    // Process fixtures individually so one bad fixture
    // does not prevent the others from being imported.
    for (const fixture of upcomingFixtures) {
        try {
            normalizedFixtures.push(normalizeFixture(fixture));
        } catch (error) {
            normalizationFailures.push({
                providerMatchId: fixture?.id
                    ? String(fixture.id)
                    : null,
                message: error.message
            });
        }
    }

    const importResult =
        await importProviderMatches(normalizedFixtures);

    return {
        received: fixtures.length,
        scheduled: upcomingFixtures.length,
        imported: importResult.imported,
        updated: importResult.updated,
        failed: [
            ...normalizationFailures,
            ...importResult.failed
        ]
    };
};
