import { t } from "./i18n/index.js";
import { openPanelForCurrentTrack, openTicks } from "./overlay/open.js";
import { closeOverlay, overlayState, updateOverlay } from "./overlay/state.js";
import { userPrefs } from "./settings/prefs.js";
import { isTrackUri } from "./spotify/tracks.js";

// "ctrl+shift+t" for a key press, or null for keys that cannot be a shortcut.
export function shortcutOf(e) {
    const letter = e.code?.match(/^Key([A-Z])$/)?.[1];
    let key = null;
    if (/^[!-~]$/.test(e.key)) key = e.key.toLowerCase();
    // Keyboards without Latin letters
    else if (letter) key = letter.toLowerCase();
    else if (/^F\d+$/.test(e.key)) key = e.key.toLowerCase();
    // Alone it plays and pauses.
    else if (e.code === "Space" && (e.ctrlKey || e.altKey || e.metaKey)) key = "space";
    if (!key) return null;
    const held = ["ctrl", "alt", "shift", "meta"].filter((name) => e[`${name}Key`]);
    return [...held, key].join("+");
}

export const SHORTCUT_PREFS = ["shortcut", "shortcutAdd", "shortcutPower"];

export function togglePower(on = !overlayState.power) {
    updateOverlay({ power: on });
}

// Before Spotify and also while typing, because nothing is typed with Ctrl. A single
// letter only counts outside of text fields.
export function onPowerKey(e) {
    const { shortcutPower } = userPrefs;
    if (!shortcutPower || e.repeat || e.isComposing || shortcutOf(e) !== shortcutPower) return;
    if (isTyping(e) && !/^(ctrl|alt|meta)\+/.test(shortcutPower)) return;
    if (document.querySelector(".tp-keys-wait")) return; // It is being chosen.
    e.preventDefault();
    e.stopPropagation();
    togglePower();
}

const isTyping = ({ target }) =>
    Boolean(target?.isContentEditable || target?.closest?.("input, textarea, select"));

export function onShortcut(e) {
    if (e.repeat || e.defaultPrevented || isTyping(e)) return;
    const pressed = shortcutOf(e);
    if (!pressed) return;
    const { open, tab } = overlayState;
    if (pressed === userPrefs.shortcut) {
        e.preventDefault();
        if (open) closeOverlay();
        else openPanelForCurrentTrack();
    } else if (pressed === userPrefs.shortcutAdd) {
        e.preventDefault();
        const uri = Spicetify.Player.data?.item?.uri;
        if (open && tab === "ticks") closeOverlay();
        else if (isTrackUri(uri)) openTicks(uri);
        else Spicetify.showNotification(t("noPlayingTrack"), true);
    }
}

// The keys inside the panel press the button that has them in data-key.
// The row next to one: up and down also work in a grid.
export function rowBeside(rows, from, key) {
    const at = rows.indexOf(from);
    if (key === "ArrowLeft") return rows[at - 1];
    if (key === "ArrowRight") return rows[at + 1];
    const down = key === "ArrowDown";
    const here = from.getBoundingClientRect();
    let best = null;
    for (const row of down ? rows.slice(at + 1) : rows.slice(0, at).reverse()) {
        const box = row.getBoundingClientRect();
        const far = down ? box.top - here.top : here.top - box.top;
        if (far < 2) continue;
        const aside = Math.abs(box.left - here.left);
        if (best && far > best.far + 2) break; // the next line
        if (!best || aside < best.aside) best = { row, far, aside };
    }
    return best?.row;
}

// From row to row, and from the search to the first one.
function moveFocus(e, panel) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
    const { activeElement: focus } = document;
    const rows = [...panel.querySelectorAll('.tp-main :is([role="checkbox"], .tp-pl, .tp-most-row)')];
    const isRow = rows.includes(focus);
    const sideways = e.key === "ArrowLeft" || e.key === "ArrowRight";
    if (sideways && !(isRow && focus.closest(".tp-pl-grid, .tp-most-grid"))) return false;
    if (!isRow) {
        const idle = !focus || focus === document.body || focus === panel;
        const search = focus?.matches(".tp-search-input:not([role])");
        if (!(idle || (search && e.key === "ArrowDown"))) return false;
    }
    const row = isRow ? rowBeside(rows, focus, e.key) : rows[0];
    if (row) {
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: "nearest" });
    } else if (isRow && e.key === "ArrowUp") {
        panel.querySelector(".tp-search-input")?.focus();
    }
    return isRow || Boolean(row);
}

const PANEL_KEYS = { a: "a", m: "m", "ctrl+z": "undo", "ctrl+a": "all" };

export function onPanelKey(e, panel) {
    const isArrow = /^Arrow/.test(e.key);
    if (!panel || (e.repeat && !isArrow) || e.defaultPrevented || e.isComposing) return;
    const { guide, news, ignored, support } = overlayState;
    // Something lies over the page, or a new shortcut is being chosen.
    if (guide || news || ignored || support) return;
    if (panel.querySelector(".tp-egg, .tp-menu-panel, .tp-keys-wait")) return;
    // Clicks can remove the focused button. In the rest of Spotify the keys stay its own.
    const { activeElement: focus } = document;
    if (focus && focus !== document.body && !panel.contains(focus)) return;

    if (isArrow) {
        if (!moveFocus(e, panel)) return;
        e.preventDefault();
        e.stopPropagation();
        return;
    }

    let el = null;
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        el = panel.querySelector('[data-key="save"]:enabled');
    } else if (isTyping(e)) {
        return;
    } else if (e.key === "/") {
        el = panel.querySelector(".tp-search-input");
    } else if (e.key === "Backspace") {
        el = panel.querySelector(".tp-back:enabled");
    } else {
        const own = shortcutOf(e);
        const pressed = own?.replace("meta+", "ctrl+");
        const isTaken = (name) => [own, pressed].includes(userPrefs[name]);
        if (!pressed || SHORTCUT_PREFS.some(isTaken)) return;
        // Some keyboards, like the French one, need Shift for the digits.
        const digit = pressed.match(/^(?:shift\+)?([1-7])$/)?.[1];
        const key = PANEL_KEYS[pressed] || digit;
        if (key) el = panel.querySelector(`[data-key="${key}"]:enabled`);
    }
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    if (el.matches("input")) el.focus();
    else el.click();
}
