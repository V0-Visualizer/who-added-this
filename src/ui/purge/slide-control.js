import { ICONS } from "../../icons.js";
import { svgNode } from "../parts.js";
import { h, React, useRef } from "../react.js";

const SLIDE_DONE = 0.92; // letting go beyond this counts as done

// Drag from one end to the other. Reversed, it starts at the far end.
export function SlideControl({
    label,
    count,
    icon,
    armedIcon,
    busy,
    disabled,
    reversed,
    clickRuns,
    onMove,
    onDone,
}) {
    const trackRef = useRef(null);
    const knobRef = useRef(null);
    const trailRef = useRef(null);
    const drag = useRef({ value: 0, frame: 0 });
    const fromRight = Boolean(reversed);

    function place(value, settle) {
        const [track, knob] = [trackRef.current, knobRef.current];
        if (!track || !knob) return;
        const room = track.clientWidth - knob.offsetWidth - 10;
        const x = fromRight ? room * (1 - value) : room * value;
        drag.current.value = value;
        knob.classList.toggle("tps-settle", Boolean(settle));
        knob.style.transform = `translateX(${x}px)`;
        track.classList.toggle("tps-armed", !busy && value > SLIDE_DONE);
        const trail = trailRef.current;
        trail.classList.toggle("tps-settle", Boolean(settle));
        trail.style.clipPath = fromRight
            ? `inset(0 0 0 ${x}px round 10px)`
            : `inset(0 ${room - x}px 0 0 round 10px)`;
        onMove?.(value, settle);
    }

    React.useLayoutEffect(() => {
        place(busy ? 1 : 0, false);
        const observer = new ResizeObserver(() => place(drag.current.value, false));
        observer.observe(trackRef.current);
        return () => {
            observer.disconnect();
            cancelAnimationFrame(drag.current.frame);
        };
    }, [busy, reversed]);

    function finish() {
        place(1, true);
        onDone();
    }

    function run() {
        const start = performance.now();
        const step = (now) => {
            const at = Math.min(1, (now - start) / 420);
            place(at * at * (3 - 2 * at), false);
            if (at < 1) drag.current.frame = requestAnimationFrame(step);
            else finish();
        };
        drag.current.frame = requestAnimationFrame(step);
    }

    function onPointerDown(e) {
        if (e.button !== 0 || disabled || busy) return;
        const knob = knobRef.current;
        const room = trackRef.current.clientWidth - knob.offsetWidth - 10;
        const startX = e.clientX;
        let moved = false;
        knob.setPointerCapture(e.pointerId);

        const move = (ev) => {
            const delta = (ev.clientX - startX) * (fromRight ? -1 : 1);
            if (Math.abs(delta) > 3) moved = true;
            if (moved) place(Math.max(0, Math.min(1, delta / room)), false);
        };
        const end = (ev) => {
            knob.removeEventListener("pointermove", move);
            knob.removeEventListener("pointerup", end);
            knob.removeEventListener("pointercancel", end);
            drag.current.moved = moved;
            if (ev.type === "pointerup" && drag.current.value > SLIDE_DONE) finish();
            else place(0, true);
        };
        knob.addEventListener("pointermove", move);
        knob.addEventListener("pointerup", end);
        knob.addEventListener("pointercancel", end);
    }

    function onClick(e) {
        if (disabled || busy) return;
        // Keyboard and screen readers click without a pointer.
        if (e.detail === 0 || (clickRuns && !drag.current.moved)) {
            run();
            return;
        }
        if (drag.current.moved) return;
        const knob = knobRef.current;
        knob.classList.remove("tps-nudge");
        void knob.offsetWidth;
        knob.classList.add("tps-nudge");
    }

    const words = h(
        "span",
        { className: "tps-slide-label" },
        h("b", null, label),
        count ? h("span", { className: "tps-slide-count" }, count) : null
    );
    return h(
        "div",
        {
            ref: trackRef,
            className: `tps-slide${busy ? " tps-slide-busy" : ""}${reversed ? " tps-slide-back" : ""}${disabled && !busy ? " tps-slide-off" : ""}`,
            style: { "--dir": fromRight ? -1 : 1 },
        },
        words,
        h("span", { className: "tps-trail", ref: trailRef, "aria-hidden": true }, words),
        h(
            "button",
            {
                ref: knobRef,
                type: "button",
                className: "tps-knob",
                "data-key": clickRuns ? "undo" : undefined,
                "aria-label": count ? `${label} (${count})` : label,
                disabled: disabled || busy,
                onPointerDown,
                onClick,
            },
            busy
                ? svgNode(ICONS.spinner)
                : [
                      h("span", { key: "go", className: "tps-knob-go" }, svgNode(icon)),
                      h(
                          "span",
                          { key: "do", className: "tps-knob-do" },
                          svgNode(armedIcon)
                      ),
                  ]
        )
    );
}
