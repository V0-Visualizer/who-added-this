import { COMPAT_STORAGE_KEY, VERSION } from "../constants.js";
import { t } from "../i18n/index.js";
import { problems } from "./problems.js";

// What Spotify has to offer. Without the first ones the extension does not work, the
// others have a replacement or are only needed for one thing.
const SPOTIFY_NEEDS = [
    ["Platform.PlaylistAPI.getContents", true],
    ["Platform.PlaylistAPI.add", true],
    ["Platform.PlaylistAPI.remove", true],
    ["Platform.RootlistAPI.getContents", true],
    ["Platform.LibraryAPI.contains", true],
    ["Platform.History.push", true],
    ["Player.addEventListener", true],
    ["ContextMenu.Item", true],
    ["URI.fromString", true],
    ["Platform.LibraryAPI.add", false],
    ["Platform.LibraryAPI.remove", false],
    ["Platform.LibraryAPI.getContents", false],
    ["Platform.RootlistAPI.createPlaylist", false],
    ["Platform.PlaylistAPI.getMetadata", false],
    ["CosmosAsync.get", false],
    ["GraphQL.Request", false],
];

export const compat = {
    // Only the last part is of interest: "PlaylistAPI.add"
    missing(which = true) {
        return SPOTIFY_NEEDS.filter(([path, needed]) => {
            if (needed !== which) return false;
            try {
                const found = path.split(".").reduce((at, key) => at?.[key], Spicetify);
                return typeof found !== "function";
            } catch {
                return true;
            }
        }).map(([path]) => path.replace(/^Platform\./, ""));
    },

    // Says it once for each version of Spotify and of this extension.
    check() {
        const missing = this.missing();
        if (missing.length === 0) return;
        problems.add("Missing in Spotify", missing.join(", "));
        const stamp = [VERSION, Spicetify.Platform?.version, ...missing].join("|");
        try {
            if (localStorage.getItem(COMPAT_STORAGE_KEY) === stamp) return;
            localStorage.setItem(COMPAT_STORAGE_KEY, stamp);
        } catch {
            return; // It would say so on every start.
        }
        Spicetify.showNotification(t("compatToast"), true);
    },
};
