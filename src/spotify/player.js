import { problems } from "../reports/problems.js";

// The song that is on right now, playing or paused.
const currentUri = () => Spicetify.Player.data?.item?.uri || null;
export const isPlaying = (uri) =>
    currentUri() === uri && Spicetify.Player.isPlaying?.() === true;

// One listener for all rows. Spotify is only asked once somebody wants to know.
const listeners = new Set();
let listening = false;
export function onPlayerChange(listener) {
    if (!listening) {
        listening = true;
        const tell = () => listeners.forEach((fn) => fn());
        for (const type of ["songchange", "onplaypause"])
            Spicetify.Player.addEventListener(type, tell);
    }
    listeners.add(listener);
    return () => listeners.delete(listener);
}

// Plays a song, goes on with it, or pauses it.
export async function togglePlay(uri) {
    try {
        if (currentUri() === uri) Spicetify.Player.togglePlay();
        else await Spicetify.Player.playUri(uri);
    } catch (err) {
        problems.add("Could not play a song", err);
    }
}
