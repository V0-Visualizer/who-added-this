import { IS_MAC, VERSION } from "../constants.js";
import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { openPanelForCurrentTrack } from "../overlay/open.js";
import { closeOverlay, updateOverlay } from "../overlay/state.js";
import { formatDay } from "../people.js";
import { CHANGELOG, changesSince } from "../settings/changelog.js";
import { svgNode } from "./parts.js";
import { h, React, useEffect, useRef } from "./react.js";

const MAC_KEYS = { ctrl: "⌃", alt: "⌥", shift: "⇧", meta: "⌘" };
const MAC_KEY_ICONS = {
    "⌃": [ICONS.keyControl, "Control"],
    "⌥": [ICONS.keyOption, "Option"],
    "⇧": [ICONS.keyShift, "Shift"],
    "⌘": [ICONS.keyCommand, "Command"],
    "⌫": [ICONS.keyDelete, "Delete"],
};
// The panel takes Cmd and Ctrl for the same.
export const MAIN_KEY = IS_MAC ? "⌘" : "Ctrl";

export function shortcutKeys(value) {
    return value
        ? value
              .split(/\+(?=.)/)
              .map((key) => (IS_MAC && MAC_KEYS[key]) || key[0].toUpperCase() + key.slice(1))
        : [t("shortcutOff")];
}

export function Keys({ keys, waiting }) {
    return h(
        "span",
        { className: `tp-keys${waiting ? " tp-keys-wait" : ""}`, dir: "ltr" },
        ...keys.map((key, i) => {
            const [icon, name] = MAC_KEY_ICONS[key] || [];
            return icon
                ? h("kbd", { key: i, title: name, "aria-label": name }, svgNode(icon))
                : h("kbd", { key: i }, key);
        })
    );
}

// The shortcuts, over the whole panel: by itself on the first start, and later
// from the settings.
// What is new since the version before, or everything when opened in the settings.
export function News({ from, alone, onDragStart }) {
    const buttonRef = useRef(null);
    useEffect(() => {
        buttonRef.current.focus({ preventScroll: true, focusVisible: false });
    }, []);
    const list = from ? changesSince(from.version) : CHANGELOG;
    return h(
        "div",
        { className: "tp-guide tp-news", role: "dialog", "aria-label": t("newsTitle") },
        h(
            "div",
            { className: "tp-news-head", onMouseDown: onDragStart },
            h("span", { className: "tp-guide-mark" }, svgNode(ICONS.logoLarge)),
            h(
                "div",
                null,
                h("div", { className: "tp-guide-title" }, t("newsTitle")),
                h(
                    "div",
                    { className: "tp-guide-text" },
                    from?.exact
                        ? t("newsUpdated", { from: from.version, version: VERSION })
                        : t("versionRow", { version: VERSION })
                )
            )
        ),
        h(
            "div",
            { className: "tp-news-body", tabIndex: 0, "aria-label": t("newsDesc") },
            ...list.map(({ version, date, items }) =>
                h(
                    "section",
                    { key: version },
                    h(
                        "h3",
                        null,
                        version,
                        h("small", null, formatDay(new Date(`${date}T12:00:00`)))
                    ),
                    h(
                        "ul",
                        null,
                        ...items.map(([icon, key]) => {
                            const [title, text] = (
                                IS_MAC ? t(key).replace(/(Ctrl|Strg)\+/, "$1+Shift+") : t(key)
                            ).split("|");
                            return h(
                                "li",
                                { key },
                                svgNode(ICONS[icon]),
                                h("div", null, h("b", null, title), h("p", null, text))
                            );
                        })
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
                    onClick: () => (alone ? closeOverlay() : updateOverlay({ news: null })),
                },
                t("close")
            )
        )
    );
}

export function Guide({ first, prefs, onDragStart, fitContent }) {
    const buttonRef = useRef(null);
    const bodyRef = useRef(null);
    // On the first start every shortcut is in sight without scrolling. Later the
    // panel keeps the size it has.
    React.useLayoutEffect(() => (first ? fitContent(bodyRef.current, 420) : undefined), []);
    useEffect(() => {
        buttonRef.current.focus({ preventScroll: true, focusVisible: false });
    }, []);
    const rows = [
        [shortcutKeys(prefs.shortcut), t("shortcutDesc")],
        [shortcutKeys(prefs.shortcutAdd), t("keyAdd")],
        [shortcutKeys(prefs.shortcutPower), t("powerPlaceholder")],
        [[t("keySpace")], t("keyTick")],
        [["P"], t("keyLock")],
        [["O"], t("keyOpen")],
        [["Esc"], t("keyClose")],
        [[t("keyRightClick")], t("keyMenu")],
        // The first start only shows what fits.
        ...(first
            ? []
            : [
                  [["I"], t("keyIgnore")],
                  [["A"], t("ticksMenu")],
                  [["M"], t("keyMove")],
                  [[MAIN_KEY, "Z"], t("undo")],
                  [[MAIN_KEY, "A"], t("keyAll")],
                  [["↑", "↓"], t("keyMoveRow")],
                  [["Enter"], t("keySave")],
                  [["/"], t("keySearch")],
                  [[IS_MAC ? "⌫" : "Backspace"], t("back")],
                  [["1", "…", "7"], t("keyTabs")],
              ]),
    ];
    function done() {
        updateOverlay({ guide: null });
        if (first) openPanelForCurrentTrack();
    }
    return h(
        "div",
        {
            className: `tp-guide${first ? "" : " tp-guide-again"}`,
            role: "dialog",
            "aria-label": t("keysAll"),
        },
        h(
            "div",
            { ref: bodyRef, className: "tp-guide-body", onMouseDown: onDragStart },
            h("span", { className: "tp-guide-mark" }, svgNode(ICONS.logoLarge)),
            h("div", { className: "tp-guide-title" }, first ? t("appName") : t("keysAll")),
            first ? h("div", { className: "tp-guide-text" }, t("guideText")) : null,
            h(
                "div",
                { className: "tp-guide-rows" },
                ...rows.map(([keys, text], i) =>
                    h(
                        "div",
                        { key: i, style: { "--n": i } },
                        h("span", null, text),
                        h(Keys, { keys })
                    )
                )
            ),
            first ? h("div", { className: "tp-guide-note" }, t("guideLater")) : null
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
                first ? t("guideStart") : t("close")
            )
        )
    );
}
