import { badgeChanged } from "../signals.js";
import { isTrackLiked, isTrackUri } from "../spotify/tracks.js";

// Is the current track in Liked Songs?
export let currentLikedUri = null;
export let currentLikedValue = false;

export function setCurrentLiked(uri, liked) {
    currentLikedUri = uri;
    currentLikedValue = liked;
}

// Tracks went into Liked Songs or out of them. Is the current one among them?
export function markCurrentLiked(uris, liked) {
    if (uris.includes(currentLikedUri)) currentLikedValue = liked;
}

export async function refreshCurrentTrackLiked() {
    const uri = Spicetify.Player.data?.item?.uri;
    if (!isTrackUri(uri)) {
        currentLikedUri = null;
        currentLikedValue = false;
        badgeChanged();
        return;
    }
    if (currentLikedUri !== uri) currentLikedValue = false;
    currentLikedUri = uri;
    try {
        const liked = await isTrackLiked(uri);
        if (currentLikedUri === uri) {
            currentLikedValue = Boolean(liked);
            badgeChanged();
        }
    } catch {
        // ignore
    }
}
