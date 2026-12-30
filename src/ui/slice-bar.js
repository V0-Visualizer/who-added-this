import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { closeOverlay, openStats, updateOverlay } from "../overlay/state.js";
import { openSupportPage } from "../spotify/open.js";
import { svgNode } from "./parts.js";
import { h } from "./react.js";
import { openUpdate, useSettingsLabel } from "./settings/version.js";

export function SliceBar({ tab, onSelectPurge, onLogoClick, onDragStart }) {
    const settings = useSettingsLabel();
    const button = (icon, label, active, onClick, page, marked = false) =>
        h(
            "button",
            {
                type: "button",
                "data-key": page,
                className: `tp-icon-btn${marked ? " tp-has-update" : ""}`,
                title: label,
                "aria-label": label,
                "aria-current": active ? "page" : undefined,
                onClick,
            },
            svgNode(icon)
        );
    return h(
        "div",
        { className: "tps-bar", onMouseDown: onDragStart },
        h(
            "button",
            {
                type: "button",
                className: "tps-mark",
                "aria-label": t("playEgg"),
                onClick: onLogoClick,
            },
            svgNode(ICONS.logoLarge)
        ),
        h(
            "span",
            { className: "tps-support-slot" },
            h(
                "button",
                {
                    type: "button",
                    className: "tps-support",
                    title: t("supportProject"),
                    "aria-label": t("supportProject"),
                    onClick: () => openSupportPage(),
                },
                svgNode(ICONS.support)
            ),
            settings.marked
                ? h(
                      "button",
                      {
                          type: "button",
                          className: "tp-update-btn",
                          title: settings.news,
                          "aria-label": settings.news,
                          onClick: openUpdate,
                      },
                      svgNode(ICONS.download)
                  )
                : null
        ),
        button(ICONS.track, t("tabPurge"), tab === "purge", onSelectPurge, 1),
        button(ICONS.library, t("tabPlaylists"), tab === "playlists", () =>
            updateOverlay({ tab: "playlists", lists: "all", playlist: null }), 2
        ),
        button(ICONS.crown, t("mostSaved"), tab === "ranking", () =>
            updateOverlay({ tab: "ranking" }), 3
        ),
        button(ICONS.copies, t("tabCleanup"), tab === "copies", () =>
            updateOverlay({ tab: "copies", kind: "copies", copiesOf: null }), 4
        ),
        button(ICONS.history, t("tabHistory"), tab === "history", () =>
            updateOverlay({ tab: "history" }), 5
        ),
        button(ICONS.stats, t("tabStats"), tab === "stats", openStats, 6),
        button(
            ICONS.settings,
            settings.label,
            tab === "settings",
            () => updateOverlay({ tab: "settings" }),
            7,
            settings.marked
        ),
        button(ICONS.close, t("close"), false, closeOverlay)
    );
}
