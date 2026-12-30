import { V0_URL } from "../constants.js";
import { t } from "../i18n/index.js";
import { ICONS, V0_CARDS } from "../icons.js";
import { fromHere, openPage } from "../spotify/open.js";
import { svgNode } from "./parts.js";
import { h, useEffect, useRef, useState } from "./react.js";

// A click on the logo opens a pack. The card images come from
// v0visualizer.com and are only requested once the pack is open.
export function EasterEgg({ onClose, onDragStart }) {
    const total = V0_CARDS.length;
    const [spot, setSpot] = useState(0); // counts on, so the hand never rewinds
    const [turned, setTurned] = useState(false);
    const stageRef = useRef(null);
    const front = ((spot % total) + total) % total;
    const card = V0_CARDS[front];

    function show(next) {
        setTurned(false);
        setSpot(next);
    }

    // The shortest way round to a card.
    function goTo(index) {
        const ahead = (index - front + total) % total;
        show(spot + (ahead > total / 2 ? ahead - total : ahead));
    }

    function tap(index) {
        if (index === front) setTurned((on) => !on);
        else if (index >= 0) goTo(index);
        else setTurned(false);
    }
    const live = useRef(null);
    live.current = { spot, turned, onClose, show, tap, setTurned };

    useEffect(() => {
        const stage = stageRef.current;
        const cards = Array.from(stage.querySelectorAll(".tp-egg-card"));
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const pointer = { x: 0.5, y: 0.5, over: false };
        // The cards come out of the pack, or on their own when it does not load.
        const pack = stage.querySelector(".tp-egg-pack");
        const started = performance.now();
        let opened = Infinity;
        let [last, frame, width, drag] = [started, 0, 0, null];
        let [at, grow, deal] = [0, 0, still ? 1 : 0]; // eased values
        let waited = 0; // seconds since the hand last moved

        function draw(time) {
            const dt = Math.min(0.05, (time - last) / 1000);
            last = time;
            const { spot: goal, turned: flipped } = live.current;
            const [W, H] = [stage.clientWidth, stage.clientHeight];

            waited = pointer.over || flipped || drag ? 0 : waited + dt;
            if (waited > 2.6 && !still && deal > 0.9) {
                waited = 0;
                live.current.show(goal + 1);
            }

            // Laid out at the size of a turned card, so that one stays sharp.
            const big = 1.13;
            const small = Math.min(H * 0.82 * (5 / 7), W * 0.47);
            if (Math.round(small * big) !== width) {
                width = Math.round(small * big);
                stage.style.setProperty("--cw", `${width}px`);
            }
            const step = Math.min(small * 0.52, (W / 2 - small * 0.55) / 2);

            const ease = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed));
            at += (goal - (drag?.shift || 0) - at) * ease(drag ? 30 : 8);
            grow += ((flipped ? 1 : 0) - grow) * ease(10);
            if (opened === Infinity && !deal && pack.naturalWidth) {
                opened = time;
                pack.classList.add("tp-egg-tear");
            }
            if (time - opened > 750 || (opened === Infinity && time - started > 2500))
                deal += (1 - deal) * ease(7);

            cards.forEach((el, i) => {
                // Places left (-) or right (+) of the front card
                let away = (((i - at) % total) + total) % total;
                if (away > total / 2) away -= total;
                const far = Math.abs(away);
                const near = Math.max(0, 1 - far);
                const scale = (1 - far * 0.1 + near * grow * (big - 1)) / big;
                const tilt = pointer.over ? near : 0;
                el.style.transform =
                    `translate(-50%, -50%) translate(${away * step * deal}px, ${(far * far * H * 0.018 + (1 - deal) * H * 0.1).toFixed(2)}px)` +
                    ` rotate(${away * 7 * deal}deg) scale(${scale})` +
                    ` rotateY(${(pointer.x - 0.5) * 22 * tilt}deg) rotateX(${(0.5 - pointer.y) * 16 * tilt}deg)`;
                el.style.opacity =
                    deal *
                    Math.max(0, Math.min(1, 2.6 - far)) *
                    (1 - grow * (1 - near) * 0.7);
                el.style.zIndex = Math.round(100 - far * 20);
            });
            frame = requestAnimationFrame(draw);
        }
        frame = requestAnimationFrame(draw);

        const onDown = (e) => {
            if (e.button !== 0) return;
            const index = cards.indexOf(e.target.closest(".tp-egg-card"));
            drag = { from: e.clientX, shift: 0, moved: false, index };
        };
        const onMove = (e) => {
            const box = stage.getBoundingClientRect();
            pointer.over = stage.contains(e.target);
            pointer.x = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
            pointer.y = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
            stage.style.setProperty("--px", `${pointer.x * 100}%`);
            stage.style.setProperty("--py", `${pointer.y * 100}%`);
            if (!drag) return;
            const by = e.clientX - drag.from;
            if (Math.abs(by) > 5) drag.moved = true;
            if (drag.moved && !live.current.turned) drag.shift = by / (box.width * 0.24);
        };
        const onUp = () => {
            if (!drag) return;
            const { moved, shift, index } = drag;
            drag = null;
            if (!moved) live.current.tap(index);
            else if (Math.abs(shift) > 0.25) {
                // A short flick is enough for the next card.
                const by = Math.sign(shift) * Math.max(1, Math.round(Math.abs(shift)));
                live.current.show(live.current.spot - by);
            }
        };
        // One card for each notch of a wheel. A touchpad sends many small steps, and goes
        // on rolling after the fingers left.
        const wheel = { sum: 0, time: 0, rest: 0 };
        const onWheel = (e) => {
            e.preventDefault();
            const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            const now = performance.now();
            if (now - wheel.time > 200 || Math.sign(by) !== Math.sign(wheel.sum)) wheel.sum = 0;
            wheel.time = now;
            wheel.sum += e.deltaMode === 0 ? by : by * 40; // lines
            if (Math.abs(wheel.sum) < 40 || now < wheel.rest || drag) return;
            wheel.rest = now + 140;
            live.current.show(live.current.spot + Math.sign(wheel.sum));
            wheel.sum = 0;
            waited = 0;
        };
        const onKeyDown = (e) => {
            if (e.key === "Escape") {
                // Card, then pack, then panel
                e.stopPropagation();
                if (live.current.turned) live.current.setTurned(false);
                else live.current.onClose();
            } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                e.stopPropagation();
                waited = 0;
                live.current.show(live.current.spot + (e.key === "ArrowLeft" ? -1 : 1));
            }
        };
        stage.addEventListener("pointerdown", onDown);
        stage.addEventListener("wheel", onWheel, { passive: false });
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("keydown", onKeyDown, true);
        return () => {
            cancelAnimationFrame(frame);
            stage.removeEventListener("pointerdown", onDown);
            stage.removeEventListener("wheel", onWheel);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("keydown", onKeyDown, true);
        };
    }, []);

    // Without the image, the card keeps a plain face with the V0 mark.
    const image = (path, className) =>
        h("img", {
            className,
            src: `${V0_URL}rwiw-02/${path}`,
            alt: "",
            draggable: false,
            referrerPolicy: "no-referrer",
            onError: (e) => (e.currentTarget.style.display = "none"),
        });

    const thumb = (id) => image(`metadata/preview/rwiw-${id}-thumb.webp`);

    return h(
        "div",
        { className: "tp-egg", dir: "ltr" },
        h(
            "div",
            { className: "tp-egg-top", onMouseDown: onDragStart },
            svgNode(ICONS.v0),
            "V0 Visualizer",
            h(
                "button",
                {
                    type: "button",
                    className: "tp-icon-btn",
                    "aria-label": t("close"),
                    onClick: onClose,
                },
                svgNode(ICONS.close)
            )
        ),
        h(
            "div",
            { className: "tp-egg-head" },
            h(
                "div",
                { key: `name-${front}`, className: "tp-egg-swap" },
                h("div", { className: "tp-egg-name" }, card.name),
                h("div", { className: "tp-egg-kind" }, `${card.rarity}, ${card.print}`)
            ),
            h(
                "span",
                { key: `number-${front}`, className: "tp-egg-number tp-egg-swap" },
                card.number
            )
        ),
        h(
            "div",
            { className: "tp-egg-stage", ref: stageRef },
            ...V0_CARDS.map(({ id, name }, i) =>
                h(
                    "button",
                    {
                        key: id,
                        type: "button",
                        className: `tp-egg-card${i === front ? " tp-egg-front" : ""}${i === front && turned ? " tp-egg-turned" : ""}`,
                        "aria-label": name,
                        tabIndex: i === front ? 0 : -1,
                        // The pointer is handled by the stage, this is the keyboard.
                        onClick: (e) => {
                            if (e.detail === 0) tap(i);
                        },
                    },
                    h(
                        "span",
                        { className: "tp-egg-turn" },
                        h(
                            "span",
                            { className: "tp-egg-face" },
                            svgNode(ICONS.v0),
                            thumb(id),
                            i === front ? image(`metadata/preview/rwiw-${id}.webp`) : null,
                            h("span", { className: "tp-egg-shine" })
                        ),
                        h(
                            "span",
                            { className: "tp-egg-face tp-egg-back" },
                            svgNode(ICONS.v0),
                            i === front ? image(`backs/rwiw-${id}.webp`) : null,
                            h("span", { className: "tp-egg-shine" })
                        )
                    )
                )
            ),
            image("pack/standard-garnet.webp", "tp-egg-pack")
        ),
        h(
            "div",
            { className: "tp-egg-foot" },
            h(
                "div",
                { className: "tp-egg-pips" },
                // Says once whose key that is, and then makes room for the cards.
                h(
                    "span",
                    { className: "tp-egg-hello", "aria-hidden": "true" },
                    ...Array.from("V0 Visualizer", (letter, i) =>
                        h("b", { key: i, style: { "--i": i } }, letter)
                    ),
                    h("i", null, svgNode(ICONS.chevron))
                ),
                ...V0_CARDS.map(({ id, name }, i) =>
                    h(
                        "button",
                        {
                            key: id,
                            type: "button",
                            title: name,
                            style: { "--i": i },
                            "aria-label": name,
                            "aria-current": i === front ? "true" : undefined,
                            onClick: () => goTo(i),
                        },
                        h(
                            "span",
                            { className: "tp-egg-key" },
                            h(
                                "span",
                                { className: "tp-egg-flow" },
                                h("span", { className: "tp-egg-lit" }, thumb(id))
                            )
                        )
                    )
                )
            ),
            h(
                "button",
                {
                    type: "button",
                    className: "tp-egg-go",
                    title: "Open V0 Visualizer",
                    "aria-label": "Open V0 Visualizer",
                    onClick: () => openPage(fromHere(`${V0_URL}#collections`)),
                },
                h(
                    "span",
                    { className: "tp-egg-key" },
                    // The colors of the card in front, always on the move
                    h(
                        "span",
                        { className: "tp-egg-flow" },
                        ...V0_CARDS.map(({ id }, i) =>
                            h(
                                "span",
                                { key: id, className: i === front ? "tp-egg-lit" : undefined },
                                thumb(id)
                            )
                        )
                    ),
                    svgNode(ICONS.v0)
                )
            )
        )
    );
}
