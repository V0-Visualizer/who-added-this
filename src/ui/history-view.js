import { notifyRestored, restoreEntry } from "../changes/restore.js";
import { LIKED_KEY } from "../constants.js";
import { clearHistory, deleteHistoryEntry, importHistory, loadHistory } from "../history.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { searchable } from "../lists/search.js";
import { updateOverlay } from "../overlay/state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { learnTracks } from "../playlist-index/track-details.js";
import { getIdFromUri } from "../spotify/tracks.js";
import { CLEANUP_KINDS } from "./cleanup/pills.js";
import { nameOf, Peek, usePeek, useRoom } from "./covers.js";
import { Header } from "./header.js";
import { describeCleanup, HistoryCard, placesIn, songIn, songsIn } from "./history-card.js";
import { LongList } from "./long-list.js";
import { PickMenu } from "./menus.js";
import { EmptyState, Footer, svgNode } from "./parts.js";
import { findByKey, goalOf, useToss } from "./purge/toss.js";
import { h, useEffect, useRef, useState } from "./react.js";

// Which entries a choice of the filter shows
const hasAdded = ({ addedTo, addedToLiked }) =>
    addedToLiked?.length > 0 || Boolean(addedTo?.some(({ uris }) => uris.length > 0));
const SHOWN = {
    all: () => true,
    undoable: (e) => !e.restored,
    restored: (e) => Boolean(e.restored),
    removed: (e) => !e.movedTo && (e.removedFromLiked || e.removedFromPlaylists?.length > 0),
    moved: (e) => Boolean(e.movedTo),
    added: hasAdded,
    ...Object.fromEntries(CLEANUP_KINDS.map(([kind]) => [kind, (e) => e.cleanup?.kind === kind])),
};

// From when on: 0 is always, 1 is today.
const DAYS = [0, 1, 7, 30, 90];
const sinceOf = (days) => (days === 0 ? -Infinity : new Date().setHours(0, 0, 0, 0) - (days - 1) * 864e5);
const daysName = (days) =>
    days === 0 ? t("whenAll") : days === 1 ? t("whenToday") : t("whenDays", { count: days });

// How many entries are drawn at once. More come while scrolling.
const ROWS = 60;
// How many tracks of an entry its card names
const NAMES_SHOWN = 8;

// "Today", "Yesterday", or the date
function dayName(time) {
    const at = (ms) => new Date(ms).setHours(0, 0, 0, 0);
    const ago = Math.round((at(Date.now()) - at(time)) / 864e5);
    const locale = activeLocaleTag || "en";
    const isRecent = ago === 0 || ago === 1;
    const name = isRecent
        ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-ago, "day")
        : new Date(time).toLocaleDateString(locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: at(time) < new Date().setMonth(0, 1) - 864e5 ? "numeric" : undefined,
          });
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

// The first entries, below the names of their days: { name, count, entries }, count is
// for the whole day. Sorted by name they are one list.
function daysOf(entries, sort, limit) {
    if (sort !== "newest" && sort !== "oldest") {
        return [{ name: null, entries: entries.slice(0, limit) }];
    }
    const days = [];
    entries.forEach((entry, i) => {
        const start = new Date(entry.timestamp).setHours(0, 0, 0, 0);
        if (days.at(-1)?.start !== start) {
            days.push({ start, name: dayName(start), count: 0, entries: [] });
        }
        const day = days.at(-1);
        day.count++;
        if (i < limit) day.entries.push(entry);
    });
    return days.filter(({ entries }) => entries.length > 0);
}

// Stays chosen while Spotify is open. The filters do not, so nothing seems lost.
let lastSort = "newest";

// What a search looks through
const textOf = (entry) =>
    [
        entry.track?.name,
        entry.track?.artists,
        ...songsIn(entry).flatMap((uri) => {
            const song = songIn(entry, uri);
            return song ? [song.name, song.artists] : [];
        }),
        ...(describeCleanup(entry)?.words || []),
        ...placesIn(entry).map(nameOf),
    ]
        .filter(Boolean)
        .join("\n");

// A filter that is on. One click and it is off.
const Chosen = ({ text, onClear }) =>
    h(
        "button",
        {
            type: "button",
            className: "tp-pill",
            "aria-label": t("filterOff", { name: text }),
            title: t("filterOff", { name: text }),
            onClick: onClear,
        },
        text,
        svgNode(ICONS.close)
    );

export function HistoryView({ undo, onDragStart }) {
    const [entries, setEntries] = useState(() => loadHistory());
    const [query, setQuery] = useState("");
    const [restoringId, setRestoringId] = useState(null);
    const [confirmClear, setConfirmClear] = useState(false);
    const fileRef = useRef(null);
    const mainRef = useRef(null);
    const toss = useToss();
    const peek = usePeek();
    const [shown, setShown] = useState("all");
    const [days, setDays] = useState(0);
    const [sort, setSort] = useState(lastSort);
    const [limit, setLimit] = useState(ROWS);
    const [, redraw] = useState(null);
    const [room, listRef] = useRoom();
    // The cards that are open. A card out of sight leaves the page and comes back later.
    const opened = useRef(new Set()).current;

    // The search bar asks for it.
    useEffect(() => {
        if (!undo) return;
        updateOverlay({ undo: null });
        const entry = loadHistory().find(({ id }) => id === undo);
        if (entry) handleRestore(entry);
    }, [undo]);

    // Back to the card: out of the bin what was removed, out of a playlist what was added.
    function flightOf(entry) {
        const pieces = [];
        const goals = [];
        const removed = entry.removedFromPlaylists || [];
        if (removed.length > 0 || entry.removedFromLiked) {
            const uris =
                entry.track?.uris ||
                removed.flatMap(({ runs }) => (runs || []).flatMap((run) => run.uris));
            const covers = uris
                .map((uri) => playlistIndex.trackMeta.get(getIdFromUri(uri))?.imageUrl)
                .filter(Boolean);
            const own = entry.track?.imageUrl;
            goals.push(entry.movedTo ? goalOf(entry.movedTo.uri, entry.movedTo) : null);
            const all = own ? [own] : [...new Set(covers)].slice(0, 8);
            for (const cover of all.length > 0 ? all : [null]) pieces.push([0, cover]);
        }
        const added = (entry.addedTo || []).filter(({ uris }) => uris.length > 0);
        if (entry.addedToLiked?.length > 0) added.unshift({ uri: LIKED_KEY });
        for (const pl of added.slice(0, 4 - goals.length)) {
            pieces.push([goals.length, entry.track?.imageUrl]);
            goals.push(goalOf(pl.uri, pl));
        }
        return {
            keys: pieces.map((_, i) => String(i)),
            goals,
            goalOf: (key) => pieces[key][0],
            coverOf: (key) => pieces[key][1],
            findFrame: () =>
                findByKey(mainRef.current, "entry", entry.id)?.querySelector(".tp-cover") ||
                "air",
        };
    }

    const words = searchable(query).split(/\s+/).filter(Boolean);
    const since = sinceOf(days);
    const inTime = entries.filter((e) => e.timestamp >= since);
    const wanted = inTime.filter((e) => SHOWN[shown](e));
    const filtered = words.length
        ? wanted.filter((e) => {
              const text = searchable(textOf(e));
              return words.every((word) => text.includes(word));
          })
        : [...wanted];
    if (sort !== "newest") {
        const { compare } = new Intl.Collator(activeLocaleTag || "en");
        const read = (entry, key) => songIn(entry, songsIn(entry)[0] || "")?.[key] || "";
        const by = (key) => (a, b) => compare(read(a, key), read(b, key));
        filtered.sort(
            {
                oldest: (a, b) => a.timestamp - b.timestamp,
                title: by("name"),
                artist: by("artists"),
            }[sort]
        );
    }

    const drawn = filtered.slice(0, limit);

    // The names for the cards. A search looks through all tracks of an entry.
    const searching = query.trim() !== "";
    useEffect(() => {
        let alive = true;
        const uris = (searching ? entries : drawn).flatMap((entry) =>
            songsIn(entry)
                .slice(0, searching ? undefined : NAMES_SHOWN)
                .filter((uri) => !songIn(entry, uri))
        );
        learnTracks(uris, () => alive && redraw({})).catch(() => {});
        return () => {
            alive = false;
        };
    }, [searching, entries, shown, days, sort, limit]);

    const choice = (id, label, icon) => [id, label, icon, inTime.filter(SHOWN[id]).length];
    const choices = [
        ["all", t("filterAll"), ICONS.history, inTime.length],
        choice("undoable", t("historyOpen"), ICONS.undo),
        choice("restored", t("restoredBadge"), ICONS.done),
        choice("removed", t("historyRemoved"), ICONS.minus),
        choice("moved", t("historyMoved"), ICONS.move),
        choice("added", t("historyAdded"), ICONS.plus),
        // Only the cleanups that are there
        ...CLEANUP_KINDS.filter(([kind]) => entries.some(SHOWN[kind])).map(
            ([kind, icon, label]) => choice(kind, t(label), icon)
        ),
    ];
    const isFiltered = shown !== "all" || days !== 0;

    async function handleRestore(entry) {
        if (restoringId) return;
        setRestoringId(entry.id);
        const flight = flightOf(entry);
        toss.start("out", flight.keys, flight);
        const failures = await restoreEntry(entry);
        for (const key of flight.keys) toss.land(key, failures?.length === 0);
        await toss.settle();
        toss.clear();
        setRestoringId(null);
        setEntries(loadHistory());
        if (failures) notifyRestored(entry, failures);
    }

    function handleExportJson() {
        try {
            const blob = new Blob([JSON.stringify(entries, null, 2)], {
                type: "application/json",
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `who-added-this-history-${new Date()
                .toISOString()
                .slice(0, 10)}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            Spicetify.showNotification(t("exportSuccess"));
        } catch (err) {
            console.error("[WhoAddedThis] JSON export error:", err);
            Spicetify.showNotification(t("exportError"), true);
        }
    }

    async function handleImport(e) {
        const input = e.target;
        const file = input.files[0];
        if (!file) return;
        const added = importHistory(await file.text().catch(() => ""));
        input.value = ""; // the same file can be chosen again
        setEntries(loadHistory());
        Spicetify.showNotification(
            added === null ? t("importError") : t("importDone", { count: added }),
            added === null
        );
    }

    function handleClear() {
        if (!confirmClear) {
            setConfirmClear(true);
            return;
        }
        clearHistory();
        setEntries([]);
        setConfirmClear(false);
        Spicetify.showNotification(t("historyCleared"));
    }

    const totalPlaylistRemovals = filtered.reduce(
        (acc, item) => acc + (item.removedFromPlaylists?.length || 0),
        0
    );

    return h(
        "div",
        { className: "tp-main", ref: mainRef },
        h(Header, {
            title: t("tabHistory"),
            subtitle: t("historySummary", {
                tracks: filtered.length,
                playlists: totalPlaylistRemovals,
            }),
            onDragStart,
        }),
        entries.length > 0
            ? h(
                  "div",
                  { className: "tp-lists-tools" },
                  h(
                      "div",
                      { className: "tp-search-box" },
                      svgNode(ICONS.search),
                      h("input", {
                          className: "tp-search-input",
                          type: "text",
                          placeholder: t("searchPlaceholder"),
                          "aria-label": t("searchPlaceholder"),
                          value: query,
                          onChange: (e) => setQuery(e.target.value),
                      }),
                      query
                          ? h(
                                "button",
                                {
                                    type: "button",
                                    className: "tp-icon-btn tp-icon-btn-sm",
                                    "aria-label": t("clearHistory"),
                                    onClick: () => setQuery(""),
                                },
                                svgNode(ICONS.close)
                            )
                          : null
                  ),
                  h(PickMenu, {
                      className: "tp-lists-filter",
                      icon: ICONS.filter,
                      title: t("filterLabel"),
                      choices,
                      value: shown,
                      bare: true,
                      on: shown !== "all",
                      onChange: setShown,
                  }),
                  h(PickMenu, {
                      className: "tp-when",
                      icon: ICONS.clock,
                      title: t("whenLabel"),
                      choices: DAYS.map((count) => [
                          count,
                          daysName(count),
                          count === 0 ? ICONS.history : ICONS.clock,
                          entries.filter((e) => e.timestamp >= sinceOf(count)).length,
                      ]),
                      value: days,
                      bare: true,
                      on: days !== 0,
                      onChange: setDays,
                  }),
                  h(PickMenu, {
                      className: "tp-sort",
                      icon: ICONS.sort,
                      title: t("sortLabel"),
                      choices: [
                          ["newest", t("sortNewest"), ICONS.clock],
                          ["oldest", t("sortOldest"), ICONS.history],
                          ["title", t("sortTitle"), ICONS.list],
                          ["artist", t("sortArtist"), ICONS.people],
                      ],
                      value: sort,
                      bare: true,
                      on: sort !== "newest",
                      onChange: (next) => setSort((lastSort = next)),
                  })
              )
            : null,
        h(
            "div",
            {
                className: "tp-scroll",
                ref: listRef,
                onScroll: ({ currentTarget: el }) => {
                    peek.show(null);
                    const left = el.scrollHeight - el.scrollTop - el.clientHeight;
                    if (left < 600 && limit < filtered.length) setLimit(limit + ROWS);
                },
            },
            isFiltered
                ? h(
                      "div",
                      { className: "tp-history-chosen" },
                      shown !== "all"
                          ? h(Chosen, {
                                text: choices.find(([id]) => id === shown)?.[1],
                                onClear: () => setShown("all"),
                            })
                          : null,
                      days !== 0
                          ? h(Chosen, { text: daysName(days), onClear: () => setDays(0) })
                          : null
                  )
                : null,
            filtered.length === 0
                ? h(
                      EmptyState,
                      entries.length === 0
                          ? { icon: ICONS.emptyHistory, text: t("historyEmpty") }
                          : { icon: ICONS.emptySearch, text: t("historyNoMatch") }
                  )
                : daysOf(filtered, sort, limit).map(({ name, count, entries: list }) =>
                      h(
                          "section",
                          { key: name || "all", className: "tp-history-day" },
                          name ? h("h3", null, name, h("small", null, count)) : null,
                          h(LongList, {
                              items: list,
                              size: 6,
                              rowHigh: 92,
                              render: (entry) =>
                                  h(HistoryCard, {
                                      key: entry.id,
                                      entry,
                                      busy: restoringId === entry.id,
                                      opened,
                                      room,
                                      peek,
                                      words,
                                      withDate: !name,
                                      onRestore: () => handleRestore(entry),
                                      onDelete: () => setEntries(deleteHistoryEntry(entry.id)),
                                  }),
                          })
                      )
                  )
        ),
        h(Peek, { handle: peek }),
        toss.tray,
        h(
            Footer,
            { slim: true },
            h(
                "div",
                { className: "tp-files" },
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-ghost tp-btn-xs",
                        disabled: entries.length === 0,
                        onClick: handleExportJson,
                    },
                    svgNode(ICONS.download),
                    t("exportJson")
                ),
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-ghost tp-btn-xs",
                        disabled: restoringId !== null,
                        onClick: () => fileRef.current.click(),
                    },
                    svgNode(ICONS.upload),
                    t("importJson")
                )
            ),
            h("input", {
                ref: fileRef,
                type: "file",
                accept: ".json,application/json",
                hidden: true,
                onChange: handleImport,
            }),
            h(
                "button",
                {
                    type: "button",
                    className: `tp-btn tp-btn-xs ${
                        confirmClear ? "tp-btn-danger" : "tp-btn-ghost"
                    }`,
                    disabled: entries.length === 0 || restoringId !== null,
                    onClick: handleClear,
                    onBlur: () => setConfirmClear(false),
                },
                confirmClear ? t("confirmClear") : t("clearHistory")
            )
        )
    );
}
