import { FROM_MARKETPLACE } from "../constants.js";
import { loadHistory } from "../history.js";
import { playlistIndex } from "../playlist-index/index.js";
import { indexStore } from "../playlist-index/store.js";
import { compat } from "./compat.js";
import { problems } from "./problems.js";
import { describeSetup } from "./setup.js";
import { steps } from "./steps.js";
import { readPrefs, userPrefs } from "../settings/prefs.js";
import { activeSkin } from "../settings/skins.js";

// The settings that were changed. Only switches, numbers and choices: the rest has
// names in it.
function describePrefs() {
    const defaults = readPrefs(null);
    return Object.entries(userPrefs)
        .filter(([key, value]) => typeof value !== "object" && value !== defaults[key])
        .map(([key, value]) => `${key}=${value}`)
        .join(", ");
}

// The other extensions, because two of them can get in each other's way.
function otherExtensions() {
    const found = [];
    try {
        const { extensions } = Spicetify.Config || {};
        if (Array.isArray(extensions)) found.push(...extensions);
        const saved = JSON.parse(localStorage.getItem("marketplace:installed-extensions"));
        if (Array.isArray(saved)) found.push(...saved);
    } catch {
        // Then only the ones found so far
    }
    const names = found
        .map((name) => String(name).split("/").pop())
        .filter((name) => name && !/^who-added-this/.test(name));
    return [...new Set(names)].slice(0, 30);
}

// For whoever looks into a problem, so always in English.
export async function describeState() {
    const lists = [...playlistIndex.playlists.values()];
    const ignored = Object.keys(userPrefs.ignoredPlaylists).length;
    const songs = new Set();
    let entries = 0;
    let largest = 0;
    for (const pl of lists) {
        let count = 0;
        const seen = new Set();
        for (const occurrences of pl.tracksById.values()) {
            for (const occ of occurrences) {
                songs.add(occ.uri);
                if (seen.has(occ)) continue;
                seen.add(occ);
                count++;
            }
        }
        entries += count;
        largest = Math.max(largest, count);
    }
    const bytes = await indexStore.size(playlistIndex).catch(() => 0);
    const { checkedAt, lastRead, loadedIn, failedPlaylists } = playlistIndex;
    const missing = compat.missing();
    const optional = compat.missing(false);
    const box = document.querySelector(".tp-panel")?.getBoundingClientRect();
    const others = otherExtensions();
    const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
    const time = (at) => new Date(at).toISOString().slice(0, 16).replace("T", " ");
    const number = (value) => value.toLocaleString("en");
    return [
        describeSetup(),
        `Installed: ${FROM_MARKETPLACE ? "Marketplace" : "manual copy"}`,
        `Look: ${activeSkin}, panel ${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : "closed"}, window ${window.innerWidth}x${window.innerHeight}`,
        `Index: ${number(lists.length)} playlists (${ignored} ignored), ${number(songs.size)} songs, ${number(entries)} entries, ${(bytes / 1e6).toFixed(1)} MB`,
        `Largest playlist: ${number(largest)}, could not be read: ${failedPlaylists.size}`,
        `Checked: ${checkedAt ? time(checkedAt) : "not yet"}${loadedIn === null ? "" : `, loaded in ${seconds(loadedIn)}`}`,
        lastRead ? `Last read: ${lastRead.count} playlists in ${seconds(lastRead.ms)}` : null,
        `History: ${loadHistory().length}`,
        `Missing in Spotify: ${missing.join(", ") || "nothing"}`,
        optional.length > 0 ? `Not there, but not needed: ${optional.join(", ")}` : null,
        `Other extensions: ${others.join(", ") || "none"}`,
        `Changed settings: ${describePrefs() || "none"}`,
        "",
        "Last steps (UTC):",
        ...(steps.list.length > 0 ? steps.describe() : ["none"]),
        "",
        "Last errors (UTC):",
        ...(problems.load().length === 0
            ? ["none"]
            : problems
                  .load()
                  .map(
                      ({ at, where, text, version, count }) =>
                          `- ${time(at)} ${version}${count > 1 ? ` x${count}` : ""} ${where}: ${text}`
                  )),
    ]
        .filter((line) => line !== null)
        .join("\n");
}
