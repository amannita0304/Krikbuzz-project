
import Match from "../models/Match.js";
import { syncProviderMatch } from "./espnCricinfoSyncService.js";

const activeSyncs = new Map();

let managerInterval = null;
let managerRunning = false;

const syncOneMatch = async (match, broadcastBall) => {
    const key = match.matchId;

    if (activeSyncs.get(key)?.syncing) {
        return;
    }

    activeSyncs.set(key, {
        syncing: true
    });

    try {
        const result = await syncProviderMatch(
            match.matchId,
            match.providerMatchId,
            broadcastBall
        );

        if (result.saved > 0) {
            console.log(
                `Provider sync | ${key} | ${result.saved} new deliveries`
            );
        }
    } catch (error) {
        console.error(
            `Provider sync failed (${key}):`,
            error.message
        );
    } finally {
        activeSyncs.set(key, {
            syncing: false
        });
    }
};

export const syncAllProviderMatches = async (broadcastBall) => {
    if (managerRunning) return;

    managerRunning = true;

    try {
        const matches = await Match.find({
            provider: "apish",
            status: "live",
            providerMatchId: { $exists: true, $ne: null }
        }).lean();

        await Promise.all(
            matches.map((match) =>
                syncOneMatch(match, broadcastBall)
            )
        );
    } catch (error) {
        console.error("Provider manager error:", error.message);
    } finally {
        managerRunning = false;
    }
};

export const startProviderSync = ({
    broadcastBall,
    intervalMs = 120000
}) => {
    if (managerInterval) {
        console.log("Provider sync manager already running.");
        return;
    }

    // Run once immediately.
    syncAllProviderMatches(broadcastBall);

    managerInterval = setInterval(() => {
        syncAllProviderMatches(broadcastBall);
    }, intervalMs);

    console.log(
        `Multi-match provider sync started. Interval: ${intervalMs}ms`
    );
};

export const stopProviderSync = () => {
    if (managerInterval) {
        clearInterval(managerInterval);
        managerInterval = null;
    }

    activeSyncs.clear();
    console.log("Provider sync manager stopped.");
};
