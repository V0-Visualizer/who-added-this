import { LIKED_KEY } from "../constants.js";
import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { updateOverlay } from "../overlay/state.js";
import { isIgnored, isProtected, userPrefs } from "../settings/prefs.js";

// The lock on the page of a locked playlist, next to "Public Playlist" or "Private Playlist"
function getShownPlaylist() {
    const path = Spicetify.Platform?.History?.location?.pathname || "";
    if (path === "/collection/tracks") return LIKED_KEY;
    const id = path.match(/^\/playlist\/([^/?#]+)/)?.[1];
    return id ? `spotify:playlist:${id}` : null;
}

export function updateLockMark() {
    const key = userPrefs.showLockMark ? getShownPlaylist() : null;
    const show = Boolean(key) && isProtected(key) && !isIgnored(key);
    for (const line of document.querySelectorAll(".main-entityHeader-pretitle")) {
        let el = line.querySelector(".tp-lock-mark");
        if (!show) {
            el?.remove();
            continue;
        }
        if (!el) {
            el = document.createElement("button");
            el.type = "button";
            el.className = "tp-lock-mark";
            el.innerHTML = ICONS.lockClosed;
            el.addEventListener("click", (e) => {
                e.stopPropagation();
                updateOverlay({ open: true, tab: "playlists", lists: "locked", playlist: null });
            });
            line.append(el);
        }
        const label = t("lockMarkTooltip");
        if (el.title !== label) {
            el.title = label;
            el.setAttribute("aria-label", label);
        }
    }
}
