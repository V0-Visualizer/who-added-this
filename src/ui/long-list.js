import { h, React, useEffect, useRef, useState } from "./react.js";

// A list of any length. Only the rows near the part in sight are in the page: thousands of
// them, each with its covers, would make every frame of a scroll slow. The rows are kept in
// blocks, and a block out of sight is an empty box of the same height.

// px above and below the part in sight that is drawn too, so a scroll finds it ready
const AHEAD = 900;

const chunk = (items, size) =>
    Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
        items.slice(i * size, (i + 1) * size)
    );

function Block({ at, items, render, className, rowHigh, starts, watch, memory }) {
    const ref = useRef(null);
    const [near, setNear] = useState(starts);
    const known = useRef(null); // the height it had the last time it was drawn

    React.useLayoutEffect(
        () =>
            watch(ref.current, (isNear) => {
                const el = ref.current;
                // The keyboard goes on from the row that has the focus.
                if (!isNear && el.contains(document.activeElement)) return;
                if (!isNear && el.childElementCount > 0) {
                    known.current = {
                        high: el.offsetHeight,
                        width: el.offsetWidth,
                        count: el.childElementCount,
                    };
                }
                setNear(isNear);
            }),
        []
    );
    React.useLayoutEffect(() => {
        if (near) memory.near.add(at);
        else memory.near.delete(at);
        return () => memory.near.delete(at);
    }, [near, at]);

    let style;
    if (!near) {
        const { high, width, count } = known.current || {};
        const fits = count === items.length && width === ref.current?.offsetWidth;
        style = { height: `${fits ? high : rowHigh * items.length}px` };
    }
    return h("div", { ref, className, style }, near ? items.map(render) : null);
}

// render(item) gives a row with a key. className is for each block, so it can be a grid.
// size: rows in a block. grid: the blocks are grids, and size counts their lines.
// rowHigh: about how high a row is, until one was measured. In a grid: its share of a line.
// start: what placeOf gave when the list was left, to draw the same place at once.
export function LongList({ items, render, className, grid, size = 20, rowHigh = 60, start, listRef, memory }) {
    const ref = useRef(null);
    const observer = useRef(null);
    const [high, setHigh] = useState(start?.rowHigh || rowHigh);
    const [columns, setColumns] = useState(start?.columns || (grid ? 3 : 1));
    const own = useRef({ near: new Set() }).current;
    const place = memory || own;
    place.near ??= new Set();
    Object.assign(place, { rowHigh: high, columns });

    const watch = React.useCallback((el, tell) => {
        observer.current ??= {
            tells: new Map(),
            io: new IntersectionObserver(
                (entries) => {
                    for (const { target, isIntersecting } of entries) {
                        // Closed, the panel has no size. Nothing changes until it is back.
                        if (!isIntersecting && target.offsetWidth === 0) continue;
                        observer.current.tells.get(target)?.(isIntersecting);
                    }
                },
                { root: el.closest(".tp-scroll"), rootMargin: `${AHEAD}px 0px` }
            ),
        };
        const { io, tells } = observer.current;
        tells.set(el, tell);
        io.observe(el);
        return () => {
            tells.delete(el);
            io.unobserve(el);
        };
    }, []);

    // Another width can mean another height, or more columns.
    React.useLayoutEffect(() => {
        const list = ref.current;
        listRef?.(list);
        let width = 0;
        const measure = () => {
            if (list.offsetWidth === width || list.offsetWidth === 0) return;
            const block = [...list.children].find((el) => el.childElementCount > 0);
            if (!block) return;
            width = list.offsetWidth;
            const across = grid
                ? getComputedStyle(block).gridTemplateColumns.split(" ").length
                : 1;
            setColumns(across);
            setHigh(block.offsetHeight / Math.ceil(block.childElementCount / across) / across);
        };
        measure();
        const sizes = new ResizeObserver(measure);
        sizes.observe(list);
        return () => {
            sizes.disconnect();
            listRef?.(null);
        };
    }, [items.length]);
    useEffect(() => () => observer.current?.io.disconnect(), []);

    return h(
        "div",
        { ref, className: "tp-long" },
        chunk(items, size * columns).map((part, i) =>
            h(Block, {
                key: i,
                at: i,
                items: part,
                render,
                className: `tp-block${className ? ` ${className}` : ""}`,
                rowHigh: high,
                starts: start ? start.near.includes(i) : i === 0,
                watch,
                memory: place,
            })
        )
    );
}

export const placeOf = ({ near, rowHigh, columns }) => ({ near: [...near], rowHigh, columns });
