import { activeLocaleTag, t } from "../i18n/index.js";
import { playlistIndex } from "../playlist-index/index.js";
import { problems } from "../reports/problems.js";

// Helpers & Spotify API Wrappers
export function isTrackUri(uri) {
    if (!uri || typeof uri !== "string") return false;
    try {
        const parsed = Spicetify.URI.fromString(uri);
        return parsed && parsed.type === Spicetify.URI.Type.TRACK;
    } catch {
        return uri.startsWith("spotify:track:");
    }
}

export function getIdFromUri(uri) {
    if (!uri) return "";
    return uri.slice(uri.lastIndexOf(":") + 1);
}

export function formatDate(ts) {
    try {
        return new Intl.DateTimeFormat(activeLocaleTag || "en", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        }).format(new Date(ts));
    } catch {
        return new Date(ts).toLocaleString();
    }
}

export function normalizeImageUrl(url) {
    if (!url) return "";
    if (url.startsWith("spotify:image:")) {
        return `https://i.scdn.co/image/${url.replace("spotify:image:", "")}`;
    }
    return url;
}

export async function getCurrentUserUri() {
    try {
        if (Spicetify.Platform.Session?.user?.uri) {
            return Spicetify.Platform.Session.user.uri;
        }
        if (Spicetify.Platform.UserAPI?.getUser) {
            const user = await Spicetify.Platform.UserAPI.getUser();
            if (user?.uri) return user.uri;
        }
        const me = await Spicetify.CosmosAsync.get("https://api.spotify.com/v1/me");
        return me?.uri || null;
    } catch {
        return null;
    }
}

export async function getTrackMetadata(trackUri) {
    const trackId = getIdFromUri(trackUri);

    const currentItem = Spicetify.Player.data?.item;
    if (currentItem && currentItem.uri === trackUri) {
        const meta = currentItem.metadata || {};
        const artists = Array.isArray(currentItem.artists)
            ? currentItem.artists.map((a) => a.name).join(", ")
            : meta.artist_name || t("unknownArtist");
        const imageUrl = currentItem.album?.images?.[0]?.url || meta.image_url || "";
        return {
            uri: trackUri,
            id: trackId,
            name: currentItem.name || meta.title || t("unknownTrack"),
            artists,
            album: currentItem.album?.name || meta.album_title || "",
            imageUrl: normalizeImageUrl(imageUrl),
        };
    }

    const indexed = playlistIndex.trackMeta.get(trackId);
    if (indexed) return { uri: trackUri, id: trackId, ...indexed };

    try {
        const data = await Spicetify.CosmosAsync.get(
            `https://api.spotify.com/v1/tracks/${trackId}`
        );
        return {
            uri: trackUri,
            id: trackId,
            name: data?.name || t("unknownTrack"),
            artists: (data?.artists || []).map((a) => a.name).join(", ") || t("unknownArtist"),
            album: data?.album?.name || "",
            imageUrl: data?.album?.images?.[1]?.url || data?.album?.images?.[0]?.url || "",
        };
    } catch (err) {
        problems.add("Track metadata fetch failed", err);
        return {
            uri: trackUri,
            id: trackId,
            name: trackId || trackUri,
            artists: t("unknownArtist"),
            album: "",
            imageUrl: "",
        };
    }
}

// CosmosAsync can resolve with an error body instead of rejecting.
export function assertOk(res) {
    const status = res?.code ?? res?.status ?? res?.error?.status;
    if (res?.error || (typeof status === "number" && status >= 400)) {
        throw new Error(res?.error?.message || res?.message || `HTTP ${status}`);
    }
}

export async function isTrackLiked(trackUri) {
    const trackId = getIdFromUri(trackUri);
    try {
        const res = await Spicetify.Platform.LibraryAPI.contains(trackUri);
        if (Array.isArray(res)) return Boolean(res[0]);
        if (typeof res === "boolean") return res;
    } catch {
        // fallback
    }
    try {
        const res = await Spicetify.CosmosAsync.get(
            `https://api.spotify.com/v1/me/tracks/contains?ids=${encodeURIComponent(trackId)}`
        );
        return Array.isArray(res) ? Boolean(res[0]) : false;
    } catch (err) {
        problems.add("Liked check failed", err);
        return false;
    }
}
