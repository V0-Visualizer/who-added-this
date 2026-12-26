import { t } from "../i18n/index.js";
import { startScanAndOpenPurge } from "../overlay/open.js";
import { playlistIndex } from "../playlist-index/index.js";
import { userPrefs } from "../settings/prefs.js";
import { isTrackUri } from "../spotify/tracks.js";

// The number of places next to the add button of every row in a track list
const ROW_SELECTOR = '.main-trackList-trackListRow, [data-testid="tracklist-row"]';
// Quick Queue and Sort Play add buttons to a row that copy the classes of the add button.
const NOT_FOREIGN = ":not(.queueControl-wrapper *, .likeControl-wrapper *)";
const ROW_ADD_SELECTOR = `.main-trackList-rowAddToPlaylistButton${NOT_FOREIGN}`;
const ROW_ADD_FALLBACK = `[data-testid="add-button"]${NOT_FOREIGN}, button[aria-checked]${NOT_FOREIGN}`;
const rowLiked = new Map(); // uri -> is it in Liked Songs
export const rowLikedAsked = new Set(); // uris whose answer is on its way or up to date
let rowCountsQueued = false;

// Spotify Desktop shows the title of a track as plain text, so the page itself does
// not say which track a row is for. React knows: the add button was given the uri.
function getRowTrackUri(row, add) {
    const key = Object.keys(add).find((name) => name.startsWith("__reactFiber$"));
    let fiber = key && add[key];
    for (let depth = 0; fiber && depth < 30; depth++) {
        const uri = fiber.memoizedProps?.uri;
        if (isTrackUri(uri)) return uri;
        fiber = fiber.return;
    }
    // The web player links the title.
    const link = row.querySelector('a[href*="/track/"]');
    const id = link?.getAttribute("href").match(/\/track\/([^/?#]+)/)?.[1];
    return id ? `spotify:track:${id}` : null;
}

async function askRowLiked(uris) {
    for (const uri of uris) rowLikedAsked.add(uri);
    try {
        const answers = await Spicetify.Platform.LibraryAPI.contains(...uris);
        uris.forEach((uri, i) => rowLiked.set(uri, Boolean(answers[i])));
        queueRowCounts();
    } catch {
        // The numbers then leave out Liked Songs.
    }
}

function createRowCount() {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "tp-row-count";
    el.tabIndex = -1; // like Spotify's own buttons in a row
    // The row must not select, play or drag because of this button.
    for (const type of ["mousedown", "pointerdown", "dblclick"]) {
        el.addEventListener(type, (e) => e.stopPropagation());
    }
    el.addEventListener("click", (e) => {
        e.stopPropagation();
        startScanAndOpenPurge(el.dataset.uri, { openIfEmpty: true });
    });
    return el;
}

export function updateRowCounts() {
    rowCountsQueued = false;
    const show = userPrefs.showRowCounts && playlistIndex.initialized;
    document.documentElement.classList.toggle("tp-row-counts", Boolean(show));
    const unknown = new Set();

    for (const row of document.querySelectorAll(ROW_SELECTOR)) {
        let el = row.querySelector(".tp-row-count");
        const add =
            row.querySelector(ROW_ADD_SELECTOR) || row.querySelector(ROW_ADD_FALLBACK);
        const uri = show && add ? getRowTrackUri(row, add) : null;
        let count = uri ? playlistIndex.getPlaylistCount(uri) : 0;
        if (count > 0 && userPrefs.includeLikedInCount) {
            if (!rowLikedAsked.has(uri)) unknown.add(uri);
            if (rowLiked.get(uri)) count++;
        }
        // One place is what the green check already says.
        if (count < 2) {
            el?.remove();
            continue;
        }

        const cell = add?.closest('.main-trackList-rowSectionEnd, [role="gridcell"]');
        if (!cell) {
            el?.remove();
            continue;
        }
        let item = add;
        while (item.parentElement !== cell) item = item.parentElement;
        el ||= createRowCount();
        // With buttons of other extensions in front, the number no longer fits and would
        // cover the next column. The styles then make room between the two buttons. In the
        // page it goes behind the add button, because Sort Play insists on the place before.
        const previous = item.previousElementSibling;
        const crowded = Boolean(previous && (previous !== el || el.previousElementSibling));
        el.classList.toggle("tp-row-count-between", crowded);
        const before = crowded ? item.nextElementSibling : item;
        const placed = el === before || el.nextElementSibling === before;
        if (el.parentElement !== cell || !placed) cell.insertBefore(el, before);
        if (el.dataset.uri !== uri || el.textContent !== String(count)) {
            el.dataset.uri = uri;
            el.textContent = String(count);
            el.title = t("rowCountTooltip", { count });
            el.setAttribute("aria-label", el.title);
        }
    }
    if (unknown.size > 0) askRowLiked([...unknown]);
}

export function queueRowCounts() {
    if (rowCountsQueued) return;
    rowCountsQueued = true;
    requestAnimationFrame(updateRowCounts);
}
