import { activeLocaleTag } from "../i18n/index.js";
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

// Local files and episodes keep their whole address. The last part of a local file is
// its length in seconds, so two of the same length would look like one track.
export function getIdFromUri(uri) {
    if (!uri) return "";
    if (/^spotify:(local|episode):/.test(uri)) return uri;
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
