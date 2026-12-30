import { SCAN_CONCURRENCY } from "../constants.js";
import { t } from "../i18n/index.js";
import { setCurrentLiked } from "../in-spotify/current-liked.js";
import { loadingText, resumeOverlay, setTriggerLoading, updateOverlay } from "./state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { getTrackMetadata } from "../playlist-index/track-details.js";
import { learnShared } from "../shared.js";
import { badgeChanged } from "../signals.js";
import { filterLiked } from "../spotify/liked.js";
import { getIdFromUri, isTrackUri } from "../spotify/tracks.js";

let isBusyLookup = false;

// Several tracks are shown and undone as one.
export async function describeTracks(uris, likedUris) {
    const first = await getTrackMetadata(uris[0]);
    if (uris.length === 1) return first;
    const names = uris.map((uri) => playlistIndex.trackMeta.get(getIdFromUri(uri))?.name);
    names[0] = first.name;
    return {
        ...first,
        first: first.name,
        name: `${first.name} +${uris.length - 1}`,
        artists: names.filter(Boolean).slice(0, 20).join(", "),
        uris,
        likedUris,
    };
}

export async function startScanAndOpenPurge(trackUris, { force = false, openIfEmpty = false } = {}) {
    const uris = [...new Set([trackUris].flat())].filter(isTrackUri);
    if (uris.length === 0) {
        if (openIfEmpty) {
            updateOverlay({ open: true, tab: "history" });
        } else {
            Spicetify.showNotification(t("invalidTrack"), true);
        }
        return;
    }
    if (isBusyLookup) {
        Spicetify.showNotification(t("scanningAlready"));
        return;
    }

    isBusyLookup = true;
    let loaderShown = false;
    const loaderTimer = setTimeout(() => {
        if (isBusyLookup) {
            loaderShown = true;
            setTriggerLoading(true, "...");
        }
    }, 120);

    try {
        const [likedUris] = await Promise.all([
            filterLiked(uris),
            playlistIndex.sync({
                force,
                concurrency: SCAN_CONCURRENCY,
                onProgress: (done, total) => {
                    if (total > 0) {
                        clearTimeout(loaderTimer);
                        loaderShown = true;
                        setTriggerLoading(true, `${done}/${total}`);
                    }
                },
            }),
        ]);
        // After the sync, so the index can answer without a network request.
        const track = await describeTracks(uris, likedUris);

        clearTimeout(loaderTimer);
        if (loaderShown) setTriggerLoading(false);
        isBusyLookup = false;

        // The badge and the panel must agree.
        const currentUri = Spicetify.Player.data?.item?.uri;
        if (uris.includes(currentUri)) {
            setCurrentLiked(currentUri, likedUris.includes(currentUri));
            badgeChanged();
        }

        const playlists = playlistIndex.lookup(...uris);
        await learnShared(playlists);
        const scanResult = {
            liked: likedUris.length > 0,
            playlists,
            unreadable: playlistIndex.failedPlaylists.size,
        };

        const foundAnywhere = scanResult.liked || scanResult.playlists.length > 0;
        if (!foundAnywhere && !scanResult.unreadable && !openIfEmpty) {
            Spicetify.showNotification(t("notFound", { name: track.name }));
            return;
        }

        updateOverlay({
            open: true,
            tab: "purge",
            purgeData: { track, scanResult, refreshedAt: Date.now() },
        });
    } catch (err) {
        clearTimeout(loaderTimer);
        if (loaderShown) setTriggerLoading(false);
        isBusyLookup = false;
        console.error("[WhoAddedThis] Scan error:", err);
        Spicetify.showNotification(t("scanError"), true);
    }
}

// Reads every playlist again and says how it went.
export async function rescan() {
    await playlistIndex.sync({ force: true, concurrency: SCAN_CONCURRENCY });
    const failed = playlistIndex.failedPlaylists.size;
    Spicetify.showNotification(
        failed > 0
            ? t("unreadable", { count: failed })
            : t("rescanDone", { count: playlistIndex.playlists.size }),
        failed > 0
    );
}

// The tick boxes. With a saved index they open at once, and the view catches up with
// what changed in the meantime. back: came from the panel of these tracks.
// back: true for the page of the track, or what the overlay goes back to.
export async function openTicks(trackUris, { back = false } = {}) {
    const uris = [...new Set([trackUris].flat())].filter(isTrackUri);
    if (uris.length === 0) {
        Spicetify.showNotification(t("invalidTrack"), true);
        return;
    }
    if (isBusyLookup) {
        Spicetify.showNotification(t("scanningAlready"));
        return;
    }
    isBusyLookup = true;
    try {
        await playlistIndex.hydrate();
        if (!playlistIndex.initialized) {
            setTriggerLoading(true, "...");
            await playlistIndex.sync({
                onProgress: (done, total) => {
                    if (total > 0) setTriggerLoading(true, `${done}/${total}`);
                },
            });
        }
        const likedUris = await filterLiked(uris);
        const track = { ...(await describeTracks(uris, likedUris)), likedUris };
        updateOverlay({
            open: true,
            tab: "ticks",
            ticks: { track, back, openedAt: Date.now() },
        });
    } catch (err) {
        console.error("[WhoAddedThis] Scan error:", err);
        Spicetify.showNotification(t("scanError"), true);
    } finally {
        isBusyLookup = false;
        if (loadingText) setTriggerLoading(false);
    }
}

export function openPanelForCurrentTrack() {
    if (resumeOverlay()) return;
    const currentUri = Spicetify.Player.data?.item?.uri;
    if (currentUri && isTrackUri(currentUri)) {
        startScanAndOpenPurge(currentUri, { openIfEmpty: true });
    } else {
        updateOverlay({ open: true, tab: "history" });
    }
}
