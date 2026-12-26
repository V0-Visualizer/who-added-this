import { getInitialPanelRect, loadSavedSize, savePanelSize } from "../overlay/panel-size.js";
import { useEffect, useRef, useState } from "./react.js";

export function useDraggableResizable({
    storageKey,
    defaultSize,
    minSize,
    maxSize,
    interactingRef,
}) {
    function fitSize({ width, height }) {
        return {
            width: Math.min(Math.max(width, minSize.width), window.innerWidth - 20),
            height: Math.min(Math.max(height, minSize.height), window.innerHeight - 20),
        };
    }

    const [size, setSize] = useState(() => fitSize(loadSavedSize(storageKey, defaultSize)));
    const [pos, setPos] = useState(() => getInitialPanelRect(size));
    const [interacting, setInteracting] = useState(false);

    const posRef = useRef(pos);
    const sizeRef = useRef(size);
    posRef.current = pos;
    sizeRef.current = size;

    // What the user chose, not what a small window made of it. spot: how far from the
    // nearest edges it was put, or null while it stands over its button.
    const homeRef = useRef({ size, spot: null });
    function remember() {
        const { width, height } = sizeRef.current;
        const { left, top } = posRef.current;
        const right = window.innerWidth - left - width;
        const bottom = window.innerHeight - top - height;
        homeRef.current = {
            size: { width, height },
            spot: {
                ...(right < left ? { right } : { left }),
                ...(bottom < top ? { bottom } : { top }),
            },
        };
    }

    // The panel stays reachable in a small window, and goes back to its place and
    // size when there is room again.
    useEffect(() => {
        const place = () => {
            if (interactingRef.current) return;
            const { size: wanted, spot } = homeRef.current;
            const next = fitSize(wanted);
            const room = {
                x: window.innerWidth - next.width,
                y: window.innerHeight - next.height,
            };
            const clamp = (at, most) => Math.max(10, Math.min(at, most - 10));
            setSize(next);
            const at = spot
                ? {
                      left: spot.left ?? room.x - spot.right,
                      top: spot.top ?? room.y - spot.bottom,
                  }
                : getInitialPanelRect(next);
            setPos({ left: clamp(at.left, room.x), top: clamp(at.top, room.y) });
        };
        let timer;
        const onWindowResize = () => {
            place();
            // Spotify moves its own bar a moment later.
            clearTimeout(timer);
            timer = setTimeout(place, 200);
        };
        window.addEventListener("resize", onWindowResize);
        return () => {
            clearTimeout(timer);
            window.removeEventListener("resize", onWindowResize);
        };
    }, []);

    function onDragStart(e) {
        if (e.button !== 0) return;
        if (e.target.closest("button, input, a")) return;
        e.preventDefault();

        const startX = e.clientX;
        const startY = e.clientY;
        const origLeft = posRef.current.left;
        const origTop = posRef.current.top;
        let moved = false;

        setInteracting(true);
        interactingRef.current = true;

        const onMove = (ev) => {
            const margin = 10;
            const maxLeft = Math.max(
                margin,
                window.innerWidth - sizeRef.current.width - margin
            );
            const maxTop = Math.max(
                margin,
                window.innerHeight - sizeRef.current.height - margin
            );
            const nextLeft = Math.max(
                margin,
                Math.min(origLeft + (ev.clientX - startX), maxLeft)
            );
            const nextTop = Math.max(
                margin,
                Math.min(origTop + (ev.clientY - startY), maxTop)
            );
            setPos({ left: Math.round(nextLeft), top: Math.round(nextTop) });
            moved = true;
        };

        const onUp = () => {
            setInteracting(false);
            if (moved) remember();
            setTimeout(() => {
                interactingRef.current = false;
            }, 50);
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
        };

        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
    }

    // side: one or two of n, s, e, w. The opposite side stays where it is.
    function onResizeStart(e, side) {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();

        const [startX, startY] = [e.clientX, e.clientY];
        const { left, top } = posRef.current;
        const { width, height } = sizeRef.current;
        const [right, bottom] = [left + width, top + height];

        setInteracting(true);
        interactingRef.current = true;

        const fit = (value, min, max, room) =>
            Math.round(Math.max(min, Math.min(value, max, room)));
        const onMove = (ev) => {
            const [dx, dy] = [ev.clientX - startX, ev.clientY - startY];
            const next = { left, top, width, height };
            const { width: maxW, height: maxH } = maxSize;
            if (side.includes("e")) {
                const room = window.innerWidth - left - 10;
                next.width = fit(width + dx, minSize.width, maxW, room);
            }
            if (side.includes("s")) {
                const room = window.innerHeight - top - 10;
                next.height = fit(height + dy, minSize.height, maxH, room);
            }
            if (side.includes("w")) {
                next.width = fit(width - dx, minSize.width, maxW, right - 10);
                next.left = right - next.width;
            }
            if (side.includes("n")) {
                next.height = fit(height - dy, minSize.height, maxH, bottom - 10);
                next.top = bottom - next.height;
            }
            setPos({ left: next.left, top: next.top });
            setSize({ width: next.width, height: next.height });
        };

        const onUp = () => {
            setInteracting(false);
            savePanelSize(storageKey, sizeRef.current);
            remember();
            setTimeout(() => {
                interactingRef.current = false;
            }, 50);
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
        };

        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
    }

    function onResetSize(e) {
        e.stopPropagation();
        setSize(defaultSize);
        homeRef.current = { ...homeRef.current, size: defaultSize };
        savePanelSize(storageKey, defaultSize);
    }

    // Makes the panel as large as a screen needs, up from its lower edge, without
    // saving that size. Returns what brings the old one back.
    function fitContent(scroller, width) {
        const before = { ...sizeRef.current, ...posRef.current };
        const panel = scroller.closest(".tp-panel");
        const next = {
            width: Math.min(Math.max(before.width, width), window.innerWidth - 20),
            height: before.height,
        };
        // More room can make the content larger too: some styles depend on it.
        for (let i = 0; i < 3; i++) {
            panel.style.width = `${next.width}px`;
            panel.style.height = `${next.height}px`;
            const more = scroller.scrollHeight - scroller.clientHeight;
            if (more <= 0) break;
            next.height = Math.min(next.height + more, window.innerHeight - 20);
        }
        const clamp = (at, room) => Math.max(10, Math.min(at, room - 10));
        const bottom = Math.min(before.top + before.height, window.innerHeight - 10);
        const at = {
            left: clamp(before.left, window.innerWidth - next.width),
            top: Math.max(10, bottom - next.height),
        };
        panel.style.left = `${at.left}px`;
        panel.style.top = `${at.top}px`;
        setSize(next);
        setPos(at);
        return () => {
            const { width: w, height: h } = sizeRef.current;
            if (w !== next.width || h !== next.height) return; // resized by hand
            setSize({ width: before.width, height: before.height });
            // Dragged in the meantime: the same distance from there.
            setPos(({ left, top }) => ({
                left: left + before.left - at.left,
                top: top + before.top - at.top,
            }));
        };
    }

    return {
        size,
        pos,
        interacting,
        onDragStart,
        onResizeStart,
        onResetSize,
        fitContent,
    };
}
