import { LIKED_KEY } from "../../constants.js";
import { ICONS } from "../../icons.js";
import { playlistIndex } from "../../playlist-index/index.js";
import { svgNode } from "../parts.js";
import { COVER_KEY } from "./strip.js";
import { h, React, useEffect, useRef, useState } from "../react.js";

export const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const findByKey = (root, name, key) =>
    Array.from(root.querySelectorAll(`[data-${name}]`)).find(
        (el) => el.dataset[name] === key
    );

// Where pieces land instead of the bin: a playlist, seen as a sleeve with its cover.
export function goalOf(key, target) {
    const pl = playlistIndex.playlists.get(key) || target;
    return { name: pl?.name, imageUrl: pl?.imageUrl, liked: key === LIKED_KEY };
}

// The back of each goal lies behind the pieces, the front hides what has landed.
const goalBack = (goal, i) =>
    goal
        ? h("span", { key: i, className: "tps-sleeve-back" })
        : h("span", { key: i, className: "tps-lid" }, svgNode(ICONS.lid));
const goalFront = (goal, i) =>
    goal
        ? h(
              "span",
              {
                  key: i,
                  className: `tps-sleeve${goal.liked ? " tps-sleeve-liked" : ""}`,
                  title: goal.name,
              },
              goal.imageUrl
                  ? h("img", { src: goal.imageUrl, alt: "" })
                  : goal.more
                    ? h("b", null, `+${goal.more}`)
                    : svgNode(goal.liked ? ICONS.heart : ICONS.playlist)
          )
        : h("span", { key: i, className: "tps-bin" }, svgNode(ICONS.bin));

const BIN = [null];

// Throws the pieces into a bin, or into the playlists they go to, one after another,
// or brings them back in reverse. Runs beside the real work, but a piece only flies
// once Spotify has confirmed it (isReady). findFrame says where it starts: "air" is
// the middle of the list, for one that is not on screen.
export function Toss({
    kind,
    keys,
    goals = BIN,
    goalOf: goalAt = () => 0,
    findFrame,
    isReady,
    coverOf,
    onPiece,
    onEnd,
}) {
    const trayRef = useRef(null);

    // A layout effect ends together with the page. A plain one ends a moment later, and
    // until then findFrame would look for a row in a page that is gone.
    React.useLayoutEffect(() => {
        const tray = trayRef.current;
        const layer = tray.children[1];
        const [backs, fronts] = [tray.children[0], tray.children[2]].map((el) => [
            ...el.children,
        ]);
        // The list ends in rounded corners above the bin, not in a straight cut.
        const list = tray.closest(".tp-panel").querySelector(".tps-list, .tp-scroll");
        const strip = list?.querySelector(".tps-strip");
        if (strip) {
            const [box, row] = [list, strip].map((el) => el.getBoundingClientRect());
            const { borderRadius } = getComputedStyle(strip);
            list.style.clipPath = `inset(0 ${box.right - row.right}px 0 ${row.left - box.left}px round 0 0 ${borderRadius} ${borderRadius})`;
        }
        const out = kind === "out";
        // Many pieces fly closer together, then several at once.
        const many = keys.length > 40;
        // On the way back every page of a long list waits for its landings.
        const pages = list ? list.scrollHeight / Math.max(1, list.clientHeight) : 1;
        const left = 4200 - pages * 340;
        const gap = many
            ? Math.max(24, 4000 / keys.length)
            : out
              ? Math.max(60, Math.min(360, 2100 / keys.length, left / keys.length))
              : Math.max(110, Math.min(360, 2600 / keys.length));
        const atOnce = many ? Math.ceil((keys.length * gap) / 4500) : 1;
        const flight = many ? 440 : Math.min(560, gap + 240);
        let alive = true;
        const middle = (el) => {
            const box = el.getBoundingClientRect();
            const [left, top] = [box.left + box.width / 2 - 24, box.top + box.height / 2 - 24];
            return { left, top, width: 48, height: 48 };
        };

        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const play = (el, frames, duration, options) =>
            el
                .animate(frames, { duration, fill: "both", easing: "ease", ...options })
                .finished.catch(() => {});
        const both = (frames, duration) =>
            Promise.all([...backs, ...fronts].map((el) => play(el, frames, duration)));
        // The lid of a bin turns, the back of a sleeve comes up.
        const flap = (opens, duration, options) =>
            Promise.all(
                backs.map((el) => {
                    const lid = el.querySelector("g");
                    const open = {
                        transform: lid
                            ? "rotate(48deg) translateY(-3px)"
                            : "translateY(-9px)",
                    };
                    const shut = { transform: "none" };
                    const frames = opens ? [shut, open] : [open, shut];
                    return play(lid || el, frames, duration, options);
                })
            );

        // How far the list must scroll to show the whole row.
        function distance(frame) {
            if (frame === "air") return 0;
            const list = frame.closest(".tps-list, .tp-scroll");
            if (!list) return 0;
            const [box, row] = [list, frame.parentElement].map((el) =>
                el.getBoundingClientRect()
            );
            if (many) {
                const seen = row.top >= box.top - 1 && row.bottom <= box.bottom + 1;
                const room = list.scrollHeight - list.clientHeight - list.scrollTop;
                if (seen) return 0;
                return row.top < box.top
                    ? Math.max(-list.scrollTop, row.bottom - box.bottom)
                    : Math.min(room, row.top - box.top);
            }
            // On the way back up, a page at a time: each scroll waits for landings.
            if (row.top < box.top) return out ? row.bottom - box.bottom : row.top - box.top;
            return Math.max(0, row.bottom - box.bottom);
        }

        function scrollTo(frame) {
            const by = distance(frame);
            if (Math.abs(by) < 2) return null;
            const list = frame.closest(".tps-list, .tp-scroll");
            const [from, start, time] = [list.scrollTop, performance.now(), gap * 0.7];
            return new Promise((resolve) => {
                const step = (now) => {
                    const at = Math.max(0, Math.min(1, (now - start) / time));
                    list.scrollTop = from + by * at * (2 - at);
                    if (at < 1 && alive) requestAnimationFrame(step);
                    else resolve();
                };
                requestAnimationFrame(step);
            });
        }

        async function fly(key, frame, turn) {
            const front = fronts[goalAt(key)];
            const isAir = frame === "air";
            const pic = isAir ? null : frame.querySelector(".tps-pic") || frame;
            const base = tray.getBoundingClientRect();
            const from = isAir ? middle(list || tray) : pic.getBoundingClientRect();
            const end = front.getBoundingClientRect();
            const piece = document.createElement("span");
            piece.className = "tps-fly";
            piece.style.cssText = `left:${from.left - base.left}px;top:${from.top - base.top}px;width:${from.width}px;height:${from.height}px;--round:${pic ? getComputedStyle(pic).borderRadius : "8px"}`;
            const cover = coverOf?.(key);
            const copy = cover || !pic ? document.createElement("img") : pic.cloneNode(true);
            if (cover || !pic) {
                copy.className = "tps-pic";
                if (cover) copy.src = cover;
            }
            piece.append(copy);
            layer.append(piece);
            if (!out) onPiece(key, true);

            const dx = end.left + end.width / 2 - (from.left + from.width / 2);
            const dy = base.bottom - 26 - (from.top + from.height / 2);
            const top = Math.min(-10, dy - 62);
            const small = `scale(${24 / from.width}) rotate(${turn}deg)`;
            const options = { direction: out ? "reverse" : "normal", easing: "linear" };
            await Promise.all([
                play(
                    piece,
                    [
                        { transform: "none", easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
                        { transform: `translateX(${dx}px)`, offset: 0.72 },
                        { transform: `translateX(${dx}px)` },
                    ],
                    flight,
                    options
                ),
                // In the open it has to appear, and to go again.
                isAir
                    ? play(piece, [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, {}], flight, {
                          ...options,
                          composite: "add",
                      })
                    : null,
                play(
                    copy,
                    [
                        { transform: "none", easing: "cubic-bezier(0.2, 0.6, 0.5, 1)" },
                        {
                            transform: `translateY(${top}px) scale(0.95)`,
                            offset: 0.38,
                            easing: "cubic-bezier(0.5, 0, 0.9, 0.6)",
                        },
                        { transform: `translateY(${dy}px) ${small}` },
                    ],
                    flight,
                    options
                ),
            ]);
            piece.remove();
            if (!alive) return;
            if (out) onPiece(key, false);
            else {
                play(
                    front,
                    [{}, { transform: "scale(1.08, 0.92)" }, { transform: "none" }],
                    140
                );
            }
        }

        (async () => {
            await both(
                [
                    { transform: "translateY(16px) scale(0.7)", opacity: 0 },
                    { transform: "none", opacity: 1 },
                ],
                150
            );
            await flap(true, 150);
            const flights = [];
            for (const [i, key] of keys.entries()) {
                let ready = isReady(key);
                while (alive && ready === null) {
                    await wait(40);
                    ready = isReady(key);
                }
                if (!alive) return;
                const frame = ready && findFrame(key);
                if (!frame) continue;
                // Landing spots must not move under pieces on their way back.
                if (out && Math.abs(distance(frame)) >= 2) await Promise.all(flights);
                await scrollTo(frame);
                if (!alive) return;
                flights.push(fly(key, frame, i % 2 ? -20 : 20));
                if (i % atOnce === atOnce - 1) await wait(gap);
            }
            await Promise.all(flights);
            if (!alive) return;
            await flap(false, 130, { easing: "ease-in" });
            await both(
                [
                    { transform: "none" },
                    { transform: "scale(1.1, 0.88)" },
                    { transform: "none" },
                ],
                170
            );
            await both(
                [
                    { transform: "none", opacity: 1 },
                    { transform: "translateY(12px) scale(0.8)", opacity: 0 },
                ],
                140
            );
            if (alive) onEnd();
        })();

        return () => {
            alive = false;
            if (list) list.style.clipPath = "";
        };
    }, []);

    return h(
        "div",
        { ref: trayRef, className: `tps-toss tps-toss-${kind}`, "aria-hidden": true },
        h("span", { className: "tps-goals" }, goals.map(goalBack)),
        h("span", null),
        h("span", { className: "tps-goals" }, goals.map(goalFront))
    );
}

// The bin for a view. land(key, ok) lets a piece fly, settle() waits for the end.
export function useToss() {
    const [now, setNow] = useState(null);
    const [gone, setGone] = useState(() => new Set()); // pieces that are inside
    const ref = useRef(null);
    useEffect(
        () => () => {
            ref.current?.finish();
            ref.current = null;
        },
        []
    );

    function start(kind, keys, more) {
        if (keys.length === 0 || isStill()) return;
        const next = { ...more, id: Date.now(), kind, keys, landed: new Map() };
        next.end = new Promise((resolve) => (next.finish = resolve));
        ref.current = next;
        setGone(new Set(kind === "out" ? keys : []));
        setNow(next);
    }
    function onPiece(key, isGone) {
        ref.current?.onPiece?.(key, isGone);
        setGone((prev) => {
            const next = new Set(prev);
            if (isGone) next.add(key);
            else next.delete(key);
            return next;
        });
    }
    return {
        now,
        gone,
        start,
        land: (key, ok = true) => ref.current?.landed.set(key, ok),
        async settle() {
            if (!ref.current) return;
            ref.current.over = true;
            await ref.current.end;
        },
        clear() {
            ref.current = null;
            setNow(null);
            setGone(new Set());
        },
        tray: now
            ? h(Toss, {
                  key: now.id,
                  kind: now.kind,
                  keys: now.keys,
                  goals: now.goals,
                  goalOf: now.goalOf,
                  findFrame: now.findFrame,
                  coverOf: now.coverOf,
                  // true: go, false: skip, null: not known yet
                  isReady: (key) => now.landed.get(key) ?? (now.over ? false : null),
                  onPiece,
                  onEnd: now.finish,
              })
            : null,
    };
}

// The page of a track: its cover flies first, then every playlist it leaves. On a
// move the song flies out of each of them into the new one.
export function usePurgeToss(purge, places, track, findFrame) {
    const { phase, steps, outcome, removeLiked, selectedMap, target } = purge;
    const [toss, setToss] = useState(null);
    // What is in the bin on screen. The animation runs behind the real steps.
    const [away, setAway] = useState(() => new Set());
    const latest = useRef(null);
    latest.current = { steps, phase, outcome };

    const view = toss ? (toss.kind === "in" ? "removing" : "restoring") : phase;
    const undoing = view === "restoring";
    const isChecked = (key) =>
        key === LIKED_KEY ? removeLiked : Boolean(selectedMap[key]);
    const isAway = (key) =>
        toss || undoing ? away.has(key) : phase !== "restored" && steps[key] === "done";

    function start(kind, keys) {
        if (isStill()) return;
        setToss({
            id: Date.now(),
            kind,
            keys,
            goals: target ? [goalOf(target.uri, target)] : BIN,
        });
    }

    function remove() {
        setAway(new Set());
        start("in", [COVER_KEY, ...places.map((p) => p.key).filter(isChecked)]);
        purge.remove();
    }

    function undo() {
        const keys = [COVER_KEY, ...places.map((p) => p.key).filter(isAway)];
        setAway(new Set(isStill() ? [] : keys));
        start("out", keys.reverse());
        purge.undo();
    }

    // true: go, false: skip, null: not known yet
    function isReady(key) {
        const { steps: now, phase: at, outcome: end } = latest.current;
        if (toss.kind === "out" || now[key] === "done") return true;
        if (key === COVER_KEY) {
            // A song only goes into the new playlist once it is there.
            if (!target || Object.keys(now).length > 0) return true;
            return at === "removing" ? null : !end?.moveFailed;
        }
        return now[key] === "failed" || at !== "removing" ? false : null;
    }

    return {
        toss,
        view,
        away,
        undoing,
        isChecked,
        isAway,
        remove,
        undo,
        tray: toss
            ? h(Toss, {
                  key: toss.id,
                  kind: toss.kind,
                  keys: toss.keys,
                  goals: toss.goals,
                  findFrame,
                  isReady,
                  coverOf: target ? () => track.imageUrl : undefined,
                  onPiece: (key, isGone) =>
                      setAway((prev) => {
                          const next = new Set(prev);
                          if (isGone) next.add(key);
                          else next.delete(key);
                          return next;
                      }),
                  onEnd: () => setToss(null),
              })
            : null,
    };
}
