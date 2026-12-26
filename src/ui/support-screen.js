import { SUPPORT_URL } from "../constants.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { overlayState, updateOverlay } from "../overlay/state.js";
import { stats } from "../settings/stats.js";
import { supportNote } from "../settings/support.js";
import { openPage } from "../spotify/open.js";
import { svgNode } from "./parts.js";
import { h, React, useEffect, useRef } from "./react.js";
import {
    HeatMap,
    lastWeekRecap,
    lastWeeks,
    RankStrip,
    StatsHero,
    topPlaces,
} from "./stats-view.js";

export function SupportScreen({ onDragStart }) {
    // The weekly visit looks back at last week, everything else at all of it.
    const data = React.useMemo(
        () => (overlayState.support === "weekly" && lastWeekRecap()) || stats.load(),
        []
    );
    const locale = activeLocaleTag || "en";
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
    const span = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
    const rootRef = useRef(null);
    useEffect(() => {
        rootRef.current.focus({ preventScroll: true });
    }, []);
    const top = topPlaces(data, 3);

    function later() {
        // Only a screen that came uninvited counts as turned down.
        if (overlayState.support === "moment") supportNote.close();
        updateOverlay({ support: null });
    }

    function give() {
        supportNote.save({ ...supportNote.load(), over: true });
        openPage(SUPPORT_URL);
        updateOverlay({ support: null });
    }

    return h(
        "div",
        {
            ref: rootRef,
            className: "tp-guide tp-give",
            role: "dialog",
            "aria-label": t("supportProject"),
            tabIndex: -1,
            onKeyDown: (e) => {
                if (e.key !== "Escape") return;
                e.stopPropagation();
                later();
            },
        },
        h(
            "div",
            { className: "tp-give-bar", onMouseDown: onDragStart },
            h("span", { className: "tps-mark" }, svgNode(ICONS.logoLarge)),
            data.week
                ? h(
                      "span",
                      { className: "tp-give-span" },
                      span.formatRange(data.week[0].time, data.week[6].time)
                  )
                : null,
            h(
                "button",
                { type: "button", className: "tp-btn tp-btn-ghost", onClick: later },
                t("supportLater")
            )
        ),
        h(
            "div",
            { className: "tp-give-body" },
            h(StatsHero, { data, delay: 250, time: 1500 }),
            h(
                "div",
                { className: `tp-give-heat${data.week ? " tp-give-week" : ""}` },
                h(HeatMap, { days: data.week || lastWeeks(data) }),
                data.week
                    ? h(
                          "div",
                          { className: "tp-give-names", "aria-hidden": true },
                          ...data.week.map(({ time }) =>
                              h("span", { key: time }, weekday.format(time))
                          )
                      )
                    : null
            ),
            h(
                "div",
                { className: "tp-give-top" },
                ...top.map(([key, place], order) =>
                    h(RankStrip, { key, id: key, place, most: top[0][1].count, order })
                )
            )
        ),
        h(
            "div",
            { className: "tp-give-ask" },
            h("div", { className: "tp-give-title" }, t("supportTitle")),
            h("div", { className: "tp-give-text" }, t("supportPitch"))
        ),
        h(
            "div",
            { className: "tp-give-dock" },
            h(
                "div",
                { className: "tp-give-slot" },
                h(
                    "button",
                    { type: "button", className: "tp-give-go", onClick: give },
                    svgNode(ICONS.support),
                    h(
                        "span",
                        { className: "tp-give-word" },
                        h("span", null, t("supportShort"))
                    )
                )
            )
        )
    );
}
