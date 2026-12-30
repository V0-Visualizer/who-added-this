import { EVENT_SYNC_DELAY_MS, RECHECK_AGE_MS, SCAN_CONCURRENCY } from "../constants.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { people } from "../people.js";
import { checkedUntil, fingerprint, indexStore } from "./store.js";
import { nameSources } from "../reports/names.js";
import { problems } from "../reports/problems.js";
import { isIgnored, setIgnored, userPrefs } from "../settings/prefs.js";
import { badgeChanged, indexSynced, playlistEdited } from "../signals.js";
import { getAllEditablePlaylists, getPlaylistItems } from "../spotify/playlists.js";
import { getIdFromUri, normalizeImageUrl } from "../spotify/tracks.js";

// Playlist Index (saved between sessions, reads only what changed)
export const playlistIndex = {
    places: new Map(), // the order in Spotify: uri -> place
    playlists: new Map(),
    trackToPlaylists: new Map(),
    trackMeta: new Map(),
    dirtyPlaylists: new Set(),
    failedPlaylists: new Set(),
    syncTimer: null,
    outdated: false, // something was edited since the last sync began
    activeSyncPromise: null,
    progressListeners: new Set(),
    initialized: false,
    revision: 0, // goes up with every change
    checkedAt: null, // when the last sync ended
    hydratePromise: null,
    loadedIn: null, // ms it took to load the saved index
    lastRead: null, // the last time playlists were read: { count, ms }
    rechecking: false,

    // Loads the index saved in an earlier session.
    hydrate() {
        const store = (records) => {
            const checked = checkedUntil.read();
            for (const { key, meta, ...entry } of records) {
                if (this.playlists.has(entry.uri)) continue;
                if (isIgnored(entry.uri)) {
                    indexStore.remove(entry.uri);
                    continue;
                }
                entry.fetchedAt = Math.max(entry.fetchedAt, checked);
                this.playlists.set(entry.uri, entry);
                for (const id of entry.tracksById.keys()) this.linkTrack(id, entry.uri);
                for (const [id, details] of meta) this.trackMeta.set(id, details);
            }
        };
        const started = Date.now();
        this.hydratePromise ??= indexStore.load(store).then(() => {
            this.loadedIn = Date.now() - started;
            if (this.playlists.size > 0) {
                this.initialized = true;
                badgeChanged();
            }
        });
        return this.hydratePromise;
    },

    linkTrack(trackId, playlistUri) {
        this.revision++;
        if (!this.trackToPlaylists.has(trackId)) this.trackToPlaylists.set(trackId, new Set());
        this.trackToPlaylists.get(trackId).add(playlistUri);
    },

    // Forgets everything, also on disk. The next scan starts from nothing.
    async clear() {
        clearTimeout(this.syncTimer);
        while (this.activeSyncPromise) await this.activeSyncPromise.catch(() => {});
        await this.hydrate();
        for (const list of [
            this.playlists,
            this.trackToPlaylists,
            this.trackMeta,
            this.dirtyPlaylists,
            this.failedPlaylists,
        ])
            list.clear();
        this.initialized = false;
        this.checkedAt = null;
        await indexStore.clear();
        badgeChanged();
    },

    // Spotify has no revision number here, only a track count. A swap made on
    // another device keeps the count, so old entries are read again, one by
    // one and without a loading state.
    async recheckOld() {
        if (this.rechecking) return;
        this.rechecking = true;
        try {
            const old = Array.from(this.playlists.values())
                .filter((pl) => Date.now() - pl.fetchedAt > RECHECK_AGE_MS)
                .sort((a, b) => a.fetchedAt - b.fetchedAt);
            for (const pl of old) {
                try {
                    const items = await getPlaylistItems(pl.uri);
                    // Skip if it was edited or read again in the meantime.
                    if (this.playlists.get(pl.uri) !== pl || this.dirtyPlaylists.has(pl.uri))
                        continue;
                    // Nothing to write, and nothing on screen has to be built again.
                    if (pl.print && pl.print === fingerprint(items)) pl.fetchedAt = Date.now();
                    else this.storePlaylistContents(pl, items);
                } catch {
                    // Still old, so the next round tries again
                }
            }
            if (old.length > 0) {
                const times = Array.from(this.playlists.values(), (pl) => pl.fetchedAt);
                checkedUntil.write(times.reduce((a, b) => Math.min(a, b), Date.now()));
            }
        } finally {
            this.rechecking = false;
            badgeChanged();
        }
    },

    removePlaylistFromReverseIndex(playlistUri) {
        this.revision++;
        const existing = this.playlists.get(playlistUri);
        if (!existing) return;
        for (const trackId of existing.tracksById.keys()) {
            const set = this.trackToPlaylists.get(trackId);
            if (set) {
                set.delete(playlistUri);
                if (set.size === 0) this.trackToPlaylists.delete(trackId);
            }
        }
        this.playlists.delete(playlistUri);
    },

    // From now on the playlist is left out everywhere. Everything asks the index, so it
    // is enough to forget it here. In Spotify nothing changes.
    ignore(pl) {
        setIgnored(pl.uri, pl);
        this.removePlaylistFromReverseIndex(pl.uri);
        this.dirtyPlaylists.delete(pl.uri);
        this.failedPlaylists.delete(pl.uri);
        indexStore.remove(pl.uri);
        badgeChanged();
    },

    // It counts again as soon as it was read.
    async stopIgnoring(uri) {
        setIgnored(uri, null);
        this.outdated = true; // a sync that runs right now does not know it yet
        await this.sync();
    },

    // The names and covers of the ignored ones, as they are in Spotify now.
    renameIgnored(playlists) {
        for (const pl of playlists) {
            const known = userPrefs.ignoredPlaylists[pl.uri];
            const imageUrl = pl.imageUrl || known.imageUrl;
            if (pl.name !== known.name || imageUrl !== known.imageUrl)
                setIgnored(pl.uri, { name: pl.name, imageUrl });
        }
    },

    storePlaylistContents(plMeta, items) {
        if (isIgnored(plMeta.uri)) return; // since it was asked for
        // Not every list of playlists says who made them. What is known stays.
        const owner = plMeta.owner || this.playlists.get(plMeta.uri)?.owner || null;
        this.removePlaylistFromReverseIndex(plMeta.uri);

        const tracksById = new Map();
        const savedMeta = new Map();
        let mixed = false; // has someone else added a track
        for (const [index, item] of items.entries()) {
            if (!item || !item.uri) continue;
            const ids = new Set();
            const primaryId = getIdFromUri(item.uri);
            if (primaryId) ids.add(primaryId);
            if (item.linkedFrom?.uri) {
                const linkedId = getIdFromUri(item.linkedFrom.uri);
                if (linkedId) ids.add(linkedId);
            }
            const occ = { uri: item.uri, uid: item.uid || null, index };
            const addedAt = item.addedAt ? new Date(item.addedAt).getTime() : 0;
            if (addedAt > 0) occ.addedAt = addedAt;
            const adder = item.addedBy?.uri;
            if (adder) {
                occ.addedBy = adder;
                people.set(
                    adder,
                    item.addedBy.displayName,
                    item.addedBy.images?.[0]?.url
                );
                if (indexStore.userUri && adder !== indexStore.userUri) mixed = true;
            }
            if (item.isPlayable === false) occ.unplayable = true;
            const meta = item.name
                ? {
                      name: item.name,
                      artists:
                          (item.artists || []).map((a) => a.name).join(", ") ||
                          t("unknownArtist"),
                      album: item.album?.name || "",
                      imageUrl: normalizeImageUrl(item.album?.images?.[0]?.url || ""),
                      duration: item.duration?.milliseconds || 0,
                      explicit: item.isExplicit === true,
                  }
                : null;
            for (const id of ids) {
                if (!tracksById.has(id)) tracksById.set(id, []);
                tracksById.get(id).push(occ);
                if (meta) {
                    this.trackMeta.set(id, meta);
                    savedMeta.set(id, meta);
                }
                this.linkTrack(id, plMeta.uri);
            }
        }

        const entry = {
            uri: plMeta.uri,
            id: plMeta.id,
            name: plMeta.name,
            imageUrl: plMeta.imageUrl || "",
            totalLength:
                typeof plMeta.totalLength === "number" ? plMeta.totalLength : items.length,
            fetchedAt: Date.now(),
            print: fingerprint(items),
            open: Boolean(plMeta.open),
            own: Boolean(plMeta.own),
            owner,
            mixed,
            tracksById,
        };
        this.playlists.set(plMeta.uri, entry);
        indexStore.save(entry, savedMeta);
        this.failedPlaylists.delete(plMeta.uri);
    },

    hasPendingChanges() {
        return (
            this.outdated ||
            Array.from(this.dirtyPlaylists).some((uri) => this.playlists.has(uri))
        );
    },

    // Spotify sends one event per edit; wait for the burst to end.
    scheduleSync() {
        this.outdated = true;
        clearTimeout(this.syncTimer);
        this.syncTimer = setTimeout(() => {
            this.sync({ concurrency: 2 }).catch(() => {});
        }, EVENT_SYNC_DELAY_MS);
    },

    markDirty(playlistUri) {
        this.dirtyPlaylists.add(playlistUri);
    },

    onLocalRemove(playlistUri, trackIds) {
        const pl = this.playlists.get(playlistUri);
        if (!pl) return;
        this.revision++;
        playlistEdited(pl);
        pl.print = null;
        const gone = this.findOccurrences(playlistUri, trackIds).length;
        pl.totalLength = Math.max(0, pl.totalLength - gone);
        for (const trackId of trackIds) {
            pl.tracksById.delete(trackId);
            const set = this.trackToPlaylists.get(trackId);
            if (set) {
                set.delete(playlistUri);
                if (set.size === 0) this.trackToPlaylists.delete(trackId);
            }
        }
        badgeChanged();
        // Read it once more, in case an older read was still on its way.
        this.markDirty(playlistUri);
        this.scheduleSync();
    },

    onLocalRestore(playlistUri) {
        this.markDirty(playlistUri);
        this.scheduleSync();
    },

    emitProgress(done, total) {
        for (const fn of this.progressListeners) {
            try {
                fn(done, total);
            } catch {
                // ignore
            }
        }
    },

    async sync({ force = false, concurrency = SCAN_CONCURRENCY, onProgress = null } = {}) {
        if (onProgress) this.progressListeners.add(onProgress);

        let waited = false;
        while (this.activeSyncPromise) {
            waited = true;
            try {
                await this.activeSyncPromise;
            } catch {
                // The run below retries
            }
        }
        if (waited && !force && this.initialized && !this.hasPendingChanges()) {
            if (onProgress) this.progressListeners.delete(onProgress);
            return;
        }

        const run = async () => {
            await this.hydrate();
            this.outdated = false;
            const editable = await getAllEditablePlaylists().catch((err) => {
                this.outdated = true;
                throw err;
            });
            this.renameIgnored(editable.filter(({ uri }) => isIgnored(uri)));
            const currentPlaylists = editable.filter(({ uri }) => !isIgnored(uri));
            this.places = new Map(currentPlaylists.map(({ uri }, i) => [uri, i]));
            const currentUris = new Set(currentPlaylists.map((p) => p.uri));

            for (const existingUri of Array.from(this.playlists.keys())) {
                if (!currentUris.has(existingUri)) {
                    this.removePlaylistFromReverseIndex(existingUri);
                    indexStore.remove(existingUri);
                }
            }

            for (const uri of this.failedPlaylists) {
                if (!currentUris.has(uri)) this.failedPlaylists.delete(uri);
            }

            const toFetch = [];

            for (const pl of currentPlaylists) {
                const cached = this.playlists.get(pl.uri);
                if (!cached) {
                    toFetch.push(pl);
                    continue;
                }
                cached.name = pl.name;
                cached.open = pl.open;
                if (cached.own !== pl.own) {
                    cached.own = pl.own;
                    this.revision++;
                }
                if (pl.owner && cached.owner !== pl.owner) {
                    cached.owner = pl.owner;
                    this.revision++;
                }
                if (pl.imageUrl) cached.imageUrl = pl.imageUrl;

                const lengthChanged =
                    typeof pl.totalLength === "number" && cached.totalLength !== pl.totalLength;
                const isDirty = this.dirtyPlaylists.has(pl.uri);

                if (force || lengthChanged || isDirty) {
                    toFetch.push(pl);
                }
            }

            if (toFetch.length === 0) {
                this.initialized = true;
                return;
            }

            let completed = 0;
            const total = toFetch.length;
            const started = Date.now();
            this.emitProgress(0, total);

            let idx = 0;
            const worker = async () => {
                while (idx < toFetch.length) {
                    const pl = toFetch[idx++];
                    // Cleared first, so an edit made during the fetch marks it again.
                    this.dirtyPlaylists.delete(pl.uri);
                    try {
                        const items = await getPlaylistItems(pl.uri);
                        this.storePlaylistContents(pl, items);
                    } catch (err) {
                        if (isIgnored(pl.uri)) continue;
                        problems.add("Failed to index a playlist", err, pl.name);
                        this.dirtyPlaylists.add(pl.uri);
                        this.failedPlaylists.add(pl.uri);
                    } finally {
                        completed++;
                        this.emitProgress(completed, total);
                    }
                }
            };

            const workerCount = Math.min(concurrency, Math.max(1, toFetch.length));
            await Promise.all(Array.from({ length: workerCount }, () => worker()));
            this.lastRead = { count: total, ms: Date.now() - started };
            this.initialized = true;
        };

        this.activeSyncPromise = run();
        try {
            await this.activeSyncPromise;
            this.checkedAt = Date.now();
        } finally {
            this.activeSyncPromise = null;
            if (onProgress) this.progressListeners.delete(onProgress);
            badgeChanged();
            indexSynced();
        }
    },

    getPlaylistCount(trackUri) {
        if (!trackUri) return 0;
        const trackId = getIdFromUri(trackUri);
        const uris = this.trackToPlaylists.get(trackId);
        return uris ? uris.size : 0;
    },

    // The entries of one or more tracks in a playlist, in order and each only once.
    findOccurrences(playlistUri, trackIds) {
        const { tracksById } = this.playlists.get(playlistUri);
        const found = new Set();
        for (const id of trackIds) for (const occ of tracksById.get(id) || []) found.add(occ);
        return [...found].sort((a, b) => a.index - b.index);
    },

    lookup(...trackUris) {
        const ids = trackUris.map(getIdFromUri);
        const uris = new Set(ids.flatMap((id) => [...(this.trackToPlaylists.get(id) || [])]));

        const matches = [];
        for (const uri of uris) {
            const pl = this.playlists.get(uri);
            if (!pl) continue;
            const occurrences = this.findOccurrences(uri, ids);
            if (occurrences.length > 0) {
                matches.push({
                    uri: pl.uri,
                    id: pl.id,
                    name: pl.name,
                    imageUrl: pl.imageUrl || "",
                    occurrences,
                    totalLength: pl.totalLength,
                    count: occurrences.length,
                });
            }
        }
        matches.sort((a, b) => a.name.localeCompare(b.name, activeLocaleTag || "en"));
        return matches;
    },
};

nameSources.add(() =>
    [...playlistIndex.playlists.values(), ...Object.values(userPrefs.ignoredPlaylists)].map(
        (pl) => pl.name
    )
);
