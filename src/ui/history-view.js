import { notifyRestored, restoreEntry } from "../changes/restore.js";
import { LIKED_KEY } from "../constants.js";
import { clearHistory, deleteHistoryEntry, importHistory, loadHistory } from "../history.js";
import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { updateOverlay } from "../overlay/state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { formatDate, getIdFromUri } from "../spotify/tracks.js";
import { CLEANUP_KINDS } from "./cleanup/pills.js";
import { formatYears } from "./format.js";
import { Header } from "./header.js";
import { adderName } from "./menus.js";
import { EmptyState, Footer, svgNode } from "./parts.js";
import { OpenHint, openProps } from "./place-row.js";
import { findByKey, goalOf, useToss } from "./purge/toss.js";
import { h, useEffect, useRef, useState } from "./react.js";
import { songsOf } from "./songs.js";

// How a cleanup chose its tracks: [icon, name of the kind, [icon, filter]...].
// Older entries do not say.
function describeCleanup({ cleanup }) {
    if (!cleanup) return null;
    const { kind, years, year, by, kept: keeper } = cleanup;
    const [, icon, label] = CLEANUP_KINDS.find(([id]) => id === kind);
    const filters = [];
    if (Number.isInteger(year)) filters.push([ICONS.clock, t("periodIn", { year })]);
    else if (years) {
        filters.push([ICONS.clock, t("periodOlder", { years: formatYears(years) })]);
    }
    if (by) {
        filters.push([ICONS.people, adderName(by)]);
    }
    if (keeper) filters.push([ICONS.shield, `${t("copyStays")}: ${keeper}`]);
    return { icon, label: t(label), filters };
}

function HistoryCard({ entry, busy, onRestore, onDelete }) {
    const cleanup = describeCleanup(entry);
    const name = [cleanup?.label, entry.track?.name || t("unknownTrack")]
        .filter(Boolean)
        .join(" • ");
    const [expanded, setExpanded] = useState(false);
    const playlists = entry.removedFromPlaylists || [];
    const added = [
        ...(entry.addedToLiked?.length > 0 ? [{ uri: LIKED_KEY, name: t("likedSongs") }] : []),
        ...(entry.addedTo || []).filter(({ uris }) => uris.length > 0),
    ];
    // Only fold when it saves more than one tag.
    const shown = expanded || playlists.length <= 5 ? playlists : playlists.slice(0, 4);

    return h(
        "div",
        {
            className: `tp-history-card${entry.restored ? " tp-history-restored" : ""}`,
            "data-entry": entry.id,
        },
        h(
            "div",
            { className: "tp-history-top" },
            h(
                "span",
                entry.track?.uri
                    ? { className: "tp-open", ...openProps(entry.track.uri) }
                    : null,
                entry.track?.imageUrl
                    ? h("img", {
                          className: "tp-cover tp-cover-sm",
                          src: entry.track.imageUrl,
                          alt: "",
                      })
                    : h(
                          "div",
                          { className: "tp-cover tp-cover-sm tp-cover-icon" },
                          svgNode(
                              cleanup?.icon || (entry.track?.uri ? ICONS.track : ICONS.trash)
                          )
                      ),
                entry.track?.uri ? h(OpenHint) : null
            ),
            h(
                "div",
                { className: "tp-title-wrap" },
                h(
                    "div",
                    { className: "tp-title-line" },
                    h("div", { className: "tp-title tp-title-sm", title: name }, name),
                    songsOf({ uris: entry.track?.uris })
                ),
                h(
                    "div",
                    { className: "tp-subtitle" },
                    [formatDate(entry.timestamp), entry.track?.artists]
                        .filter(Boolean)
                        .join(" • ")
                )
            ),
            entry.restored
                ? h("span", { className: "tp-pill tp-pill-restored" }, t("restoredBadge"))
                : h(
                      "button",
                      {
                          type: "button",
                          className: "tp-btn tp-btn-primary tp-btn-xs",
                          disabled: busy,
                          title: t("undoTooltip"),
                          onClick: onRestore,
                      },
                      svgNode(busy ? ICONS.spinner : ICONS.undo),
                      h("span", { className: "tp-undo-word" }, t("undo"))
                  ),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-icon-btn tp-icon-btn-sm",
                    title: t("deleteRecord"),
                    "aria-label": t("deleteRecord"),
                    disabled: busy,
                    onClick: onDelete,
                },
                svgNode(ICONS.close)
            )
        ),
        h(
            "div",
            { className: "tp-history-tags" },
            ...(cleanup?.filters || []).map(([icon, text]) =>
                h(
                    "span",
                    { key: text, className: "tp-pill tp-pill-filter" },
                    svgNode(icon),
                    text
                )
            ),
            entry.removedFromLiked
                ? h("span", { className: "tp-pill" }, svgNode(ICONS.heart), t("likedBadge"))
                : null,
            ...shown.map((pl) =>
                h(
                    "button",
                    {
                        key: pl.uri,
                        type: "button",
                        className: "tp-pill",
                        ...openProps(pl.uri, entry.restored ? entry.track?.uri : undefined),
                    },
                    pl.count > 1 ? `${pl.name} ×${pl.count}` : pl.name
                )
            ),
            ...added.map((pl) =>
                h(
                    "span",
                    { key: `+${pl.uri}`, className: "tp-pill tp-pill-added" },
                    svgNode(ICONS.plus),
                    t("addedTag", { name: pl.name })
                )
            ),
            entry.movedTo
                ? h(
                      "span",
                      { className: "tp-pill" },
                      svgNode(ICONS.move),
                      t("movedTag", { name: entry.movedTo.name })
                  )
                : null,
            shown.length < playlists.length
                ? h(
                      "button",
                      {
                          type: "button",
                          className: "tp-pill",
                          "aria-expanded": false,
                          onClick: () => setExpanded(true),
                      },
                      `+${playlists.length - shown.length}`
                  )
                : null
        )
    );
}

export function HistoryView({ undo, onDragStart }) {
    const [entries, setEntries] = useState(() => loadHistory());
    const [query, setQuery] = useState("");
    const [restoringId, setRestoringId] = useState(null);
    const [confirmClear, setConfirmClear] = useState(false);
    const fileRef = useRef(null);
    const mainRef = useRef(null);
    const toss = useToss();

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

    const q = query.trim().toLowerCase();
    const filtered = q
        ? entries.filter((e) =>
              [
                  e.track?.name,
                  e.track?.artists,
                  describeCleanup(e)?.label,
                  ...(e.removedFromPlaylists || []).map((p) => p.name),
                  e.movedTo?.name,
                  ...(e.addedTo || []).map((p) => p.name),
              ].some((text) => (text || "").toLowerCase().includes(q))
          )
        : entries;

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

    const totalPlaylistRemovals = entries.reduce(
        (acc, item) => acc + (item.removedFromPlaylists?.length || 0),
        0
    );

    return h(
        "div",
        { className: "tp-main", ref: mainRef },
        h(Header, {
            title: t("tabHistory"),
            subtitle: t("historySummary", {
                tracks: entries.length,
                playlists: totalPlaylistRemovals,
            }),
            onDragStart,
        }),
        entries.length > 0
            ? h(
                  "div",
                  { className: "tp-search-wrap" },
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
                  )
              )
            : null,
        h(
            "div",
            { className: "tp-scroll" },
            filtered.length === 0
                ? h(
                      EmptyState,
                      entries.length === 0
                          ? { icon: ICONS.emptyHistory, text: t("historyEmpty") }
                          : { icon: ICONS.emptySearch, text: t("historyNoMatch") }
                  )
                : filtered.map((entry) =>
                      h(HistoryCard, {
                          key: entry.id,
                          entry,
                          busy: restoringId === entry.id,
                          onRestore: () => handleRestore(entry),
                          onDelete: () => setEntries(deleteHistoryEntry(entry.id)),
                      })
                  )
        ),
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
