import { DAY_MS, LIKED_KEY } from "../constants.js";
import { loadHistory } from "../history.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { updateOverlay } from "../overlay/state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { isIgnored } from "../settings/prefs.js";
import { dayKey, stats, weekStart } from "../settings/stats.js";
import { urisOf } from "../spotify/playlists.js";
import { Header } from "./header.js";
import { EmptyState, Footer, svgNode } from "./parts.js";
import { openProps } from "./place-row.js";
import { Artwork } from "./purge/strip.js";
import { isStill } from "./purge/toss.js";
import { h, React, useEffect, useState } from "./react.js";

// Counts up from zero.
export function CountUp({ value, delay = 0, time = 900 }) {
    const [shown, setShown] = useState(() => (isStill() ? value : 0));
    useEffect(() => {
        if (isStill()) return;
        let frame;
        const start = performance.now() + delay;
        const step = (now) => {
            const at = Math.max(0, Math.min(1, (now - start) / time));
            setShown(Math.round(value * (1 - (1 - at) ** 2)));
            if (at < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [value]);
    return new Intl.NumberFormat(activeLocaleTag || "en").format(shown);
}

// The total in large, with what it is made of beside it.
export function StatsHero({ data, delay, time }) {
    const parts = [
        [data.songs, t("statSongsRemoved")],
        [data.copies, t("statCopies")],
        [Object.keys(data.playlists).filter((uri) => !isIgnored(uri)).length, t("statLists")],
    ];
    const number = (value) => new Intl.NumberFormat(activeLocaleTag || "en").format(value);
    return h(
        "div",
        { className: "tp-hero" },
        h(
            "div",
            { className: `tp-hero-total${data.total > 9999 ? " tp-hero-long" : ""}` },
            h("b", null, h(CountUp, { value: data.total, delay, time })),
            data.label || t("statsTotal")
        ),
        h(
            "div",
            { className: "tp-hero-parts" },
            ...parts.map(([value, label], i) =>
                h(
                    "span",
                    { key: label, style: { "--n": i } },
                    label,
                    h("b", null, number(value))
                )
            )
        )
    );
}

export const topPlaces = (data, count) =>
    Object.entries(data.playlists)
        .filter(([uri]) => !isIgnored(uri))
        .sort(([, a], [, b]) => b.count - a.count)
        .slice(0, count);

// A playlist as a strip, like everywhere else. The lit part compares it to the first.
export function RankStrip({ id, place, most, order }) {
    const pl = playlistIndex.playlists.get(id);
    const isLiked = id === LIKED_KEY;
    const lit = Math.max(1, Math.round((20 * place.count) / most));
    return h(
        "div",
        {
            className: "tps-strip tp-rank",
            "aria-disabled": true,
            style: { "--row": order },
        },
        h(Artwork, {
            className: `tps-art${isLiked ? " tp-top-liked" : ""}`,
            imageUrl: pl?.imageUrl,
            icon: isLiked ? ICONS.heart : ICONS.playlist,
            open: openProps(id),
        }),
        h(
            "span",
            { className: "tps-line" },
            h("span", null, isLiked ? t("likedSongs") : pl?.name || place.name),
            h("span", { className: "tps-spot" }, place.count)
        ),
        h(
            "span",
            { className: "tps-blocks", "aria-hidden": true },
            ...Array.from({ length: 20 }, (_, i) =>
                h("span", {
                    key: i,
                    className: `tps-block${i < lit ? " tps-lit" : ""}`,
                    style: { "--n": order * 4 + i },
                })
            )
        )
    );
}

// What was cleared on some days, as far as the history still knows. Same shape
// as the statistics. isDay: (key) => boolean
function clearedOn(isDay) {
    const sum = { total: 0, songs: 0, copies: 0, playlists: {} };
    const add = (key, name, count) => {
        sum.total += count;
        sum.playlists[key] = { name, count: (sum.playlists[key]?.count || 0) + count };
    };
    for (const entry of loadHistory()) {
        if (entry.restored || !isDay(dayKey(entry.timestamp))) continue;
        const before = sum.total;
        if (entry.removedFromLiked && !entry.likedRestored) {
            add(LIKED_KEY, "", entry.likedCounted || 1);
        }
        for (const pl of entry.removedFromPlaylists) {
            if (!pl.restored && !pl.pending)
                add(pl.uri, pl.name, pl.counted || pl.count || 1);
        }
        if (sum.total === before) continue;
        if (entry.track?.uri || entry.track?.uris) sum.songs += urisOf(entry.track).length;
        else sum.copies += sum.total - before;
    }
    return sum;
}

// count days from the first on, with how much was cleared on each
function daysFrom(first, count, data) {
    return Array.from({ length: count }, (_, i) => {
        const date = new Date(first);
        date.setDate(date.getDate() + i);
        const time = date.getTime();
        return { time, count: data.days[dayKey(time)] || 0 };
    });
}

export const lastWeeks = (data) =>
    daysFrom(new Date().setHours(12, 0, 0, 0) - 34 * DAY_MS, 35, data);

// One block per day, seven in a row. With onPick the days are buttons.
export function HeatMap({ days, picked, onPick }) {
    const date = new Intl.DateTimeFormat(activeLocaleTag || "en", { dateStyle: "medium" });
    const most = Math.max(1, ...days.map((day) => day.count));
    return h(
        "div",
        { className: "tp-days" },
        ...days.map(({ time, count }, i) => {
            const label = `${date.format(time)}: ${count}`;
            return h(onPick ? "button" : "span", {
                key: time,
                title: label,
                ...(onPick && {
                    type: "button",
                    "aria-label": label,
                    "aria-pressed": picked === time,
                    // Tab stops only where there is something to read.
                    tabIndex: count > 0 ? 0 : -1,
                    onClick: () => onPick(picked === time ? null : time),
                }),
                className: count > 0 ? "tp-day-on" : "",
                style: {
                    "--n": i,
                    "--much": `${Math.round(35 + (65 * count) / most)}%`,
                },
            });
        })
    );
}

export function StatsView({ onDragStart }) {
    const data = React.useMemo(() => stats.load(), []);
    const [picked, setPicked] = useState(null); // the time of a day
    const locale = activeLocaleTag || "en";
    const date = (time, options) => new Intl.DateTimeFormat(locale, options).format(time);
    const day = picked && dayKey(picked);
    const dayCount = data.days[day] || 0;
    const top = React.useMemo(
        () =>
            day
                ? topPlaces(
                      clearedOn((key) => key === day),
                      Infinity
                  )
                : topPlaces(data, 10),
        [day]
    );
    const known = top.reduce((sum, [, place]) => sum + place.count, 0);

    return h(
        "div",
        { className: "tp-main tp-stats" },
        h(Header, {
            title: t("tabStats"),
            subtitle:
                data.total > 0
                    ? t("statsSince", { date: date(data.since, { dateStyle: "long" }) })
                    : null,
            info: t("statsInfo"),
            onDragStart,
        }),
        h(
            "div",
            { className: "tp-scroll" },
            data.total === 0
                ? h(EmptyState, { icon: ICONS.stats, text: t("statsEmpty") })
                : h(
                      React.Fragment,
                      null,
                      h(StatsHero, { data }),
                      h("div", { className: "tp-section-label" }, t("statsDays")),
                      h(HeatMap, { days: lastWeeks(data), picked, onPick: setPicked }),
                      h(
                          "div",
                          { className: "tp-section-label tp-top-label", role: "status" },
                          h(
                              "span",
                              null,
                              day ? date(picked, { dateStyle: "long" }) : t("statsTop")
                          ),
                          day ? h("b", null, dayCount) : null,
                          day
                              ? h(
                                    "button",
                                    {
                                        type: "button",
                                        className: "tp-icon-btn",
                                        title: t("back"),
                                        "aria-label": t("back"),
                                        onClick: () => setPicked(null),
                                    },
                                    svgNode(ICONS.close)
                                )
                              : null
                      ),
                      h(
                          "div",
                          { key: day || "all", className: "tp-top-list" },
                          day && dayCount === 0
                              ? h("div", { className: "tp-top-note" }, t("dayEmpty"))
                              : null,
                          ...top.map(([key, place], order) =>
                              h(RankStrip, {
                                  key,
                                  id: key,
                                  place,
                                  most: top[0][1].count,
                                  order,
                              })
                          ),
                          day && dayCount > known
                              ? h(
                                    "div",
                                    { className: "tp-top-note" },
                                    t("dayForgotten", { count: dayCount - known })
                                )
                              : null
                      )
                  )
        ),
        data.total > 0
            ? h(
                  Footer,
                  { slim: true },
                  h(
                      "button",
                      {
                          type: "button",
                          className: "tp-btn tp-btn-ghost tp-btn-xs tp-ask-support",
                          onClick: () => updateOverlay({ support: "asked" }),
                      },
                      svgNode(ICONS.support),
                      t("supportLike")
                  )
              )
            : null
    );
}

// The week before this one, or null when nothing was cleared in it.
export function lastWeekRecap() {
    const days = daysFrom(weekStart(Date.now(), -1), 7, stats.load());
    const keys = new Set(days.map(({ time }) => dayKey(time)));
    const sum = clearedOn((key) => keys.has(key));
    return sum.total > 0 ? { ...sum, label: t("statsLastWeek"), week: days } : null;
}
