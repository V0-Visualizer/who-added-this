import { isStill } from "./purge/toss.js";
import { React, useEffect, useRef, useState } from "./react.js";

// Rows with data-drag (their key) and data-group can be dragged with the mouse, each
// within its group. The row itself follows the pointer and the others make room.
export function useReorder({ listRef, enabled, onDrop }) {
    const [drag, setDrag] = useState(null); // { key, group, order }
    const session = useRef(null);
    const latest = useRef(null);
    latest.current = onDrop;
    const rowsOf = (group) =>
        [...listRef.current.querySelectorAll("[data-drag]")].filter(
            (el) => el.dataset.group === group
        );
    const keysOf = (rows) => rows.map((el) => el.dataset.drag);

    useEffect(() => () => session.current?.stop(false), []);

    React.useLayoutEffect(() => {
        const now = session.current;
        if (!drag || !now) return;
        if (!isStill()) {
            for (const el of rowsOf(drag.group)) {
                const old = now.spots.get(el.dataset.drag);
                if (!old || el.dataset.drag === drag.key) continue;
                const [x, y] = [old[0] - el.offsetLeft, old[1] - el.offsetTop];
                if (!x && !y) continue;
                el.animate(
                    [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
                    { duration: 160, easing: "ease" }
                );
            }
        }
        now.hold();
    }, [drag]);

    function start(e, key, group) {
        if (!enabled || e.button !== 0 || session.current) return;
        if (e.target.closest("button, input, .tp-ask")) return;
        const row = e.currentTarget;
        const list = listRef.current;
        const box = row.getBoundingClientRect();
        const grab = [e.clientX - box.left, e.clientY - box.top];
        let [x, y] = [e.clientX, e.clientY];
        let order = null; // set once the row has left its place
        let frame = 0;

        // Where the row would lie in the list if it was let go here.
        const at = () => {
            const view = list.getBoundingClientRect();
            return [
                x - view.left + list.scrollLeft - grab[0],
                y - view.top + list.scrollTop - grab[1],
            ];
        };
        const now = {
            spots: new Map(),
            hold() {
                const [left, top] = at();
                row.style.translate = `${left - row.offsetLeft}px ${top - row.offsetTop}px`;
            },
            stop(done) {
                cancelAnimationFrame(frame);
                window.removeEventListener("mousemove", onMove, true);
                window.removeEventListener("mouseup", onUp, true);
                window.removeEventListener("keydown", onKey, true);
                session.current = null;
                if (!order) return;
                const from = row.style.translate;
                row.style.translate = "";
                // The end of a drag is not a click.
                const skip = (click) => {
                    click.stopPropagation();
                    click.preventDefault();
                };
                window.addEventListener("click", skip, true);
                setTimeout(() => window.removeEventListener("click", skip, true), 0);
                if (done) latest.current(order, key);
                setDrag(null);
                if (!isStill()) {
                    row.animate([{ translate: from }, { translate: "none" }], {
                        duration: 140,
                        easing: "ease-out",
                    });
                }
            },
        };
        session.current = now;

        function settle() {
            const [left, top] = at();
            const rows = rowsOf(group);
            let best = null;
            for (const el of rows) {
                const far = Math.hypot(el.offsetLeft - left, el.offsetTop - top);
                if (!best || far < best.far) best = { far, key: el.dataset.drag };
            }
            if (best && best.key !== key) {
                const next = order.filter((other) => other !== key);
                next.splice(order.indexOf(best.key), 0, key);
                order = next;
                for (const el of rows) {
                    now.spots.set(el.dataset.drag, [el.offsetLeft, el.offsetTop]);
                }
                setDrag({ key, group, order });
            } else now.hold();
        }

        // Near the edges the list scrolls along.
        function tick() {
            const view = list.getBoundingClientRect();
            const over = Math.min(0, y - view.top - 34) + Math.max(0, y - view.bottom + 34);
            if (over) list.scrollTop += Math.max(-14, Math.min(14, over / 3));
            settle();
            frame = requestAnimationFrame(tick);
        }

        function onMove(move) {
            [x, y] = [move.clientX, move.clientY];
            if (order || Math.hypot(x - e.clientX, y - e.clientY) < 5) return;
            order = keysOf(rowsOf(group));
            setDrag({ key, group, order });
            frame = requestAnimationFrame(tick);
        }
        function onUp() {
            if (order) settle();
            now.stop(true);
        }
        function onKey(press) {
            if (press.key !== "Escape" || !order) return;
            press.preventDefault();
            press.stopImmediatePropagation(); // Only the drag is given up
            now.stop(false);
        }
        window.addEventListener("mousemove", onMove, true);
        window.addEventListener("mouseup", onUp, true);
        window.addEventListener("keydown", onKey, true);
    }

    // The same with the keyboard, one place at a time.
    function nudge(key, group, step) {
        const order = keysOf(rowsOf(group));
        const from = order.indexOf(key);
        const to = from + step;
        if (!enabled || from < 0 || to < 0 || to >= order.length) return;
        order.splice(from, 1);
        order.splice(to, 0, key);
        latest.current(order, key);
    }

    // The rows as they lie during a drag.
    function arrange(rows, keyOf, groupOf) {
        if (!drag) return rows;
        const known = new Map(rows.map((row) => [keyOf(row), row]));
        let i = 0;
        const next = rows.map((row) =>
            groupOf(row) === drag.group ? known.get(drag.order[i++]) : row
        );
        return next.includes(undefined) || i !== drag.order.length ? rows : next;
    }

    return { dragged: drag?.key, start, nudge, arrange };
}
