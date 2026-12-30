import { DAY_MS, LIKED_KEY, STARTED_AT, SUPPORT_URL } from "../constants.js";
import { playlistIndex } from "../playlist-index/index.js";
import { supportNote } from "../settings/support.js";
import { getPlaylistItems } from "./playlists.js";
import { getIdFromUri } from "./tracks.js";

export async function copyText(text) {
    try {
        const { ClipboardAPI } = Spicetify.Platform;
        if (ClipboardAPI?.copy) await ClipboardAPI.copy(text);
        else await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}

// Opens the page of a playlist, Liked Songs or a track inside Spotify. at is a track
// in that playlist: its address, or one entry of it ({ uri, uid, index }).
let openedLast = 0;
export async function openInSpotify(key, at) {
    const turn = ++openedLast;
    const { History } = Spicetify.Platform;
    const [, type, id] = String(key).split(":");
    const path = key === LIKED_KEY ? "/collection/tracks" : `/${type}/${id}`;
    if (!at) return History.push(path);
    const entry = typeof at === "string" ? { uri: at } : at;
    // highlight colors the row, uid is what Spotify scrolls to.
    const uid = await findUid(key, entry);
    if (turn !== openedLast) return; // Something else was opened in the meantime.
    const query = `?highlight=${entry.uri}`;
    if (!uid) return History.push(path + query);
    const search = `${query}&uid=${encodeURIComponent(uid)}&uri=${entry.uri}`;
    // It only scrolls when the address changes.
    if (History.location?.pathname === path && History.location.search === search) {
        History.replace(path);
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
    History.push(path + search);
}

// The ID of an entry as Spotify knows it now. The IDs can change between two starts.
async function findUid(playlistUri, { uri, uid, index }) {
    const pl = playlistIndex.playlists.get(playlistUri);
    if (!pl) return null;
    const known = playlistIndex
        .findOccurrences(playlistUri, [getIdFromUri(uri)])
        .sort((a, b) => a.index - b.index);
    const wanted =
        known.find((occ) => uid && occ.uid === uid) ||
        known.find((occ) => occ.index === index) ||
        known[0];
    if (!wanted) return null;
    if (wanted.uid && pl.fetchedAt >= STARTED_AT) return wanted.uid;
    const items = await Promise.race([
        getPlaylistItems(playlistUri).catch(() => []),
        new Promise((resolve) => setTimeout(resolve, 3000, [])),
    ]);
    const same = items.filter((item) => item?.uri === wanted.uri);
    const item =
        same.find((one) => one.uid && one.uid === wanted.uid) ||
        same.find((one) => one === items[wanted.index]) ||
        same[0];
    return item?.uid || null;
}

export function openPage(url) {
    window.open(url, "_blank", "noopener,noreferrer");
}

// Tells the statistics of our other pages that a visit came from here. The address says
// nothing about the user.
export function fromHere(url) {
    const address = new URL(url);
    address.searchParams.set("utm_source", "who-added-this");
    return address.href;
}

// They know the page now, so leave them alone for a while.
export function openSupportPage() {
    const state = supportNote.load();
    const later = Date.now() + 60 * DAY_MS;
    const quietUntil = Math.max(state.quietUntil, later);
    supportNote.save({ ...state, quietUntil, recapAt: later });
    openPage(SUPPORT_URL);
}
