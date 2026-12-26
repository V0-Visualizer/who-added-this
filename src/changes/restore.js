import { takeOut } from "./record.js";
import { restoreToPlaylist } from "./runs.js";
import { LIKED_KEY } from "../constants.js";
import { loadHistory, updateHistoryEntry } from "../history.js";
import { t } from "../i18n/index.js";
import { markCurrentLiked } from "../in-spotify/current-liked.js";
import { playlistIndex } from "../playlist-index/index.js";
import { steps } from "../reports/steps.js";
import { stats } from "../settings/stats.js";
import { badgeChanged } from "../signals.js";
import { addToLiked, chunks, LIKED_CHUNK, removeFromLiked } from "../spotify/liked.js";

// The other half of an undo: what was added goes again. Returns the places that failed.
async function undoAdded(entry) {
    const failures = [];
    if (entry.addedToLiked?.length > 0 && !entry.addedLikedUndone) {
        try {
            for (const part of chunks(entry.addedToLiked, LIKED_CHUNK)) {
                await removeFromLiked(part);
                markCurrentLiked(part, false);
            }
            updateHistoryEntry(entry.id, { addedLikedUndone: true });
            badgeChanged();
        } catch (err) {
            console.error("[WhoAddedThis] Failed to take out of Liked Songs:", err);
            failures.push(t("likedSongs"));
        }
    }
    for (const record of [entry.movedTo, ...(entry.addedTo || [])]) {
        if (!record || record.undone) continue;
        try {
            await takeOut(record);
            record.undone = true;
            updateHistoryEntry(entry.id, { movedTo: entry.movedTo, addedTo: entry.addedTo });
        } catch (err) {
            console.error(`[WhoAddedThis] Failed to take out of ${record.name}:`, err);
            failures.push(record.name);
        }
    }
    return failures;
}

const restoringEntries = new Set();

// Returns the places that failed, or null if this entry is already being
// (or has been) restored. Each place is marked once it is back, so trying
// again after a partial failure never adds the track twice.
export async function restoreEntry(source, onProgress = () => {}) {
    const entry = loadHistory().find((item) => item.id === source.id) || source;
    if (entry.restored || restoringEntries.has(entry.id)) return null;
    restoringEntries.add(entry.id);
    steps.add("undo");
    // Still set at the next start? Then Spotify was closed in between.
    updateHistoryEntry(entry.id, { restoring: true });
    const failures = [];

    try {
        if (entry.removedFromLiked && !entry.likedRestored) {
            try {
                const uris = entry.likedUris || [entry.track.uri];
                for (const part of chunks(uris, LIKED_CHUNK)) await addToLiked(part);
                entry.likedRestored = true;
                updateHistoryEntry(entry.id, { likedRestored: true });
                stats.undo(entry, LIKED_KEY, entry.likedCounted);
                markCurrentLiked(uris, true);
                badgeChanged();
            } catch (err) {
                console.error("[WhoAddedThis] Failed to restore to Liked Songs:", err);
                failures.push(t("likedSongs"));
            }
        }

        const playlists = entry.removedFromPlaylists || [];
        const report = () => {
            const runs = playlists.flatMap((pl) => pl.runs || []);
            const sum = (count) => runs.reduce((all, run) => all + count(run), 0);
            onProgress({
                done: sum((run) => (run.restored ? run.uris.length : run.done || 0)),
                total: sum((run) => run.uris.length),
                playlists,
            });
        };
        report();
        for (const pl of playlists) {
            if (pl.restored) continue;
            try {
                const save = () => {
                    updateHistoryEntry(entry.id, { removedFromPlaylists: playlists });
                    report();
                };
                // Entries saved before 1.0.0 only have a count.
                pl.runs ||= [
                    { uris: Array.from({ length: pl.count || 1 }, () => entry.track.uri) },
                ];
                await restoreToPlaylist(pl, pl.runs, save);
                pl.restored = true;
                save();
                stats.undo(entry, pl.uri, pl.counted);
                playlistIndex.onLocalRestore(pl.uri);
            } catch (err) {
                console.error(`[WhoAddedThis] Failed to restore to ${pl.name}:`, err);
                failures.push(pl.name);
            }
        }

        // Only once it is back everywhere. Before that the new place may be the last one.
        if (failures.length === 0) failures.push(...(await undoAdded(entry)));

        if (failures.length === 0) {
            updateHistoryEntry(entry.id, { restored: true, restoredAt: Date.now() });
            stats.undoSongs(entry);
        }
        return failures;
    } finally {
        updateHistoryEntry(entry.id, { restoring: false });
        restoringEntries.delete(entry.id);
    }
}

// Finishes an undo that was cut off when Spotify closed.
export async function resumeRestores() {
    for (const entry of loadHistory()) {
        if (!entry.restoring || entry.restored || restoringEntries.has(entry.id)) continue;
        Spicetify.showNotification(t("restoreResumed"));
        const failures = await restoreEntry(entry);
        if (failures) notifyRestored(entry, failures);
    }
}

export function notifyRestored(entry, failures) {
    if (failures.length === 0) {
        Spicetify.showNotification(
            t("restoredSuccess", { name: entry.track?.name || t("unknownTrack") })
        );
    } else {
        Spicetify.showNotification(t("restoredPartial", { list: failures.join(", ") }), true);
    }
}
