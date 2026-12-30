import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { updateOverlay } from "../overlay/state.js";
import { updatePrefs } from "../settings/prefs.js";
import { svgNode } from "./parts.js";
import { h, useEffect, useRef } from "./react.js";

// Over the panel after the first playlist was ignored: what that means, and where it went.
export function IgnoredNote({ pl, onDragStart }) {
    const buttonRef = useRef(null);
    useEffect(() => {
        const before = document.activeElement;
        buttonRef.current.focus({ preventScroll: true, focusVisible: false });
        return () => {
            if (before?.isConnected) before.focus({ preventScroll: true, focusVisible: false });
        };
    }, []);
    function done() {
        updatePrefs({ ignoreExplained: true });
        updateOverlay({ ignored: null });
    }
    return h(
        "div",
        {
            className: "tp-guide tp-ignored-note",
            role: "dialog",
            "aria-label": t("ignoredTitle"),
            onKeyDown: (e) => {
                if (e.key !== "Escape") return;
                e.stopPropagation(); // The panel stays open.
                done();
            },
        },
        h(
            "div",
            { className: "tp-guide-body", onMouseDown: onDragStart },
            h(
                "span",
                { className: "tp-ignored-cover" },
                pl.imageUrl
                    ? h("img", { src: pl.imageUrl, alt: "", draggable: false })
                    : svgNode(ICONS.playlist),
                h("i", null, svgNode(ICONS.eyeOff))
            ),
            h("div", { className: "tp-guide-title" }, t("ignoredTitle")),
            h("div", { className: "tp-guide-text tp-ignored-name", title: pl.name }, pl.name),
            h(
                "div",
                { className: "tp-guide-rows" },
                ...[
                    [ICONS.eyeOff, "ignoredNowhere"],
                    [ICONS.shield, "ignoredSafe"],
                    [ICONS.undo, "ignoredWhere"],
                ].map(([icon, key], i) =>
                    h(
                        "div",
                        { key, style: { "--n": i } },
                        svgNode(icon),
                        h("span", null, t(key)),
                        // The same switch as in the Playlists tab
                        key === "ignoredWhere"
                            ? h(
                                  "span",
                                  { className: "tp-title-tabs", "aria-hidden": true },
                                  ...["library", "lockClosed", "shield", "eyeOff"].map((name) =>
                                      h(
                                          "i",
                                          { key: name, "data-on": name === "eyeOff" || undefined },
                                          svgNode(ICONS[name])
                                      )
                                  )
                              )
                            : null
                    )
                )
            )
        ),
        h(
            "div",
            { className: "tp-guide-end" },
            h(
                "button",
                {
                    ref: buttonRef,
                    type: "button",
                    className: "tp-btn tp-btn-danger",
                    onClick: done,
                },
                t("gotIt")
            )
        )
    );
}
