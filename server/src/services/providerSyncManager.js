
import { syncProviderMatch } from "./espnCricinfoSyncService.js";

const activeSyncs = new Map();

export const startProviderSync = ({
    localMatchId,
    providerMatchId,
    broadcastBall,
    intervalMs = 120000
}) => {
    if (activeSyncs.has(localMatchId)) {
        console.log(`Provider sync already running: ${localMatchId}`);
        return;
    }

    let syncing = false;

    const sync = async () => {
        if (syncing) return;

        syncing = true;

        try {
            const result = await syncProviderMatch(
                localMatchId,
                providerMatchId,
                broadcastBall
            );

            if (result.saved > 0) {
                console.log(
                    `Provider sync broadcast: ${result.saved} new deliveries`
                );
            }
        } catch (error) {
            console.error(
                `Provider sync failed (${localMatchId}):`,
                error.message
            );
        } finally {
            syncing = false;
        }
    };

    // Fetch immediately, then poll periodically.
    sync();

    const interval = setInterval(sync, intervalMs);

    activeSyncs.set(localMatchId, interval);

    console.log(`Provider sync started: ${localMatchId}`);
};

export const stopProviderSync = (localMatchId) => {
    const interval = activeSyncs.get(localMatchId);

    if (!interval) return;

    clearInterval(interval);
    activeSyncs.delete(localMatchId);

    console.log(`Provider sync stopped: ${localMatchId}`);
};
