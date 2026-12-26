import { NP_BTN_ID, NP_GAP } from "../constants.js";
import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { queueRowCounts } from "./track-rows.js";
import { openPanelForCurrentTrack } from "../overlay/open.js";
import { closeOverlay, overlayState } from "../overlay/state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { userPrefs } from "../settings/prefs.js";
import { isTrackLiked, isTrackUri } from "../spotify/tracks.js";

// Left Now Playing Bar Button (Robust Mount Right Next to Add Button)
export let npButtonEl = null;
export let npLoadingText = null;
export function setNowPlayingText(text) {
    npLoadingText = text;
    updateNowPlayingButton();
}

let currentLikedUri = null;
let currentLikedValue = false;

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
        updateNowPlayingButton();
        return;
    }
    if (currentLikedUri !== uri) currentLikedValue = false;
    currentLikedUri = uri;
    try {
        const liked = await isTrackLiked(uri);
        if (currentLikedUri === uri) {
            currentLikedValue = Boolean(liked);
            updateNowPlayingButton();
        }
    } catch {
        // ignore
    }
}

function createNowPlayingButton() {
    const btn = document.createElement("button");
    btn.id = NP_BTN_ID;
    btn.type = "button";
    btn.className = "tp-np-btn";
    btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (overlayState.open) {
            closeOverlay();
            return;
        }
        openPanelForCurrentTrack();
    });
    return btn;
}

export function findLeftNowPlayingContainer() {
    const selectors = [
        '[data-testid="now-playing-widget"]',
        ".main-nowPlayingWidget-nowPlaying",
        ".main-nowPlayingBar-left",
        'footer[data-testid="now-playing-bar"] > div > div:first-child',
        'aside[data-testid="now-playing-bar"] > div > div:first-child',
    ];
    for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el) return el;
    }
    // Fallback: locate the footer containing the play/pause control and grab its left column
    const playBtn = document.querySelector('[data-testid="control-button-playpause"]');
    const footer = playBtn?.closest("footer");
    if (footer) {
        const left = footer.querySelector(":scope > div > div:first-child");
        if (left) return left;
    }
    return null;
}

export function findAddButtonInLeftBar(container) {
    if (!container) return null;
    const direct =
        container.querySelector('button[data-testid="add-button"]') ||
        container.querySelector(".main-addButton-button") ||
        container.querySelector('button[aria-checked="true"]') ||
        container.querySelector('button[aria-checked="false"]');
    if (direct) return direct;

    // Match by aria-label keywords across locales (Add to Liked / Playlist / Library)
    const buttons = Array.from(container.querySelectorAll("button")).filter(
        (b) => b.id !== NP_BTN_ID
    );
    for (const btn of buttons) {
        const label = (btn.getAttribute("aria-label") || "").toLowerCase();
        if (
            label.includes("liked") ||
            label.includes("playlist") ||
            label.includes("library") ||
            label.includes("beğen") ||
            label.includes("çalma") ||
            label.includes("kitaplığ") ||
            label.includes("save") ||
            label.includes("kaydet")
        ) {
            return btn;
        }
    }

    // Last button in the widget (after cover & track info)
    if (buttons.length > 0) {
        return buttons[buttons.length - 1];
    }
    return null;
}

export function mountNowPlayingButton() {
    const container = findLeftNowPlayingContainer();
    if (!container) return false;

    if (!npButtonEl) {
        npButtonEl = document.getElementById(NP_BTN_ID) || createNowPlayingButton();
    }

    const addBtn = findAddButtonInLeftBar(container);
    if (addBtn && addBtn.parentNode) {
        if (addBtn.nextElementSibling !== npButtonEl) {
            addBtn.insertAdjacentElement("afterend", npButtonEl);
        }
    } else if (!container.contains(npButtonEl)) {
        container.appendChild(npButtonEl);
    }

    updateNowPlayingButton();
    return true;
}

// Spotify wraps the add button differently from version to version, so measure
// where its icon is instead of trusting the layout around it.
function alignNowPlayingButton() {
    const icon = findAddButtonInLeftBar(findLeftNowPlayingContainer())?.querySelector("svg");
    if (!icon) return;
    const from = icon.getBoundingClientRect();
    const to = npButtonEl.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const down = from.top + from.height / 2 - (to.top + to.height / 2);
    const gap = document.dir === "rtl" ? from.left - to.right : to.left - from.right;
    const nudge = (property, by) => {
        if (Math.abs(by) < 0.5) return;
        const now = parseFloat(getComputedStyle(npButtonEl)[property]) || 0;
        npButtonEl.style[property] = `${Math.round((now + by) * 2) / 2}px`;
    };
    nudge("top", down);
    nudge("marginInlineStart", NP_GAP - gap);
}

// Replaces the icon only when the mode changes, so the spinner keeps turning.
function setNpContent(mode, icon, text) {
    if (npButtonEl.dataset.mode !== mode) {
        npButtonEl.dataset.mode = mode;
        npButtonEl.innerHTML = `${icon}<span class="tp-np-text"></span>`;
    }
    const label = npButtonEl.lastElementChild;
    if (label.textContent !== text) label.textContent = text;
}

function setNpLabel(label) {
    npButtonEl.title = label;
    npButtonEl.setAttribute("aria-label", label);
}

export function updateNowPlayingButton() {
    queueRowCounts();
    if (!npButtonEl || !npButtonEl.isConnected) return;

    const currentUri = Spicetify.Player.data?.item?.uri;
    const hasTrack = isTrackUri(currentUri);
    // The song change event can arrive before the player data is updated.
    if (hasTrack && currentLikedUri !== currentUri) refreshCurrentTrackLiked();
    const playlistCount =
        hasTrack && playlistIndex.initialized
            ? playlistIndex.getPlaylistCount(currentUri)
            : null;
    const likedBonus =
        hasTrack &&
        userPrefs.includeLikedInCount &&
        currentLikedUri === currentUri &&
        currentLikedValue
            ? 1
            : 0;
    const count =
        playlistCount !== null
            ? playlistCount + likedBonus
            : likedBonus > 0
              ? likedBonus
              : null;

    npButtonEl.classList.toggle("tp-np-active", overlayState.open);
    npButtonEl.classList.toggle("tp-np-has-count", Boolean(count && count > 0));

    if (npLoadingText !== null) {
        setNpContent("loading", ICONS.spinner, npLoadingText);
        setNpLabel(
            npLoadingText !== "..."
                ? t("scanningProgress", { progress: npLoadingText })
                : t("scanning")
        );
    } else if (count !== null && count > 0) {
        setNpContent("count", ICONS.purge, String(count));
        setNpLabel(count === 1 ? t("playbarTooltipOne") : t("playbarTooltipCount", { count }));
    } else {
        setNpContent("idle", ICONS.purge, "");
        setNpLabel(t("contextRemove"));
    }
    alignNowPlayingButton();
}
