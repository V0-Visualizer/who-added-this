import { ADD_CHUNK } from "../constants.js";
import { playlistIndex } from "../playlist-index/index.js";
import { problems } from "../reports/problems.js";
import { addToPlaylist, getPlaylistItems, urisOf } from "../spotify/playlists.js";
import { getIdFromUri } from "../spotify/tracks.js";

// Groups neighbouring entries that will be removed into runs. Each run remembers
// the entries around it, so undo can find the spot even if the list has moved.
export function describeRuns(items, matches) {
    const runs = [];
    let run = null;
    items.forEach((item, index) => {
        if (matches(item)) {
            if (!run) {
                run = {
                    index,
                    afterUid: items[index - 1]?.uid || null,
                    beforeUid: null,
                    uris: [],
                    uids: [],
                };
                runs.push(run);
            }
            run.uris.push(item.uri);
            run.uids.push(item.uid || null);
        } else if (run) {
            run.beforeUid = item?.uid || null;
            run = null;
        }
    });
    return runs;
}

// Best spot for a run in the playlist as it is now.
function findRunIndex(items, run) {
    const after = run.afterUid ? items.findIndex((item) => item.uid === run.afterUid) : -1;
    if (after !== -1) return after + 1;
    const before = run.beforeUid ? items.findIndex((item) => item.uid === run.beforeUid) : -1;
    if (before !== -1) return before;
    return Math.min(run.index, items.length);
}

// Playlist entries are removed by uid, so read the playlist again right
// before removing: a stale uid would remove nothing and still look fine.
export async function getFreshOccurrences(pl, track) {
    const ids = new Set(urisOf(track).map(getIdFromUri));
    try {
        const items = await getPlaylistItems(pl.uri);
        playlistIndex.storePlaylistContents({ ...pl, totalLength: items.length }, items);
        return {
            occurrences: playlistIndex.findOccurrences(pl.uri, ids),
            runs: describeRuns(
                items,
                (item) =>
                    ids.has(getIdFromUri(item?.uri)) ||
                    ids.has(getIdFromUri(item?.linkedFrom?.uri))
            ),
        };
    } catch (err) {
        problems.add("Using indexed entries", err, pl.name);
        return {
            occurrences: pl.occurrences,
            runs: [{ uris: pl.occurrences.map((occ) => occ.uri) }],
        };
    }
}

const countOf = (items, uris) => {
    const wanted = new Set(uris);
    return items.filter((item) => wanted.has(item?.uri)).length;
};

// Puts the runs back in order. Before each step the history notes how many of
// these tracks the playlist has, and after it that the step is done. So if Spotify
// closes at any moment, the next try can tell whether the last step landed.
export async function restoreToPlaylist(pl, runs, save) {
    let items = null; // The playlist, kept up to date here between the steps
    const read = async () => {
        items = await getPlaylistItems(pl.uri);
    };

    if (pl.pending) {
        // The removal was cut off: only put back what is really gone.
        await read();
        const present = new Set(items.map((item) => item?.uid));
        for (const run of runs) {
            if (!run.uids) continue;
            const gone = run.uids.map((uid) => !uid || !present.has(uid));
            run.uris = run.uris.filter((_, i) => gone[i]);
            run.uids = run.uids.filter((_, i) => gone[i]);
        }
        pl.pending = false;
        save();
    }

    for (const run of runs) {
        if (run.restored) continue;
        const known = Number.isInteger(run.index);
        while ((run.done || 0) < run.uris.length) {
            const done = run.done || 0;
            const part = run.uris.slice(done, done + ADD_CHUNK);
            const unsure = Number.isInteger(run.before);
            if (unsure) await read();
            else if (known && !items) {
                try {
                    await read();
                } catch (err) {
                    problems.add("Position unknown", err, pl.name);
                }
            }

            if (!unsure || countOf(items, part) < run.before + part.length) {
                const spot = () => {
                    const after = items.findIndex((item) => item.uid === run.afterUid);
                    const at = findRunIndex(items, run);
                    // Found by the entry behind it, the earlier parts are counted already.
                    const behind =
                        !(run.afterUid && after !== -1) &&
                        run.beforeUid &&
                        items.some((item) => item.uid === run.beforeUid);
                    return Math.min(behind ? at : at + done, items.length);
                };
                let index = known && items ? spot() : null;
                // Added just now, so its own ID is not known yet.
                if (index > 0 && !items[index - 1].uid) {
                    await read();
                    index = spot();
                }
                run.before = items ? countOf(items, part) : null;
                save();
                await addToPlaylist(pl, part, items, index, async () => {
                    if (run.before === null) return false;
                    await read();
                    return countOf(items, part) >= run.before + part.length;
                });
                if (index !== null) items.splice(index, 0, ...part.map((uri) => ({ uri })));
            }
            run.before = null;
            run.done = done + part.length;
            save();
        }
        run.restored = true;
        save();
    }
}
