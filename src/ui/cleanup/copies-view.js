import { notifyRestored, restoreEntry } from "../../changes/restore.js";
import {
    crowdPref,
    findDuplicates,
    isHeld,
    purgeDuplicates,
} from "../../cleanup/duplicates.js";
import { t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { overlayState, updateOverlay } from "../../overlay/state.js";
import { playlistIndex } from "../../playlist-index/index.js";
import { problems } from "../../reports/problems.js";
import { setProtected, updatePrefs, userPrefs } from "../../settings/prefs.js";
import { countOfEntry } from "../../settings/stats.js";
import { supportNote } from "../../settings/support.js";
import { isShared, learnShared } from "../../shared.js";
import { CleanupPills } from "./pills.js";
import { Header } from "../header.js";
import {
    CloseButton,
    EmptyState,
    focusRow,
    Footer,
    MasterTick,
    SupportCue,
    svgNode,
} from "../parts.js";
import { SharedNote } from "../people.js";
import { openProps } from "../place-row.js";
import { useSongCover } from "../song-cover.js";
import { RemoveButton } from "../purge/purge-view.js";
import { SlideControl } from "../purge/slide-control.js";
import { Artwork } from "../purge/strip.js";
import { isStill, Toss } from "../purge/toss.js";
import { h, React, useEffect, useRef, useState, whenReact } from "../react.js";
import { CountUp } from "../stats-view.js";

// One track that is in a playlist more than once: which copy stays, which go.
let CopyRow;
whenReact(() => {
    CopyRow = React.memo(function CopyRow({
        track,
        checked,
        locked,
        readOnly,
        gone,
        onToggle,
    }) {
        const cover = useSongCover(track.uri, { place: track.playlist, at: track });
        const spots = (indexes) =>
            h("bdi", { dir: "ltr" }, indexes.map((index) => `#${index + 1}`).join(", "));
        return h(
            "div",
            {
                "data-strip": track.key,
                className: `tps-strip${checked ? "" : " tps-kept"}${gone ? " tp-copies-gone" : ""}`,
                role: readOnly ? undefined : "checkbox",
                tabIndex: locked ? -1 : 0,
                "aria-checked": readOnly ? undefined : checked,
                "aria-disabled": locked,
                onMouseEnter: locked ? undefined : focusRow,
                onClick: () => !locked && onToggle([track.key]),
                onKeyDown: (e) => {
                    if (e.key !== " " && e.key !== "Enter") return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (!locked) onToggle([track.key]);
                },
            },
            h(Artwork, {
                className: "tps-art",
                imageUrl: track.imageUrl,
                icon: ICONS.track,
                hint: cover.hint,
                open: cover.props,
            }),
            h(
                "span",
                { className: "tps-line" },
                h(
                    "span",
                    { title: `${track.name} • ${track.artists || ""}` },
                    track.name,
                    track.artists
                        ? h("span", { className: "tp-copy-artist" }, track.artists)
                        : null
                ),
                readOnly
                    ? null
                    : h(
                          "span",
                          { className: `tps-tick${checked ? " tps-tick-on" : ""}` },
                          checked ? svgNode(ICONS.check) : null
                      )
            ),
            h(
                "span",
                { className: "tp-fates" },
                h(
                    "span",
                    { className: "tp-fate" },
                    svgNode(ICONS.check),
                    t("copyStays"),
                    spots([track.indexes[0]])
                ),
                h(
                    "span",
                    { className: `tp-fate${checked ? " tp-fate-goes" : ""}` },
                    svgNode(checked ? ICONS.trash : ICONS.check),
                    checked ? t("copyGoes") : t("copyStays"),
                    spots(track.indexes.slice(1))
                )
            )
        );
    });
});

// A playlist in the overview. Its tick covers everything in it.
function CopiesPlaylist({ group, picked, total, away, locked, onOpen, onPick }) {
    const label = `${group.name}, ${t("copiesCount", { count: total })}`;
    return h(
        "div",
        {
            "data-strip": group.uri,
            className: `tps-strip${picked > 0 ? "" : " tps-kept"}${group.held ? " tp-held" : ""}${away > 0 && away >= picked ? " tp-copies-gone" : ""}`,
            role: "button",
            tabIndex: 0,
            "aria-label": label,
            onMouseEnter: locked ? undefined : focusRow,
            onClick: onOpen,
            onKeyDown: (e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key !== " " && e.key !== "Enter") return;
                e.preventDefault();
                e.stopPropagation();
                if (e.key === "Enter") onOpen();
                else if (!locked && !group.locked && !group.held) onPick();
            },
        },
        h(Artwork, {
            className: "tps-art",
            imageUrl: group.imageUrl,
            icon: ICONS.playlist,
            open: openProps(group.uri),
        }),
        h(
            "span",
            { className: "tps-line" },
            h("span", { title: group.name }, group.name),
            h(
                "span",
                { className: "tps-spot", dir: "ltr" },
                away > 0
                    ? String(picked - away)
                    : picked === total || group.locked || group.held
                      ? String(total)
                      : `${picked} / ${total}`
            ),
            group.locked
                ? h(
                      "span",
                      { className: "tp-copies-locked", title: t("copiesLockedHint") },
                      svgNode(ICONS.lockClosed)
                  )
                : group.held
                  ? h(
                        "span",
                        { className: "tp-copies-locked", title: t("cleanGone") },
                        svgNode(ICONS.people)
                    )
                  : h(
                        "button",
                        {
                            type: "button",
                            className: "tp-copies-tick",
                            role: "checkbox",
                            "aria-checked":
                                picked === total ? true : picked > 0 ? "mixed" : false,
                            "aria-label": label,
                            disabled: locked,
                            onClick: (e) => {
                                e.stopPropagation();
                                onPick();
                            },
                        },
                        h(
                            "span",
                            { className: `tps-tick${picked > 0 ? " tps-tick-on" : ""}` },
                            picked > 0
                                ? svgNode(picked === total ? ICONS.check : ICONS.minus)
                                : null
                        )
                    )
        ),
        h(
            "span",
            { className: "tp-copies-more" },
            h(
                "span",
                null,
                group.tracks
                    .slice(0, 6)
                    .map((tr) => tr.name)
                    .join(", ")
            ),
            svgNode(ICONS.chevron)
        )
    );
}

// A tick draws itself while the blocks it cleared scatter.
function CopiesCleared({ outcome, rest, onUndo, onRest }) {
    const { removed, failures, entry } = outcome;
    const lists = entry?.removedFromPlaylists.length || 0;
    return h(
        "div",
        { className: "tp-cleared", role: "status" },
        h(
            "div",
            { className: "tp-cleared-mark", "aria-hidden": true },
            ...Array.from({ length: 12 }, (_, i) =>
                h("i", { key: i, style: { "--turn": `${i * 30}deg`, "--far": i % 2 } })
            ),
            h(
                "span",
                null,
                h(
                    "svg",
                    { viewBox: "0 0 16 16", fill: "none" },
                    h("path", { d: "M3 8.5l3.4 3.4L13 4.8", pathLength: 1 })
                )
            )
        ),
        h(
            "b",
            { className: "tp-cleared-count" },
            h(CountUp, { value: removed, delay: 250 })
        ),
        h("div", { className: "tp-cleared-text" }, t("clearedText")),
        h("div", { className: "tp-cleared-note" }, t("clearedFrom", { count: lists })),
        failures.length > 0
            ? h(
                  "div",
                  { className: "tp-cleared-note" },
                  t("copiesFailed", { list: failures.join(", ") })
              )
            : null,
        h(
            "div",
            { className: "tp-cleared-end" },
            rest > 0
                ? h(
                      "button",
                      {
                          type: "button",
                          className: "tp-btn tp-btn-ghost tp-cleared-rest",
                          onClick: onRest,
                      },
                      t("clearedRest", { count: rest })
                  )
                : null,
            entry
                ? h(
                      "button",
                      {
                          type: "button",
                          className: "tp-btn tp-btn-primary",
                          onClick: onUndo,
                      },
                      svgNode(ICONS.undo),
                      t("undo")
                  )
                : null
        )
    );
}

// Stands over the playlists that others use too, and allows cleaning them up.
export function CrowdSwitch({ crowd, disabled }) {
    const pref = crowdPref(crowd);
    const on = userPrefs[pref];
    return h(
        "button",
        {
            type: "button",
            className: "tp-crowd",
            role: "switch",
            "aria-checked": on,
            disabled,
            onClick: () => updatePrefs({ [pref]: !on }),
        },
        h("span", null, h("b", null, t(pref)), h("small", null, t("cleanGone"))),
        h("span", { className: `tp-switch${on ? " tp-switch-on" : ""}` })
    );
}

export function CopiesView({ prefs, slice, only, guards, refreshing, onDragStart }) {
    // Shown right away from the index. null while there is none yet.
    const [groups, setGroups] = useState(() =>
        playlistIndex.initialized ? findDuplicates() : null
    );
    const [off, setOff] = useState(() => new Set()); // unticked rows
    const [busy, setBusy] = useState(null); // "removing" | "restoring"
    const [outcome, setOutcome] = useState(null);
    const [progress, setProgress] = useState(null); // of an undo
    // The bin: { id, kind, pieces, groups, end, finish }. Every copy is one piece.
    const [toss, setToss] = useState(null);
    const [gone, setGone] = useState(() => new Set()); // pieces in the bin
    const tossRef = useRef(null);
    const landedRef = useRef(null); // what Spotify has confirmed, by playlist
    const mainRef = useRef(null);
    const mountedRef = useRef(true);

    function startToss(kind, list) {
        landedRef.current = new Map();
        if (isStill()) return;
        const pieces = new Map();
        for (const pl of list) {
            pl.tracks
                .flatMap((track) => track.indexes.slice(1).map((index) => [index, track]))
                .sort((a, b) => a[0] - b[0])
                .forEach(([index, track], nth) =>
                    pieces.set(`${track.key}|${index}`, { uri: pl.uri, track, nth })
                );
        }
        const next = { id: Date.now(), kind, pieces, groups: list };
        next.end = new Promise((resolve) => (next.finish = resolve));
        tossRef.current = next;
        setGone(new Set(kind === "out" ? pieces.keys() : []));
        setToss(next);
    }

    function endToss() {
        tossRef.current = null;
        setToss(null);
        setGone(new Set());
    }

    // true: go, false: skip, null: not known yet
    function isReady(key) {
        const { uri, nth } = tossRef.current.pieces.get(key);
        const landed = landedRef.current;
        if (landed.get(uri) > nth) return true;
        return landed.has("end") || landed.get(uri) === false ? false : null;
    }

    function findFrame(key) {
        const { uri, track } = tossRef.current.pieces.get(key);
        return Array.from(mainRef.current.querySelectorAll("[data-strip]"))
            .find(({ dataset }) => dataset.strip === uri || dataset.strip === track.key)
            ?.querySelector(".tps-art");
    }

    function onPiece(key, isGone) {
        setGone((prev) => {
            const next = new Set(prev);
            if (isGone) next.add(key);
            else next.delete(key);
            return next;
        });
    }

    async function load() {
        try {
            await playlistIndex.sync();
        } catch (err) {
            problems.add("Using the saved index", err);
        }
        if (mountedRef.current) setGroups(findDuplicates());
        // Only their own pages say if a playlist has guests.
        await learnShared(findDuplicates());
        if (mountedRef.current) setGroups(findDuplicates());
    }

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            tossRef.current?.finish();
        };
    }, []);
    useEffect(() => {
        if (!refreshing) load();
    }, [refreshing]);

    // Locking, unlocking or allowing moves a playlist to the other list.
    useEffect(
        () => setGroups((prev) => prev && findDuplicates()),
        [guards, prefs.cleanShared, prefs.cleanJoined]
    );

    const onToggle = React.useCallback((keys) => {
        setOff((prev) => {
            const next = new Set(prev);
            const on = keys.some((key) => prev.has(key));
            for (const key of keys) {
                if (on) next.delete(key);
                else next.add(key);
            }
            return next;
        });
    }, []);

    const count = (list) =>
        list.reduce((sum, pl) => sum + pl.tracks.reduce((n, tr) => n + tr.extra, 0), 0);
    const tickedKeys = (pl) => pl.tracks.map((tr) => tr.key).filter((key) => !off.has(key));
    // With some rows unticked, one click ticks the rest.
    const togglePlaylist = (pl) => {
        const keys = pl.tracks.map((tr) => tr.key);
        const missing = keys.filter((key) => off.has(key));
        onToggle(missing.length > 0 ? missing : keys);
    };
    const shown = ((toss?.kind === "out" && toss.groups) || groups || []).filter(
        (pl) => !only || pl.uri === only
    );
    const open = shown.filter((pl) => !pl.locked && !pl.held);
    const crowds = ["shared", "joined"]
        .map((crowd) => [crowd, shown.filter((pl) => !pl.locked && pl.crowd === crowd)])
        .filter(([, list]) => list.length > 0);
    const closed = shown.filter((pl) => pl.locked);
    const chosen = open
        .map((pl) => ({ ...pl, tracks: pl.tracks.filter((tr) => !off.has(tr.key)) }))
        .filter((pl) => pl.tracks.length > 0);
    const selected = count(chosen);

    const describe = (result) =>
        result.failures.length > 0
            ? t("copiesFailed", { list: result.failures.join(", ") })
            : t("copiesRemoved", { count: result.removed });

    async function remove() {
        if (busy || selected === 0) return;
        setBusy("removing");
        setOutcome(null);
        // The answer about guests may have come late: then show it first.
        await learnShared(chosen);
        if (chosen.some((pl) => isHeld(pl.uri))) {
            if (!mountedRef.current) return;
            setGroups(findDuplicates());
            setBusy(null);
            return;
        }
        startToss("in", chosen);
        const result = await purgeDuplicates(chosen, (uri, ok) =>
            landedRef.current.set(uri, ok && Infinity)
        );
        landedRef.current.set("end", true);
        await tossRef.current?.end;
        if (!mountedRef.current || !overlayState.open)
            Spicetify.showNotification(describe(result), result.failures.length > 0);
        if (!mountedRef.current) return;
        const cue =
            overlayState.open &&
            result.failures.length === 0 &&
            supportNote.isGoodMoment(countOfEntry(result.entry));
        setOutcome({ ...result, groups: chosen, cue, fresh: result.removed > 0, only });
        setGroups(findDuplicates());
        endToss();
        setBusy(null);
    }

    async function undo() {
        if (busy) return;
        setBusy("restoring");
        startToss("out", outcome.groups);
        const failures = await restoreEntry(outcome.entry, ({ done, total, playlists }) => {
            for (const { uri, runs } of playlists) {
                const back = (runs || []).reduce((n, run) => n + (run.done || 0), 0);
                landedRef.current.set(uri, back);
            }
            if (mountedRef.current) setProgress({ done, total });
        });
        landedRef.current.set("end", true);
        if (failures) notifyRestored(outcome.entry, failures);
        await tossRef.current?.end;
        if (!mountedRef.current) return;
        if (failures?.length === 0) setOutcome(null);
        await load();
        if (!mountedRef.current) return;
        endToss();
        setProgress(null);
        setBusy(null);
    }

    const empty = groups && shown.length === 0;
    // Seen where it was done: going back leads to the list.
    const cleared = Boolean(outcome?.fresh) && !busy && outcome.only === only;
    const one = only ? shown[0] || playlistIndex.playlists.get(only) : null;
    const away = (test) =>
        toss
            ? [...toss.pieces].filter(([key, piece]) => test(piece) && gone.has(key)).length
            : 0;
    const card = (pl) =>
        h(CopiesPlaylist, {
            key: pl.uri,
            group: pl,
            picked: count(chosen.filter(({ uri }) => uri === pl.uri)),
            total: count([pl]),
            away: away(({ uri }) => uri === pl.uri),
            locked: Boolean(busy) || pl.held,
            onOpen: () => updateOverlay({ copiesOf: pl.uri }),
            onPick: () => togglePlaylist(pl),
        });
    const options = () =>
        h(
            "div",
            { className: "tp-options" },
            outcome
                ? h(
                      "div",
                      { className: "tp-copies-done", role: "status" },
                      h(
                          "b",
                          null,
                          progress ? t("copiesRestoring", progress) : describe(outcome)
                      ),
                      outcome.entry
                          ? h(
                                "button",
                                {
                                    type: "button",
                                    className: "tp-btn tp-btn-primary tp-btn-xs",
                                    disabled: Boolean(busy),
                                    onClick: undo,
                                },
                                svgNode(busy ? ICONS.spinner : ICONS.undo),
                                t("undo")
                            )
                          : null
                  )
                : chosen.some((pl) => isShared(pl.uri))
                  ? h(SharedNote, {
                        playlists: chosen.filter((pl) => isShared(pl.uri)),
                    })
                  : null
        );

    return h(
        "div",
        { className: `tp-main tp-copies${one ? " tp-copies-one" : ""}`, ref: mainRef },
        one
            ? h(
                  "div",
                  { className: "tp-header", onMouseDown: onDragStart },
                  h(
                      "button",
                      {
                          type: "button",
                          className: "tp-back",
                          title: t("back"),
                          "aria-label": t("back"),
                          onClick: () => updateOverlay({ copiesOf: null }),
                      },
                      svgNode(ICONS.chevron)
                  ),
                  h(
                      "div",
                      { className: "tp-title-wrap" },
                      h("div", { className: "tp-title", title: one.name }, one.name),
                      h(
                          "div",
                          { className: "tp-subtitle" },
                          t("copiesCount", { count: count(shown) })
                      )
                  ),
                  empty || !groups || cleared || (one.held && !one.locked)
                      ? null
                      : h(
                            "button",
                            {
                                type: "button",
                                className: "tp-btn tp-btn-ghost tp-btn-xs",
                                disabled: Boolean(busy),
                                onClick: () =>
                                    one.locked
                                        ? setProtected(one.uri, null)
                                        : togglePlaylist(one),
                            },
                            one.locked
                                ? [svgNode(ICONS.lockOpen), t("unprotect")]
                                : tickedKeys(one).length === one.tracks.length
                                  ? t("deselectAll")
                                  : t("selectAll")
                        ),
                  h(CloseButton)
              )
            : h(Header, {
                  title: t("tabCleanup"),
                  info: `${t("copiesHint")} ${t("copiesPick")}`,
                  subtitle: t("copiesSummary", {
                      count: count(open),
                      playlists: open.length,
                  }),
                  onDragStart,
              }),
        h(CleanupPills, { active: "copies" }),
        h(
            "div",
            { className: "tp-tidy-bar" },
            h(
                "span",
                { className: "tp-bar-hint" },
                progress
                    ? t("restoreSafe")
                    : open.length === 0 && crowds.length === 0 && closed.length > 0 && !one
                      ? t("copiesEmptyOpen")
                      : t("copiesHint")
            ),
            one || cleared
                ? null
                : h(MasterTick, {
                      total: count(open),
                      picked: selected,
                      disabled: Boolean(busy),
                      onPick: () => {
                          const keys = open.flatMap((pl) => pl.tracks.map((tr) => tr.key));
                          setOff(new Set(selected === count(open) ? keys : []));
                      },
                  })
        ),
        h(
            "div",
            { className: "tp-scroll", key: `${only || "all"}${cleared}` },
            cleared
                ? h(CopiesCleared, {
                      outcome,
                      rest: count(shown),
                      onUndo: undo,
                      onRest: () => setOutcome({ ...outcome, fresh: false, cue: false }),
                  })
                : !groups
                  ? h(EmptyState, { icon: ICONS.spinner, text: t("scanning") })
                  : empty
                    ? h(EmptyState, {
                          icon: ICONS.copies,
                          text: one ? t("copiesEmptyOne") : t("copiesEmpty"),
                      })
                    : one
                      ? [
                            ...crowds.map(([crowd]) =>
                                h(CrowdSwitch, { key: crowd, crowd, disabled: Boolean(busy) })
                            ),
                            ...one.tracks.map((track) =>
                                h(CopyRow, {
                                    key: track.key,
                                    track,
                                    checked: open.length > 0 && !off.has(track.key),
                                    locked: Boolean(busy) || open.length === 0,
                                    readOnly: open.length === 0,
                                    gone:
                                        Boolean(toss) &&
                                        away((piece) => piece.track.key === track.key) >=
                                            track.extra &&
                                        !off.has(track.key),
                                    onToggle,
                                })
                            ),
                        ]
                      : [
                            ...open.filter((pl) => !pl.crowd).map(card),
                            closed.length > 0
                                ? h(
                                      "div",
                                      { key: "locked", className: "tp-copies-closed" },
                                      svgNode(ICONS.lockClosed),
                                      t("protectedSection")
                                  )
                                : null,
                            ...closed.map(card),
                            ...crowds.flatMap(([crowd, list]) => [
                                h(CrowdSwitch, { key: crowd, crowd, disabled: Boolean(busy) }),
                                ...list.map(card),
                            ]),
                        ]
        ),
        outcome?.cue && !busy ? h(SupportCue, { delay: 3000 }) : null,
        toss
            ? h(Toss, {
                  key: toss.id,
                  kind: toss.kind,
                  keys: [...toss.pieces.keys()],
                  findFrame,
                  isReady,
                  coverOf: (key) => toss.pieces.get(key).track.imageUrl,
                  onPiece,
                  onEnd: toss.finish,
              })
            : null,
        slice && !cleared ? options() : null,
        cleared
            ? null
            : slice
              ? h(
                    "div",
                    { className: "tps-dock" },
                    h(SlideControl, {
                        label: busy === "removing" ? t("removing") : t("slideCopies"),
                        count: busy ? 0 : selected,
                        icon: ICONS.slide,
                        armedIcon: ICONS.trash,
                        busy: busy === "removing",
                        disabled: selected === 0 || busy === "restoring",
                        onDone: remove,
                    })
                )
              : h(
                    Footer,
                    null,
                    options(),
                    h(RemoveButton, {
                        label: t("removeCount", { count: selected }),
                        question: t("copiesAsk", { count: selected }),
                        busy: busy === "removing",
                        disabled: selected === 0 || Boolean(busy),
                        onRemove: remove,
                    })
                )
    );
}
