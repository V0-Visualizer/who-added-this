import {
    GUIDE_STORAGE_KEY,
    STORAGE_KEY,
    UPDATE_STORAGE_KEY,
    VERSION_STORAGE_KEY,
} from "../constants.js";
import { updates } from "./updates.js";

// Updates. A manual copy stays as it is until someone replaces it. From Marketplace the new
// one is loaded at the next start.
// What each version brought, the newest first: [icon, text]. The texts are in
// TRANSLATIONS, with the title before the bar.
export const CHANGELOG = [
    {
        version: "1.8.1",
        date: "2026-12-30",
        items: [["refresh", "logArrive"]],
    },
    {
        version: "1.8.0",
        date: "2026-12-30",
        items: [
            ["eyeOff", "logIgnore"],
            ["crown", "logHideLocked"],
            ["library", "logLockedPage"],
        ],
    },
    {
        version: "1.7.0",
        date: "2026-12-30",
        items: [
            ["people", "logCrew"],
            ["shield", "logCreator"],
            ["filter", "logWho"],
        ],
    },
    {
        version: "1.6.2",
        date: "2026-12-30",
        items: [["check", "logSmooth"]],
    },
    {
        version: "1.6.1",
        date: "2026-12-30",
        items: [["check", "logSmall161"]],
    },
    {
        version: "1.6.0",
        date: "2026-12-30",
        items: [
            ["crown", "logRanking"],
            ["history", "logNewHistory"],
            ["playFull", "logCover"],
            ["back", "logResume"],
            ["settings", "logPages"],
            ["check", "logSmall160"],
        ],
    },
    {
        version: "1.5.2",
        date: "2026-12-27",
        items: [
            ["shield", "logWhole"],
            ["settings", "logMac"],
            ["check", "logSmall152"],
        ],
    },
    {
        version: "1.5.1",
        date: "2026-12-26",
        items: [["check", "logSmall151"]],
    },
    {
        version: "1.5.0",
        date: "2026-12-26",
        items: [
            ["message", "logDiag"],
            ["shield", "logCrash"],
            ["refresh", "logCompat"],
        ],
    },
    {
        version: "1.4.0",
        date: "2026-12-26",
        items: [
            ["search", "logPower"],
            ["plus", "logTicks"],
            ["library", "logPlaylist"],
            ["playlist", "logNewList"],
            ["grip", "logListOrder"],
            ["history", "logListFacts"],
            ["trash", "logTosses"],
            ["library", "logLarge"],
            ["track", "logSongs"],
            ["move", "logMoveMany"],
            ["settings", "logKeys"],
        ],
    },
    {
        version: "1.3.0",
        date: "2026-12-26",
        items: [
            ["broom", "logCleanup"],
            ["copies", "logCopies"],
            ["people", "logPeople"],
            ["move", "logMove"],
            ["shield", "logShared"],
            ["open", "logPlace"],
            ["history", "logHistory"],
            ["news", "logNews"],
        ],
    },
    {
        version: "1.2.0",
        date: "2026-12-25",
        items: [
            ["message", "logFeedback"],
            ["download", "logButton"],
            ["swap", "logSmall"],
        ],
    },
    {
        version: "1.1.0",
        date: "2026-12-25",
        items: [
            ["settings", "logVersion"],
            ["clock", "logCheck"],
        ],
    },
    { version: "1.0.1", date: "2026-12-25", items: [["library", "logBadge"]] },
    {
        version: "1.0.0",
        date: "2026-12-22",
        items: [
            ["trash", "logRemove"],
            ["undo", "logUndo"],
            ["lockClosed", "logOrder"],
            ["heart", "logLooks"],
        ],
    },
];

// The version that ran here before. Up to 1.2.0 it was not written down, but each of
// them left something behind: the update check came with 1.1.0. null: a first start.
export function lastVersion() {
    try {
        const has = (key) => localStorage.getItem(key) !== null;
        const saved = localStorage.getItem(VERSION_STORAGE_KEY);
        if (saved) return { version: saved, exact: true };
        if (has(UPDATE_STORAGE_KEY)) return { version: "1.1.0", exact: false };
        if (has(GUIDE_STORAGE_KEY) || has(STORAGE_KEY)) {
            return { version: "1.0.0", exact: false };
        }
    } catch {
        // Storage cannot be read
    }
    return null;
}

export const changesSince = (version) =>
    CHANGELOG.filter((entry) => updates.isNewer(entry.version, version));
