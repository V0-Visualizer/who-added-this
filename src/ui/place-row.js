import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { openInSpotify } from "../spotify/open.js";
import { LockButton, rowHandlers, svgNode } from "./parts.js";
import { Adder, SharedMark } from "./people.js";
import { h } from "./react.js";

// Artwork that opens its page. Not a button of its own inside a row: the
// row answers to O instead.
export function openProps(key, trackUri) {
    const label = key.includes(":track:") ? t("openTrack") : t("openPlaylist");
    return {
        title: label,
        onMouseDown: (e) => {
            if (e.button === 0) e.stopPropagation();
        },
        onClick: (e) => {
            e.stopPropagation();
            openInSpotify(key, trackUri);
        },
    };
}

// icon: what a click does, if it does not open the page.
export function OpenHint({ icon = ICONS.open }) {
    return h(
        "span",
        { className: "tp-open-hint", "aria-hidden": true },
        svgNode(icon)
    );
}

export function LockQuestion({ onAnswer }) {
    const answer = (yes) => (e) => {
        e.stopPropagation();
        onAnswer(yes);
    };
    return h(
        "span",
        {
            className: "tp-ask",
            role: "alertdialog",
            "aria-label": t("lockedAsk"),
            onClick: (e) => e.stopPropagation(),
            onKeyDown: (e) => {
                e.stopPropagation();
                if (e.key === "Escape") onAnswer(false);
            },
        },
        h("span", null, t("lockedAsk")),
        h(
            "button",
            { type: "button", className: "tp-ask-yes", onClick: answer(true) },
            t("yes")
        ),
        h("button", { type: "button", autoFocus: true, onClick: answer(false) }, t("no"))
    );
}

export function PlaceRow({
    id,
    away,
    label,
    art,
    count,
    checked,
    step,
    locked,
    guarded,
    asking,
    onAnswer,
    openKey,
    trackUri,
    adder,
    shared,
    onToggle,
    onProtect,
}) {
    return h(
        "div",
        {
            className: `tp-row${away ? " tp-row-away" : ""}`,
            "data-place": id,
            role: "checkbox",
            tabIndex: locked ? -1 : 0,
            "aria-checked": checked,
            "aria-disabled": locked,
            ...rowHandlers(locked, onToggle, onProtect, () =>
                openInSpotify(openKey, trackUri)
            ),
        },
        h(
            "span",
            { className: "tp-open", ...openProps(openKey, trackUri) },
            art,
            h(OpenHint)
        ),
        asking
            ? h(LockQuestion, { onAnswer })
            : h(
                  "span",
                  { className: "tp-row-label", title: label },
                  label,
                  adder ? h(Adder, { entry: adder }) : null
              ),
        shared ? h(SharedMark) : null,
        h(LockButton, { on: guarded, onToggle: onProtect }),
        count > 1 ? h("span", { className: "tp-pill" }, `×${count}`) : null,
        step === "working"
            ? h("span", { className: "tp-check tp-check-busy" }, svgNode(ICONS.spinner))
            : h(
                  "span",
                  { className: `tp-check${checked ? " tp-check-on" : ""}` },
                  checked ? svgNode(ICONS.check) : null
              )
    );
}
