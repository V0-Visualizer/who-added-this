import { yearsAdded } from "../cleanup/forgotten.js";
import { FORGOTTEN_YEARS, MAX_YEARS } from "../constants.js";
import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { people } from "../people.js";
import { clampYears } from "../settings/prefs.js";
import { formatYears } from "./cleanup/tidy-view.js";
import { svgNode } from "./parts.js";
import { Face } from "./people.js";
import { h, useEffect, useRef, useState } from "./react.js";

// A button that opens its choices over the list.
function Menu({ className = "", icon, label, bare, on, disabled, children }) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const buttonRef = useRef(null);
    useEffect(() => {
        if (!open) return;
        const onDown = (e) => {
            if (!rootRef.current?.contains(e.target)) setOpen(false);
        };
        window.addEventListener("mousedown", onDown, true);
        return () => window.removeEventListener("mousedown", onDown, true);
    }, [open]);
    const close = () => {
        setOpen(false);
        buttonRef.current?.focus();
    };
    return h(
        "div",
        {
            className: `tp-menu ${className}${bare ? " tp-menu-bare" : ""}`,
            ref: rootRef,
            onKeyDown: (e) => {
                if (!open || e.key !== "Escape") return;
                e.stopPropagation(); // Only the menu closes
                close();
            },
        },
        h(
            "button",
            {
                ref: buttonRef,
                type: "button",
                className: `tp-option${on ? " tp-option-on" : ""}`,
                "aria-haspopup": "dialog",
                "aria-expanded": open,
                title: label,
                "aria-label": label,
                disabled,
                onClick: () => setOpen(!open),
            },
            svgNode(icon),
            bare ? null : h("b", null, label),
            svgNode(ICONS.chevron)
        ),
        open
            ? h("div", { className: "tp-menu-panel", role: "dialog", "aria-label": label }, children(close))
            : null
    );
}

// Which tracks count as forgotten: older than some years, or from one year.
export function PeriodMenu({ prefs, joined, disabled, onChange }) {
    const { forgottenYears: count, forgottenIn: year } = prefs;
    const label =
        year === null
            ? t("periodOlder", { years: formatYears(count) })
            : t("periodIn", { year });
    const older = (years) =>
        onChange({ forgottenYears: clampYears(years), forgottenIn: null });
    const chip = (text, active, onClick) =>
        h(
            "button",
            { key: text, type: "button", "aria-pressed": active, onClick },
            text
        );
    return h(
        Menu,
        { className: "tp-period", icon: ICONS.clock, label, disabled },
        (close) => {
            const pick = (change) => () => {
                change();
                close();
            };
            return [
                h("div", { key: "a", className: "tp-menu-title" }, t("periodOlderTitle")),
                h(
                    "div",
                    { key: "b", className: "tp-chips" },
                    ...FORGOTTEN_YEARS.map((years) =>
                        chip(
                            formatYears(years),
                            year === null && years === count,
                            pick(() => older(years))
                        )
                    ),
                    h(
                        "span",
                        { className: "tp-stepper" },
                        h(
                            "button",
                            {
                                type: "button",
                                "aria-label": t("yearsLess"),
                                disabled: count <= 1,
                                onClick: () => older(count - 1),
                            },
                            svgNode(ICONS.minus)
                        ),
                        h("input", {
                            // Starts over when a button changes the number.
                            key: count,
                            type: "text",
                            inputMode: "numeric",
                            maxLength: 2,
                            defaultValue: count,
                            title: t("periodOwn"),
                            "aria-label": t("periodOwn"),
                            onFocus: (e) => e.target.select(),
                            onBlur: (e) => {
                                const next = parseInt(e.target.value, 10);
                                if (next > 0 && next !== count) older(next);
                                else e.target.value = count;
                            },
                            onKeyDown: (e) => {
                                if (e.key !== "Enter") return;
                                // Else it presses the button that gets the focus.
                                e.preventDefault();
                                const next = parseInt(e.target.value, 10);
                                if (next > 0) older(next);
                                close();
                            },
                        }),
                        h(
                            "button",
                            {
                                type: "button",
                                "aria-label": t("yearsMore"),
                                disabled: count >= MAX_YEARS,
                                onClick: () => older(count + 1),
                            },
                            svgNode(ICONS.plus)
                        )
                    )
                ),
                h("div", { key: "c", className: "tp-menu-title" }, t("periodInTitle")),
                h(
                    "div",
                    { key: "d", className: "tp-chips" },
                    ...yearsAdded(joined).map((one) =>
                        chip(
                            String(one),
                            year === one,
                            pick(() => onChange({ forgottenIn: one }))
                        )
                    )
                ),
            ];
        }
    );
}

// One choice from a list: [id, label, icon, count]
// more: a switch below the choices, { label, icon, on, onToggle }
export function PickMenu({
    className,
    icon,
    title,
    choices,
    value,
    bare,
    on,
    disabled,
    more,
    onChange,
}) {
    const [, label] = choices.find(([id]) => id === value);
    return h(
        Menu,
        { className, icon, label: bare ? `${title}: ${label}` : label, bare, on, disabled },
        (close) => [
            h("div", { key: "title", className: "tp-menu-title" }, title),
            ...choices.map(([id, text, mark, count]) =>
                h(
                    "button",
                    {
                        key: id,
                        type: "button",
                        className: "tp-menu-row",
                        "aria-pressed": id === value,
                        disabled: count === 0 && id !== value,
                        onClick: () => {
                            onChange(id);
                            close();
                        },
                    },
                    h("span", { className: "tp-face" }, svgNode(mark)),
                    h("span", null, text),
                    count === undefined ? null : h("small", null, count),
                    id === value ? svgNode(ICONS.check) : null
                )
            ),
            more
                ? h(
                      "button",
                      {
                          key: "more",
                          type: "button",
                          className: "tp-menu-row tp-menu-more",
                          "aria-pressed": more.on,
                          onClick: more.onToggle,
                      },
                      h("span", { className: "tp-face" }, svgNode(more.icon)),
                      h("span", null, more.label),
                      more.on ? svgNode(ICONS.check) : null
                  )
                : null,
        ]
    );
}

export const adderName = (id) =>
    ({ all: t("byAnyone"), others: t("byOthers"), me: t("byMe") })[id] ||
    t("byName", { name: people.get(id).name });

// value: "all", "others", "me", or the address of one person. joined: true shows
// the playlists of others, undefined means there are none.
export function AdderMenu({ value, choices, joined, disabled, onChange, onScope }) {
    const names = [adderName(value), joined ? t("scopeJoined") : null].filter(Boolean);
    return h(
        Menu,
        {
            className: "tp-by",
            icon: ICONS.people,
            label: names.join(" • "),
            bare: value === "all" && !joined, // nothing is filtered
            on: value !== choices[0] || Boolean(joined),
            disabled,
        },
        (close) => h(AdderChoices, { value, choices, joined, onChange, onScope, close })
    );
}

function AdderChoices({ value, choices, joined, onChange, onScope, close }) {
    const [asking, setAsking] = useState(false);
    const scope = (next) => {
        onScope(next);
        close();
    };
    if (asking) {
        return h(
            "div",
            { className: "tp-joined-ask", role: "alertdialog", "aria-label": t("joinedAsk") },
            h("p", null, svgNode(ICONS.people), h("span", null, t("joinedAsk"))),
            h(
                "div",
                null,
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-ghost tp-btn-xs",
                        autoFocus: true,
                        onClick: () => setAsking(false),
                    },
                    t("cancel")
                ),
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-primary tp-btn-xs",
                        onClick: () => scope(true),
                    },
                    t("joinedShow")
                )
            )
        );
    }
    const chip = (label, active, onClick) =>
        h("button", { type: "button", "aria-pressed": active, onClick }, label);
    return [
        joined === undefined
            ? null
            : h("div", { key: "title", className: "tp-menu-title" }, t("scopeTitle")),
        joined === undefined
            ? null
            : h(
                  "div",
                  { key: "scope", className: "tp-chips tp-scope" },
                  chip(t("scopeMine"), !joined, () => scope(false)),
                  chip(t("scopeJoined"), joined, () => (joined ? close() : setAsking(true)))
              ),
        ...choices.map((id) =>
            h(
                "button",
                {
                    key: id,
                    type: "button",
                    className: "tp-menu-row",
                    "aria-pressed": id === value,
                    onClick: () => {
                        onChange(id);
                        close();
                    },
                },
                id.includes(":")
                    ? h(Face, people.get(id))
                    : h("span", { className: "tp-face" }, svgNode(ICONS.people)),
                h("span", null, id.includes(":") ? people.get(id).name : adderName(id)),
                id === value ? svgNode(ICONS.check) : null
            )
        ),
    ];
}
