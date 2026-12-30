import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { shortcutOf } from "../keyboard.js";
import { openTicks } from "../overlay/open.js";
import { closeOverlay, updateOverlay } from "../overlay/state.js";
import { supportNote } from "../settings/support.js";
import { urisOf } from "../spotify/playlists.js";
import { h, React, useEffect, useRef, useState, whenReact } from "./react.js";

export function svgNode(svgString) {
    return h("span", {
        style: { display: "inline-flex", alignItems: "center", justifyContent: "center" },
        dangerouslySetInnerHTML: { __html: svgString },
    });
}

export function CloseButton() {
    return h(
        "button",
        {
            type: "button",
            className: "tp-icon-btn",
            title: t("close"),
            "aria-label": t("close"),
            onClick: closeOverlay,
        },
        svgNode(ICONS.close)
    );
}

export function BackButton({ onClick }) {
    return h(
        "button",
        {
            type: "button",
            className: "tp-back",
            title: t("back"),
            "aria-label": t("back"),
            onClick,
        },
        svgNode(ICONS.chevron)
    );
}

// A small "i" with an explanation, on hover, focus or a click. Inside a button it
// is only a mark for the pointer; the button then describes itself.
export function Info({ text, inButton }) {
    const ref = useRef(null);
    const [spot, setSpot] = useState(null);
    const show = () => {
        const panel = ref.current.closest(".tp-panel");
        const [box, icon] = [panel, ref.current].map((el) => el.getBoundingClientRect());
        const width = Math.min(270, box.width - 24);
        const middle = icon.left + icon.width / 2 - box.left;
        const below = box.bottom - icon.bottom > 120;
        setSpot({
            panel,
            style: {
                maxWidth: `${width}px`,
                left: `${Math.max(12, Math.min(middle - 22, box.width - width - 12))}px`,
                ...(below
                    ? { top: `${icon.bottom - box.top + 7}px` }
                    : { bottom: `${box.bottom - icon.top + 7}px` }),
            },
        });
    };
    const hide = () => setSpot(null);
    return h(
        inButton ? "span" : "button",
        {
            ref,
            className: "tp-info",
            ...(inButton
                ? { "aria-hidden": true }
                : { type: "button", "aria-label": text }),
            onMouseEnter: show,
            onMouseLeave: hide,
            onFocus: show,
            onBlur: hide,
            onMouseDown: (e) => e.stopPropagation(),
            onClick: (e) => {
                e.stopPropagation();
                show();
            },
        },
        svgNode(ICONS.info),
        spot
            ? Spicetify.ReactDOM.createPortal(
                  h("span", { className: "tp-info-bubble", style: spot.style }, text),
                  spot.panel
              )
            : null
    );
}

export function Footer({ slim, children }) {
    // Nothing in it: no empty bar.
    if (!React.Children.toArray(children).length) return null;
    return h("div", { className: `tp-footer${slim ? " tp-footer-slim" : ""}` }, children);
}

export function LockButton({ on, onToggle }) {
    const label = on ? t("unprotect") : t("protect");
    return h(
        "button",
        {
            type: "button",
            // The row itself answers to P, so Tab goes from row to row.
            tabIndex: -1,
            className: `tp-lock${on ? " tp-lock-on" : ""}`,
            title: label,
            "aria-label": label,
            onClick: (e) => {
                e.stopPropagation();
                onToggle();
            },
        },
        svgNode(on ? ICONS.lockClosed : ICONS.lockOpen)
    );
}

// Leaves a playlist out everywhere (the row answers to I), or counts it again.
export function IgnoreButton({ on, onToggle }) {
    const label = on ? t("ignoreStop") : t("ignore");
    return h(
        "button",
        {
            type: "button",
            tabIndex: -1,
            className: `tp-lock tp-ignore${on ? " tp-ignore-on" : ""}`,
            title: label,
            "aria-label": label,
            onClick: (e) => {
                e.stopPropagation();
                onToggle();
            },
        },
        svgNode(on ? ICONS.eye : ICONS.eyeOff)
    );
}

// Where the mouse was last moved to.
let mouseAt = [];
whenReact(() =>
    window.addEventListener("mousemove", (e) => (mouseAt = [e.screenX, e.screenY]), {
        capture: true,
        passive: true,
    })
);

export function focusRow({ currentTarget: row, screenX, screenY }) {
    // A list that appears under a resting mouse must not take the focus.
    if (screenX === mouseAt[0] && screenY === mouseAt[1]) return;
    if (row.contains(document.activeElement)) return;
    row.focus({ preventScroll: true, focusVisible: false });
}

// Click or Space ticks a playlist, the middle button or P protects it. Where a playlist
// can be ignored, I does that.
export function rowHandlers(locked, onToggle, onProtect, onOpen, onIgnore) {
    return {
        "aria-keyshortcuts": onIgnore ? "P I O" : "P O",
        // The keys work on the row under the pointer, without a click first.
        onMouseEnter: locked ? undefined : focusRow,
        onClick: () => {
            if (!locked) onToggle();
        },
        onMouseDown: (e) => {
            // No autoscroll on Windows
            if (e.button === 1) e.preventDefault();
        },
        onAuxClick: (e) => {
            if (e.button !== 1) return;
            e.preventDefault();
            if (!locked) onProtect();
        },
        onKeyDown: (e) => {
            // Also on keyboards without Latin letters
            const letter = shortcutOf(e.nativeEvent)?.replace("shift+", "");
            const protect = letter === "p";
            const ignore = letter === "i" && onIgnore;
            if (![" ", "Enter"].includes(e.key) && !protect && !ignore && letter !== "o") return;
            // Keep Space from also toggling playback.
            e.preventDefault();
            e.stopPropagation();
            if (letter === "o") onOpen();
            else if (locked) return;
            else if (ignore) onIgnore();
            else if (protect) onProtect();
            else onToggle();
        },
    };
}

// Waits until the result has been seen, then opens the support screen.
// An undo or a closed panel in the meantime takes it away.
export function SupportCue({ delay = 1400 }) {
    useEffect(() => {
        const timer = setTimeout(() => {
            if (supportNote.isQuiet()) return;
            supportNote.opened();
            updateOverlay({ support: "moment" });
        }, delay);
        return () => clearTimeout(timer);
    }, []);
    return null;
}

export function EmptyState({ icon, text, children }) {
    return h(
        "div",
        { className: "tp-empty", role: "status" },
        h("span", { className: "tp-empty-icon" }, svgNode(icon)),
        text,
        children
    );
}

// The track is nowhere yet, so the next thing to do is to add it.
export function EmptyTrack({ track }) {
    return h(
        EmptyState,
        { icon: ICONS.emptyTrack, text: t("notFound", { name: track.name }) },
        h(
            "button",
            {
                type: "button",
                className: "tp-btn tp-btn-primary tp-ticks-open tp-empty-add",
                "data-key": "a",
                onClick: () => openTicks(urisOf(track), { back: true }),
            },
            svgNode(ICONS.plus),
            t("emptyAdd")
        )
    );
}

// A tick for the whole list, in line with the ticks of the rows.
export function MasterTick({ total, picked, disabled, onPick }) {
    const label = picked === total && total > 0 ? t("deselectAll") : t("selectAll");
    return h(
        "button",
        {
            type: "button",
            className: "tp-master",
            "data-key": "all",
            role: "checkbox",
            "aria-checked": picked === 0 ? false : picked >= total ? true : "mixed",
            title: label,
            "aria-label": label,
            disabled: disabled || total === 0,
            onClick: onPick,
        },
        h(
            "span",
            { className: `tps-tick${picked > 0 ? " tps-tick-on" : ""}` },
            picked > 0 ? svgNode(picked >= total ? ICONS.check : ICONS.minus) : null
        )
    );
}

export function Note({ icon, children }) {
    return h(
        "div",
        { className: "tps-note", role: "status" },
        h("span", { className: "tps-note-icon" }, svgNode(icon)),
        h("span", null, children)
    );
}
