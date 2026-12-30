import { isByOther } from "../../cleanup/digests.js";
import { LIKED_KEY } from "../../constants.js";
import { t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { finishOverlay } from "../../overlay/state.js";
import { isProtected } from "../../settings/prefs.js";
import { isShared } from "../../shared.js";
import { EmptyTrack, Info, Note, SupportCue, svgNode } from "../parts.js";
import { usePeople } from "../people.js";
import { openProps } from "../place-row.js";
import { useSongCover } from "../song-cover.js";
import { PlaylistPicker } from "../playlist-picker.js";
import { addersOf, pickerFor, PurgeOptions, usePurge } from "./purge-view.js";
import { SlideControl } from "./slide-control.js";
import { Artwork, COVER_KEY, formatSpots, Strip } from "./strip.js";
import { findByKey, usePurgeToss } from "./toss.js";
import { h, React, useRef, useState } from "../react.js";
import { songsOf } from "../songs.js";

export function SliceView({ purgeData, onDragStart }) {
    const { track, scanResult } = purgeData;
    const purge = usePurge(purgeData);
    const cover = useSongCover(track.uri);
    const { phase, steps, outcome, totalFound, totalSelected } = purge;
    const listRef = useRef(null);
    const mainRef = useRef(null);
    const [picking, setPicking] = useState(false);
    const names = usePeople(addersOf(scanResult.playlists));

    const places = React.useMemo(() => {
        const list = scanResult.playlists.map((pl) => {
            const indexes = pl.occurrences.map((occ) => occ.index).filter(Number.isInteger);
            const known = indexes.length > 0;
            return {
                key: pl.uri,
                name: pl.name,
                imageUrl: pl.imageUrl,
                total: pl.totalLength || 1,
                indexes: known ? indexes : [0],
                spot: known ? `${formatSpots(indexes)} / ${pl.totalLength}` : null,
                adder: pl.occurrences.find(isByOther),
                shared: isShared(pl.uri),
            };
        });
        return scanResult.liked
            ? [{ key: LIKED_KEY, name: t("likedSongs"), liked: true }, ...list]
            : list;
    }, [scanResult, names]);

    const toggleRef = useRef(null);
    toggleRef.current = purge.toggle;
    const onToggle = React.useCallback((key) => toggleRef.current(key), []);
    const protectRef = useRef(null);
    protectRef.current = purge.toggleProtected;
    const onProtect = React.useCallback((key) => protectRef.current(key), []);
    const answerRef = useRef(null);
    answerRef.current = purge.answer;
    const onAnswer = React.useCallback((yes) => answerRef.current(yes), []);

    const findFrame = (key) =>
        key === COVER_KEY
            ? mainRef.current.querySelector(".tps-cover")
            : findByKey(listRef.current, "strip", key)?.querySelector(".tps-art");
    const { toss, view, away, undoing, isChecked, isAway, remove, undo, tray } =
        usePurgeToss(purge, places, track, findFrame);
    const removed = view === "removed" || undoing;
    const coverAway =
        toss || undoing
            ? away.has(COVER_KEY)
            : phase === "removing" || Boolean(removed && outcome?.entry);

    // The fade follows the handle and flows back when it is let go early.
    // Undo runs it backwards.
    function onMove(value, settle) {
        const list = listRef.current;
        if (!list || (view !== "select" && view !== "removed")) return;
        const width = list.firstElementChild.clientWidth;
        const share = view === "removed" ? 1 - value : value;
        list.classList.toggle("tps-settle", Boolean(settle));
        list.style.setProperty("--tps-cut", `${share * (width + 120) - 60}px`);
    }

    function stripState(key) {
        if (isAway(key)) return "gone";
        if (view !== "removing" || !isChecked(key) || steps[key] === "failed") return "";
        return steps[key] === "working" ? "working" : "faded";
    }

    const listMode = {
        select: " tps-wipe",
        removed: " tps-unwipe",
        restoring: " tps-returning",
    };
    if (picking) {
        return h(
            PlaylistPicker,
            pickerFor(purge, scanResult, onDragStart, () => setPicking(false))
        );
    }

    const left = totalFound - places.filter((p) => isAway(p.key)).length;
    const message = purge.message();

    return h(
        "div",
        {
            className: "tp-main",
            ref: mainRef,
        },
        h(
            "div",
            { className: "tps-head", onMouseDown: onDragStart },
            h(
                Artwork,
                {
                    className: "tps-cover",
                    imageUrl: track.imageUrl,
                    icon: ICONS.track,
                    away: coverAway,
                    hint: cover.hint,
                    open: cover.props,
                },
                coverAway && !undoing
                    ? h("span", { className: "tps-cover-icon" }, svgNode(purge.target ? ICONS.move : ICONS.trash))
                    : null
            ),
            h(
                "div",
                { className: "tps-names" },
                h(
                    "div",
                    {
                        className: `tps-title${track.name.length > 24 ? " tps-title-long" : ""}`,
                    },
                    h(
                        "span",
                        { className: "tp-link", ...openProps(track.uri) },
                        track.first || track.name
                    ),
                    songsOf(track)
                ),
                h("div", { className: "tps-artist", title: track.artists }, track.artists)
            ),
            h("div", { className: "tps-count" }, h("span", { key: left }, String(left)))
        ),
        h(
            "div",
            { className: "tps-body" },
            scanResult.unreadable > 0 && !outcome
                ? h(
                      Note,
                      { icon: ICONS.warning },
                      t("unreadable", { count: scanResult.unreadable })
                  )
                : null,
            totalFound === 0
                ? h(EmptyTrack, { track })
                : h(
                      "div",
                      {
                          className: `tps-list${listMode[view] || ""}`,
                          ref: listRef,
                      },
                      places.map((place, i) =>
                          h(Strip, {
                              key: place.key,
                              id: place.key,
                              place,
                              order: i,
                              checked: isChecked(place.key),
                              state: stripState(place.key),
                              locked: view !== "select",
                              guarded: isProtected(place.key),
                              asking: purge.asking === place.key,
                              onAnswer,
                              trackUri: track.uri,
                              onToggle,
                              onProtect,
                          })
                      )
                  )
        ),
        purge.cue && !toss ? h(SupportCue) : null,
        message && !toss
            ? h(
                  Note,
                  {
                      icon:
                          phase === "restored"
                              ? ICONS.back
                              : outcome.failures.length > 0
                                ? ICONS.warning
                                : ICONS.done,
                  },
                  h("b", null, message),
                  outcome.failures.length > 0 && removed
                      ? h("div", null, outcome.failures.join(", "))
                      : null,
                  outcome.entry && removed ? h(Info, { text: t("restoreNote") }) : null
              )
            : null,
        tray,
        view === "select"
            ? h(PurgeOptions, { purge, track, onMove: () => setPicking(true) })
            : null,
        h(
            "div",
            { className: "tps-dock" },
            totalFound === 0 || view === "restored" || (!toss && outcome && !outcome.entry)
                ? h(
                      "div",
                      { className: "tps-slide" },
                      h(
                          "button",
                          {
                              type: "button",
                              className: `tp-btn tp-btn-primary tps-close${view === "restored" ? " tps-close-grow" : ""}${totalFound === 0 ? " tps-close-quiet" : ""}`,
                              onClick: finishOverlay,
                          },
                          h("span", null, svgNode(ICONS.close), t("close"))
                      )
                  )
                : h(SlideControl, {
                      key: removed ? "undo" : "remove",
                      label: removed
                          ? t("undo")
                          : view === "removing"
                            ? t("removing")
                            : purge.target
                              ? t("slideMove")
                              : t("slideRemove"),
                      count: view === "select" ? totalSelected : 0,
                      icon: removed ? ICONS.undoLarge : ICONS.slide,
                      armedIcon: removed
                          ? ICONS.check
                          : purge.target
                            ? ICONS.move
                            : ICONS.trash,
                      busy: view === "removing" || undoing,
                      disabled: !removed && totalSelected === 0,
                      reversed: removed,
                      clickRuns: removed,
                      onMove,
                      onDone: removed ? undo : remove,
                  })
        )
    );
}
