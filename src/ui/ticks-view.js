import { newTarget } from "../changes/record.js";
import { notifyRestored, restoreEntry } from "../changes/restore.js";
import { placesOf, saveTicks } from "../changes/ticks.js";
import { LIKED_KEY } from "../constants.js";
import { activeLocaleTag, t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { rowBeside, shortcutOf } from "../keyboard.js";
import { allLists, recentPlaylists } from "../lists/recent.js";
import { moveList, sortLists } from "../lists/sort.js";
import { startScanAndOpenPurge } from "../overlay/open.js";
import { overlayState, updateOverlay } from "../overlay/state.js";
import { playlistIndex } from "../playlist-index/index.js";
import { isProtected, updatePrefs } from "../settings/prefs.js";
import { isShared, learnShared } from "../shared.js";
import { urisOf } from "../spotify/playlists.js";
import { listSortMenu, sortedBy, useLastPlayed } from "./list-sort.js";
import { Keys } from "./news-and-guide.js";
import { CloseButton, EmptyState, Footer, Info, svgNode } from "./parts.js";
import { SharedMark, SharedNote } from "./people.js";
import { LockQuestion } from "./place-row.js";
import { NewPlaylistRow, pressNew, showActive } from "./playlist-picker.js";
import { findByKey, goalOf, useToss } from "./purge/toss.js";
import { h, React, useEffect, useRef, useState } from "./react.js";
import { songsOf } from "./songs.js";
import { useReorder } from "./use-reorder.js";

const TICKS_SHOWN = 80; // rows at first, so a filter stays fast with many playlists

// Every playlist with a tick box: ticked means the tracks are in it. Nothing
// happens before Save.
export function TicksView({ ticks, prefs, refreshing, onDragStart }) {
    const [track, setTrack] = useState(ticks.track);
    const [places, setPlaces] = useState(() => placesOf(ticks.track));
    const [changes, setChanges] = useState({}); // key: true (add) or false (remove)
    const [query, setQuery] = useState("");
    // The row that the keys tick. -1: the new playlist, null: none
    const [active, setActive] = useState(null);
    const [moving, setMoving] = useState(false); // with the arrows, so Space ticks
    const [limit, setLimit] = useState(TICKS_SHOWN);
    const [asking, setAsking] = useState(null);
    const [steps, setSteps] = useState({});
    const [phase, setPhase] = useState("select"); // select | saving | saved | undoing | undone
    const [outcome, setOutcome] = useState(null);
    const [rows, setRows] = useState(() => readPlaces(placesOf(ticks.track)));
    const toss = useToss();
    const mainRef = useRef(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const mountedRef = useRef(true);
    const madeRef = useRef(new Map()); // the playlists that come with Save
    const busy = phase === "saving" || phase === "undoing";
    const latest = useRef(null);
    latest.current = { track, busy, idle: !query && Object.keys(changes).length === 0 };

    // The rows keep their places while you work, so nothing jumps under the pointer.
    function readPlaces(now) {
        const locale = activeLocaleTag || "en";
        const recent = recentPlaylists()
            .filter((uri) => !now.has(uri))
            .slice(0, 5);
        const list = [...playlistIndex.playlists.values()].map((pl) => ({
            key: pl.uri,
            name: pl.name,
            imageUrl: pl.imageUrl,
            group: now.has(pl.uri) ? 0 : recent.includes(pl.uri) ? 1 : 2,
            recent: recent.indexOf(pl.uri),
        }));
        list.push({
            key: LIKED_KEY,
            name: t("likedSongs"),
            group: now.has(LIKED_KEY) ? 0 : 2,
        });
        for (const row of list) row.search = row.name.toLocaleLowerCase(locale);
        return list;
    }

    const grid = prefs.ticksView === "grid";
    const played = useLastPlayed(prefs.listSort === "played");
    // Closed, the ones used last lie between the others, at their own places.
    const groupOf = ({ group }) => (group === 1 && !prefs.ticksRecent ? 2 : group);
    const order = React.useMemo(
        () =>
            sortLists(rows, ({ key }) => key).sort(
                (a, b) =>
                    groupOf(a) - groupOf(b) ||
                    (groupOf(a) === 1 ? a.recent - b.recent : 0)
            ),
        [rows, prefs.listSort, prefs.listReverse, prefs.listOrder, prefs.ticksRecent, played]
    );

    function readAgain() {
        if (!mountedRef.current || latest.current.busy) return;
        const now = placesOf(latest.current.track);
        setPlaces(now);
        if (latest.current.idle) setRows(readPlaces(now));
    }

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    // Opened from the saved index: look for changes behind it. After a save the view
    // knows more than an index that was still being read. Rescan always counts.
    const savedRef = useRef(false);
    const rescanRef = useRef(false);
    useEffect(() => {
        if (refreshing) {
            rescanRef.current = true;
            return;
        }
        if (rescanRef.current) {
            readAgain();
            return;
        }
        const before = playlistIndex.revision;
        playlistIndex
            .sync()
            .then(() => learnShared(playlistIndex.lookup(...urisOf(ticks.track))))
            .then(() => {
                if (playlistIndex.revision !== before && !savedRef.current) readAgain();
            })
            .catch(() => {});
    }, [refreshing]);

    useEffect(() => showActive(listRef.current), [active, order]);

    const needle = query.trim().toLocaleLowerCase(activeLocaleTag || "en");
    const reorder = useReorder({
        listRef,
        enabled: !busy && !needle,
        onDrop: (keys, key) => moveList(allLists().map(({ uri }) => uri), keys, key),
    });
    const arranged = reorder.arrange(order, ({ key }) => key, (row) => String(groupOf(row)));
    const found = needle ? order.filter((row) => row.search.includes(needle)) : arranged;
    const shown = found.slice(0, limit);
    const keys = Object.keys(changes);
    const adds = keys.filter((key) => changes[key]).length;
    const removes = keys.length - adds;
    const signed = (plus, minus) =>
        [plus && `+${plus}`, minus && `−${minus}`].filter(Boolean).join(" ");
    const summary = signed(adds, removes);

    const stateOf = (key) =>
        key in changes ? (changes[key] ? "all" : "none") : places.get(key) || "none";

    function setChange(key, value) {
        setChanges((prev) => {
            const next = { ...prev };
            if (value === undefined) delete next[key];
            else next[key] = value;
            return next;
        });
        if (phase !== "select") {
            setPhase("select");
            setOutcome(null);
            setSteps({});
        }
    }

    // Ticked, unticked, and with several tracks also back to "some of them".
    function toggle(key) {
        if (busy) return;
        setAsking(null);
        const was = places.get(key) || "none";
        const now = stateOf(key);
        if (now === "all") {
            if (was === "none") setChange(key, undefined);
            else if (isProtected(key)) setAsking(key);
            else setChange(key, false);
        } else if (now === "some") setChange(key, true);
        else setChange(key, was === "none" ? true : undefined);
    }

    function answer(yes) {
        if (yes && asking) setChange(asking, false);
        setAsking(null);
        inputRef.current?.focus();
    }

    function addNew(name) {
        const target = newTarget(name);
        madeRef.current.set(target.uri, target);
        const search = name.toLocaleLowerCase(activeLocaleTag || "en");
        setRows((prev) => [{ key: target.uri, name, group: -1, search }, ...prev]);
        setChange(target.uri, true);
        setQuery("");
        setActive(null);
        setMoving(false);
        listRef.current.scrollTop = 0;
        inputRef.current.focus();
    }

    function onSearchKey(e) {
        if (e.nativeEvent.isComposing) return;
        const { key } = e;
        const row = shown[active];
        const up = key === "ArrowUp" || key === "ArrowLeft";
        const sideways = key === "ArrowLeft" || key === "ArrowRight";
        if (["ctrl+z", "meta+z"].includes(shortcutOf(e.nativeEvent))) {
            if (query || !outcome?.entry || phase === "undone") return;
            e.preventDefault();
            undo();
        } else if (e.altKey && (key === "ArrowUp" || key === "ArrowDown")) {
            e.preventDefault();
            if (row) reorder.nudge(row.key, String(groupOf(row)), up ? -1 : 1);
        } else if (/^Arrow/.test(key)) {
            // In the search the cursor moves sideways, in the grid the row does.
            if (sideways && !(grid && moving)) return;
            e.preventDefault();
            step(key, up);
        } else if (key === " " && moving && active !== null && !busy) {
            e.preventDefault();
            if (row) toggle(row.key);
            else pressNew(listRef.current);
        } else if (key === "Enter" && !e.repeat && !busy) {
            e.preventDefault();
            if (active === -1) pressNew(listRef.current);
            else if (row && (needle || keys.length === 0)) {
                toggle(row.key);
                // On to the next name, or Enter once more to save.
                if (needle && !(stateOf(row.key) === "all" && isProtected(row.key))) {
                    setQuery("");
                    setActive(null);
                    setMoving(false);
                }
            } else if (needle && shown.length === 0) addNew(query.trim());
            else save();
        }
    }

    // From nowhere down to the first playlist, and up to the new one.
    function step(key, up) {
        setMoving(true);
        const last = shown.length - 1;
        if (active === null || active < 0) {
            setActive(up || last < 0 ? -1 : 0);
            return;
        }
        const els = [...listRef.current.querySelectorAll(".tp-tick")];
        const next = els.indexOf(rowBeside(els, els[active], key));
        if (next >= 0) setActive(next);
        else if (up) setActive(-1);
        else if (found.length > shown.length) setLimit(limit + 200);
    }

    // What flies on Save: the song into each playlist, or out of one into the bin.
    function flightOf(made) {
        const goes = Object.keys(changes);
        const adding = goes.filter((key) => changes[key]);
        const off = goes.filter((key) => !changes[key]);
        const room = off.length > 0 ? 3 : 4;
        const single = adding.length > room ? room - 1 : adding.length;
        const goals = adding.slice(0, single).map((key) => goalOf(key, made.get(key)));
        if (adding.length > single) goals.push({ more: adding.length - single });
        if (off.length > 0) goals.push(null);
        const did = new Set();
        return {
            keys: [...adding, ...off],
            did, // what really happened, for the way back
            goals,
            goalOf: (key) =>
                off.includes(key) ? goals.length - 1 : Math.min(adding.indexOf(key), single),
            coverOf: () => track.imageUrl,
            onPiece: (key) => did.add(key),
            // Into a playlist from the song above, out of one from its row.
            findFrame: (key) => {
                const main = mainRef.current;
                const list = listRef.current.getBoundingClientRect();
                const row = off.includes(key) && findByKey(main, "tick", key);
                const box = row && row.getBoundingClientRect();
                const seen = box && box.top >= list.top && box.bottom <= list.bottom;
                return (
                    (seen && row.querySelector(".tp-row-art")) ||
                    main.querySelector(".tp-header .tp-cover") ||
                    "air"
                );
            },
        };
    }

    const applied = (from, done) => {
        const next = new Map(from);
        for (const [key, on] of Object.entries(done)) {
            if (on) next.set(key, "all");
            else next.delete(key);
        }
        return next;
    };

    function report(result) {
        if (result.failures.length === 0) {
            return t("ticksSaved", { changes: signed(result.added, result.removed) });
        }
        const list = result.failures.join(", ");
        return result.addFailed
            ? t("moveFailed", { name: list })
            : t("ticksFailed", { list });
    }

    async function save() {
        if (busy || keys.length === 0) return;
        setAsking(null);
        savedRef.current = true;
        setPhase("saving");
        const done = {};
        const made = madeRef.current;
        const flight = flightOf(made);
        toss.start("in", flight.keys, flight);
        const result = await saveTicks(
            track,
            changes,
            (key, step) => {
                if (step === "done") done[key] = changes[key];
                if (step !== "working") toss.land(key, step === "done");
                if (mountedRef.current) setSteps((prev) => ({ ...prev, [key]: step }));
            },
            made
        );
        await toss.settle();
        if (!mountedRef.current || !overlayState.open)
            Spicetify.showNotification(report(result), result.failures.length > 0);
        if (!mountedRef.current) return;
        toss.clear();
        const left = Object.fromEntries(
            Object.entries(changes).filter(([key]) => !(key in done))
        );
        // From here on a new playlist is one like the others.
        for (const [key, target] of made) {
            if (!(key in done)) continue;
            const { uri } = target;
            done[uri] = done[key];
            delete done[key];
            made.delete(key);
            setRows((prev) =>
                prev.map((row) => (row.key === key ? { ...row, key: uri } : row))
            );
        }
        setOutcome({ ...result, places, likedUris: track.likedUris, flight, done });
        setPlaces(applied(places, done));
        if (LIKED_KEY in done) {
            setTrack({ ...track, likedUris: done[LIKED_KEY] ? urisOf(track) : [] });
        }
        setChanges(left); // what failed stays as you set it
        setSteps({});
        setPhase("saved");
        inputRef.current?.focus();
    }

    async function undo() {
        if (busy || !outcome?.entry) return;
        setPhase("undoing");
        const { flight } = outcome;
        const back = flight.keys.filter((key) => flight.did.has(key)).reverse();
        toss.start("out", back, flight);
        const failures = await restoreEntry(outcome.entry);
        for (const key of back) toss.land(key, failures?.length === 0);
        await toss.settle();
        toss.clear();
        if (failures === null) return;
        if (!mountedRef.current || !overlayState.open || failures.length > 0) {
            notifyRestored(outcome.entry, failures);
        }
        if (!mountedRef.current) return;
        if (failures.length > 0) {
            setPhase("saved");
            return;
        }
        setPlaces(outcome.places);
        setTrack({ ...track, likedUris: outcome.likedUris });
        setChanges({});
        setPhase("undone");
    }

    const goesFor = keys
        .filter((key) => !changes[key] && isShared(key))
        .map((key) => playlistIndex.playlists.get(key));
    const message =
        phase === "undone" ? t("ticksUndone") : outcome && !busy ? report(outcome) : null;
    const headings = {
        [-1]: t("newPlaylist"),
        0: t("ticksHere"),
        1: t("ticksRecent"),
        2: t("ticksRest"),
    };
    const heading = (group) =>
        group === 1
            ? h(
                  "button",
                  {
                      key: "recent",
                      type: "button",
                      className: "tp-tick-heading tp-tick-fold",
                      "aria-expanded": prefs.ticksRecent,
                      onMouseDown: (e) => e.preventDefault(), // The search keeps the focus.
                      onClick: () => {
                          setActive(null);
                          updatePrefs({ ticksRecent: !prefs.ticksRecent });
                      },
                  },
                  svgNode(ICONS.chevron),
                  headings[1]
              )
            : h(
                  "div",
                  { key: group, className: "tp-tick-heading", role: "presentation" },
                  headings[group]
              );
    const hasRecent = rows.some(({ group }) => group === 1);
    const unreadable = playlistIndex.failedPlaylists.size;

    return h(
        "div",
        { className: "tp-main tp-copies-one tp-ticks", ref: mainRef },
        h(
            "div",
            { className: "tp-header", onMouseDown: onDragStart },
            ticks.back
                ? h(
                      "button",
                      {
                          type: "button",
                          className: "tp-back",
                          title: t("back"),
                          "aria-label": t("back"),
                          disabled: busy,
                          onClick: () =>
                              ticks.back === true
                                  ? startScanAndOpenPurge(urisOf(track), {
                                        openIfEmpty: true,
                                    })
                                  : updateOverlay(ticks.back),
                      },
                      svgNode(ICONS.chevron)
                  )
                : null,
            track.imageUrl
                ? h("img", {
                      className: "tp-cover",
                      src: track.imageUrl,
                      alt: "",
                      draggable: false,
                  })
                : null,
            h(
                "div",
                { className: "tp-title-wrap" },
                h(
                    "div",
                    { className: "tp-title-line" },
                    h(
                        "div",
                        { className: "tp-title", title: track.name },
                        track.first || track.name
                    ),
                    songsOf(track),
                    h(Info, { text: `${t("ticksHint")} ${t("listDragHint")}` })
                ),
                h(
                    "div",
                    { className: "tp-subtitle", title: track.artists },
                    track.artists
                )
            ),
            h(CloseButton)
        ),
        h(
            "div",
            { className: "tp-lists-tools" },
            h(
                "div",
                { className: "tp-search-box" },
                svgNode(ICONS.search),
                h("input", {
                    ref: inputRef,
                    className: "tp-search-input",
                    type: "text",
                    autoFocus: true,
                    role: "combobox",
                    "aria-expanded": true,
                    "aria-controls": "tp-ticks-list",
                    "aria-activedescendant":
                        active === -1
                            ? "tp-tick-new"
                            : shown[active]
                              ? `tp-tick-${active}`
                              : undefined,
                    placeholder: t("playlistsSearch"),
                    "aria-label": t("playlistsSearch"),
                    value: query,
                    onChange: (e) => {
                        setQuery(e.target.value);
                        setActive(e.target.value.trim() ? 0 : null);
                        setMoving(false);
                        setLimit(TICKS_SHOWN);
                        listRef.current.scrollTop = 0;
                    },
                    onKeyDown: onSearchKey,
                })
            ),
            listSortMenu(busy),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-tool tp-ticks-view",
                    title: grid ? t("viewList") : t("viewGrid"),
                    "aria-label": grid ? t("viewList") : t("viewGrid"),
                    onMouseDown: (e) => e.preventDefault(),
                    onClick: () => updatePrefs({ ticksView: grid ? "list" : "grid" }),
                },
                svgNode(grid ? ICONS.list : ICONS.grid)
            )
        ),
        unreadable > 0
            ? h(
                  "div",
                  { className: "tp-warning", role: "status" },
                  t("unreadable", { count: unreadable })
              )
            : null,
        h(
            "div",
            {
                className: `tp-scroll tp-sortable${grid ? " tp-ticks-grid" : ""}`,
                ref: listRef,
                id: "tp-ticks-list",
                role: "listbox",
                "aria-multiselectable": true,
                "aria-label": t("tabPlaylists"),
            },
            busy ? null : h(NewPlaylistRow, {
                      name: query.trim(),
                      active: active === -1,
                      onCreate: addNew,
                      onCancel: () => inputRef.current.focus(),
                  }),
            shown.length === 0
                ? h(EmptyState, { icon: ICONS.emptySearch, text: t("historyNoMatch") })
                : null,
            shown.map((row, i) => {
                const state = stateOf(row.key);
                const change = changes[row.key];
                const step = steps[row.key];
                const group = groupOf(row);
                const isFirst = !needle && (i === 0 || group !== groupOf(shown[i - 1]));
                const canDrag = group === 0 || group === 2;
                return h(
                    React.Fragment,
                    { key: row.key },
                    // Closed, only its title is left.
                    isFirst && group === 2 && hasRecent && !prefs.ticksRecent
                        ? heading(1)
                        : null,
                    isFirst ? heading(group) : null,
                    h(
                        "div",
                        {
                            id: `tp-tick-${i}`,
                            className: `tp-row tp-tick${i === active ? " tp-tick-active" : ""}${reorder.dragged === row.key ? " tp-dragged" : ""}`,
                            "data-tick": row.key,
                            ...(canDrag ? { "data-drag": row.key, "data-group": group } : null),
                            role: "option",
                            "aria-selected": state === "all",
                            "aria-label": `${row.name}${state === "some" ? ` (${t("ticksSome")})` : ""}`,
                            "aria-disabled": busy,
                            "data-change":
                                change === undefined ? undefined : change ? "add" : "remove",
                            // The search keeps the focus.
                            onMouseDown: (e) => {
                                if (!e.target.closest(".tp-ask")) e.preventDefault();
                                if (canDrag) reorder.start(e, row.key, String(group));
                            },
                            onClick: () => {
                                inputRef.current.focus();
                                setMoving(true);
                                setActive(i);
                                toggle(row.key);
                            },
                        },
                        row.key === LIKED_KEY
                            ? h(
                                  "span",
                                  { className: "tp-row-art tp-row-art-liked" },
                                  svgNode(ICONS.heart)
                              )
                            : row.imageUrl
                              ? h("img", {
                                    className: "tp-row-art",
                                    src: row.imageUrl,
                                    alt: "",
                                    loading: "lazy",
                                    draggable: false,
                                })
                              : h(
                                    "span",
                                    { className: "tp-row-art" },
                                    svgNode(ICONS.playlist)
                                ),
                        asking === row.key
                            ? h(LockQuestion, { onAnswer: answer })
                            : h(
                                  "span",
                                  { className: "tp-row-label", title: row.name },
                                  row.name,
                                  sortedBy(row.key)
                              ),
                        change === undefined || asking === row.key || step
                            ? null
                            : h(
                                  "span",
                                  { className: "tp-tick-will" },
                                  svgNode(change ? ICONS.plus : ICONS.minus),
                                  change ? t("ticksWillAdd") : t("ticksWillRemove")
                              ),
                        isProtected(row.key)
                            ? h(
                                  "span",
                                  { className: "tps-shared" },
                                  svgNode(ICONS.lockClosed)
                              )
                            : null,
                        isShared(row.key) ? h(SharedMark) : null,
                        step === "working"
                            ? h(
                                  "span",
                                  { className: "tp-check tp-check-busy" },
                                  svgNode(ICONS.spinner)
                              )
                            : h(
                                  "span",
                                  {
                                      className: `tp-check${state === "none" ? "" : " tp-check-in"}`,
                                  },
                                  state === "none"
                                      ? null
                                      : svgNode(
                                            state === "all" ? ICONS.check : ICONS.minus
                                        )
                              )
                    )
                );
            }),
            found.length > shown.length
                ? h(
                      "button",
                      {
                          type: "button",
                          className: "tp-text-btn tp-more",
                          onClick: () => setLimit(limit + 200),
                      },
                      t("showMore")
                  )
                : null
        ),
        toss.tray,
        h(
            Footer,
            null,
            message
                ? h("span", { className: "tp-ticks-note", role: "status" }, message)
                : goesFor.length > 0
                  ? h(SharedNote, { playlists: goesFor })
                  : active === null && keys.length === 0
                    ? h("span", { className: "tp-ticks-note tp-ticks-how" }, t("ticksHow"))
                    : h(
                          "span",
                          { className: "tp-ticks-note tp-ticks-how tp-ticks-keys" },
                          moving
                              ? h("span", null, h(Keys, { keys: [t("keySpace")] }), t("ticksKey"))
                              : null,
                          h(
                              "span",
                              null,
                              h(Keys, { keys: ["Enter"] }),
                              needle || keys.length === 0 ? t("ticksKey") : t("ticksSave")
                          )
                      ),
            h(
                "div",
                { className: "tp-footer-end" },
                outcome?.entry && phase !== "undone"
                    ? h(
                          "button",
                          {
                              type: "button",
                              className: "tp-btn tp-btn-ghost tp-ticks-undo",
                              "data-key": "undo",
                              title: t("undo"),
                              "aria-label": t("undo"),
                              disabled: busy,
                              onClick: undo,
                          },
                          svgNode(phase === "undoing" ? ICONS.spinner : ICONS.undo),
                          h("span", null, t("undo"))
                      )
                    : null,
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-primary tp-ticks-save",
                        "data-key": "save",
                        disabled: busy || keys.length === 0,
                        onClick: save,
                    },
                    phase === "saving" ? svgNode(ICONS.spinner) : null,
                    phase === "saving"
                        ? t("ticksSaving")
                        : summary
                          ? `${t("ticksSave")}: ${summary}`
                          : t("ticksSave")
                )
            )
        )
    );
}
