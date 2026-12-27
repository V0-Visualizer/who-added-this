import { CHECKED_STORAGE_KEY, INDEX_DB_NAME } from "../constants.js";
import { nameSources } from "../reports/names.js";
import { problems } from "../reports/problems.js";
import { playlistEdited } from "../signals.js";
import { getCurrentUserUri } from "../spotify/tracks.js";

// Saved Index (IndexedDB: localStorage is too small and shared with Spotify)
const INDEX_PART = 25; // playlists read at once
const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

// A short stand-in for the contents of a playlist, to see whether any of it changed.
export function fingerprint(items) {
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (const item of items) {
        const text = [
            item?.uri,
            item?.uid,
            item?.linkedFrom?.uri,
            item?.addedAt,
            item?.addedBy?.uri,
            item?.isPlayable,
            item?.name,
            (item?.artists || []).map(({ name }) => name),
            item?.album?.name,
            item?.album?.images?.[0]?.url,
            item?.duration?.milliseconds,
            item?.isExplicit,
        ].join("\n");
        for (let i = 0; i < text.length; i++) {
            const code = text.charCodeAt(i);
            a = Math.imul(a ^ code, 2654435761);
            b = Math.imul(b ^ code, 1597334677);
        }
        // Where one track ends, so two lists cannot run together.
        a = Math.imul(a ^ (a >>> 16), 2246822507);
        b = Math.imul(b ^ (b >>> 13), 3266489909);
    }
    return `${items.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

// Until when every saved playlist was compared with Spotify, for each account
export const checkedUntil = {
    all() {
        try {
            return JSON.parse(localStorage.getItem(CHECKED_STORAGE_KEY)) || {};
        } catch {
            return {};
        }
    },
    read: () => Number(checkedUntil.all()[indexStore.userUri]) || 0,
    write(time) {
        try {
            const all = { ...this.all(), [indexStore.userUri]: time };
            localStorage.setItem(CHECKED_STORAGE_KEY, JSON.stringify(all));
        } catch {
            // They are only read once more after the next start.
        }
    },
};

export const indexStore = {
    dbPromise: null,
    userUri: null,

    open() {
        this.dbPromise ??= new Promise((resolve) => {
            // Never let a stuck database hold up the scan.
            const timer = setTimeout(() => resolve(null), 3000);
            const finish = (db) => {
                clearTimeout(timer);
                resolve(db);
            };
            try {
                const request = indexedDB.open(INDEX_DB_NAME, 5);
                request.onupgradeneeded = () => {
                    // Older entries mix up local files, and may hold only a part of a
                    // playlist: scan once more.
                    if (request.result.objectStoreNames.contains("playlists")) {
                        request.result.deleteObjectStore("playlists");
                    }
                    request.result.createObjectStore("playlists", { keyPath: "key" });
                };
                request.onsuccess = () => finish(request.result);
                request.onerror = () => finish(null);
            } catch {
                finish(null);
            }
        });
        return this.dbPromise;
    },

    // Accounts on the same computer are kept apart.
    key(playlistUri) {
        return `${this.userUri}|${playlistUri}`;
    },

    // Hands over the saved playlists in parts, so a very large index never holds up
    // Spotify.
    async load(onPart) {
        this.userUri = await getCurrentUserUri();
        const db = this.userUri && (await this.open());
        if (!db) return;
        const end = this.key("\uffff");
        let after = this.key("");
        while (true) {
            const records = await new Promise((resolve) => {
                try {
                    const request = db
                        .transaction("playlists")
                        .objectStore("playlists")
                        .getAll(IDBKeyRange.bound(after, end, true), INDEX_PART);
                    request.onsuccess = () => resolve(request.result);
                    request.onerror = () => resolve([]);
                } catch {
                    resolve([]);
                }
            });
            onPart(records);
            if (records.length < INDEX_PART) return;
            after = records.at(-1).key;
            await pause();
        }
    },

    async write(change) {
        const db = this.userUri && (await this.open());
        if (!db) return;
        try {
            change(db.transaction("playlists", "readwrite").objectStore("playlists"));
        } catch (err) {
            problems.add("Could not save the index", err);
        }
    },

    save(entry, meta) {
        return this.write((store) => store.put({ ...entry, meta, key: this.key(entry.uri) }));
    },

    remove(playlistUri) {
        return this.write((store) => store.delete(this.key(playlistUri)));
    },

    clear() {
        return this.write((store) =>
            store.delete(IDBKeyRange.bound(this.key(""), this.key("\uffff")))
        );
    },

    // About what it takes up on disk, in bytes. Each playlist is only measured again
    // after a change.
    sizes: new WeakMap(),
    async size({ playlists, trackMeta }) {
        const plain = (_, value) => (value instanceof Map ? [...value] : value);
        let sum = 0;
        let since = Date.now();
        for (const pl of [...playlists.values()]) {
            if (!this.sizes.has(pl)) {
                const meta = [...pl.tracksById.keys()].map((id) => [
                    id,
                    trackMeta.get(id),
                ]);
                this.sizes.set(pl, new Blob([JSON.stringify([pl, meta], plain)]).size);
                if (Date.now() - since > 12) {
                    await pause();
                    since = Date.now();
                }
            }
            sum += this.sizes.get(pl);
        }
        return sum;
    },
};

nameSources.add(() => [indexStore.userUri?.split(":").pop()]);
playlistEdited.on((pl) => indexStore.sizes.delete(pl));
