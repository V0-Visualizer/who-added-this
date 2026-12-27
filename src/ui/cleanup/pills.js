import { cleanupCounts } from "../../cleanup/counts.js";
import { activeLocaleTag, t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { updateOverlay } from "../../overlay/state.js";
import { playlistIndex } from "../../playlist-index/index.js";
import { userPrefs } from "../../settings/prefs.js";
import { svgNode } from "../parts.js";
import { h, useEffect, useState } from "../react.js";

export const CLEANUP_KINDS = [
    ["copies", ICONS.copies, "tabCopies"],
    ["versions", ICONS.versions, "kindVersions"],
    ["unplayable", ICONS.blocked, "kindUnplayable"],
    ["forgotten", ICONS.clock, "kindForgotten"],
    ["others", ICONS.people, "kindOthers"],
    ["compare", ICONS.compare, "kindCompare"],
];

// The same row at the same place for every kind, so nothing moves on a click.
export function CleanupPills({ active, prefs = userPrefs }) {
    const [, redraw] = useState(null);
    const ready = playlistIndex.initialized && cleanupCounts.isReady();
    const counts = ready ? cleanupCounts.read() : {};
    useEffect(() => {
        if (ready || !playlistIndex.initialized) return;
        let alive = true;
        cleanupCounts.prepare().then(() => alive && redraw({}));
        return () => {
            alive = false;
        };
    });
    const short = new Intl.NumberFormat(activeLocaleTag || "en", { notation: "compact" });
    const shown = CLEANUP_KINDS.filter(
        ([kind]) => kind !== "versions" || prefs.findVersions
    );
    const unreadable = playlistIndex.failedPlaylists.size;
    const kinds = h(
        "div",
        {
            key: "kinds",
            className: "tp-kinds",
            role: "group",
            "aria-label": t("tabCleanup"),
            style: { "--kinds": shown.length },
        },
        ...shown.map(([kind, icon, label]) =>
            h(
                "button",
                {
                    key: kind,
                    type: "button",
                    className: `tp-kind${counts[kind] === 0 ? " tp-kind-none" : ""}`,
                    "data-kind": kind,
                    title: counts[kind] ? `${t(label)}: ${counts[kind]}` : t(label),
                    "aria-pressed": kind === active,
                    onClick: () => updateOverlay({ tab: "copies", kind, copiesOf: null }),
                },
                svgNode(icon),
                h("span", null, t(label)),
                counts[kind] > 0 ? h("b", null, short.format(counts[kind])) : null
            )
        )
    );
    if (unreadable === 0) return kinds;
    // Finding nothing does not mean there is nothing.
    return [
        kinds,
        h(
            "div",
            { key: "unreadable", className: "tp-warning", role: "status" },
            t("unreadable", { count: unreadable })
        ),
    ];
}
