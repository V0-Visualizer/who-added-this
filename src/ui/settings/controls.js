import { t } from "../../i18n/index.js";
import { ICONS } from "../../icons.js";
import { SHORTCUT_PREFS, shortcutOf } from "../../keyboard.js";
import { updatePrefs, userPrefs } from "../../settings/prefs.js";
import { Keys, shortcutKeys } from "../news-and-guide.js";
import { Info, svgNode } from "../parts.js";
import { h, useEffect, useRef, useState } from "../react.js";

export function Switch({ on, title, desc, onChange }) {
    return h(
        "button",
        {
            type: "button",
            className: "tp-setting",
            role: "switch",
            "aria-checked": on,
            "aria-description": desc,
            onClick: () => onChange(!on),
        },
        h(
            "span",
            { className: "tp-toggle-title" },
            title,
            h(Info, { text: desc, inButton: true })
        ),
        h("span", { className: `tp-switch${on ? " tp-switch-on" : ""}` })
    );
}

// The first option has a row of its own, the others share two columns.
export function Select({ label, value, options, onChange }) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const buttonRef = useRef(null);
    const items = () => Array.from(rootRef.current.querySelectorAll('[role="option"]'));

    useEffect(() => {
        if (!open) return;
        const chosen = rootRef.current.querySelector('[aria-selected="true"]');
        chosen?.focus({ preventScroll: true });
        rootRef.current.lastElementChild.scrollIntoView({ block: "nearest" });
        const onDown = (e) => {
            if (!rootRef.current.contains(e.target)) setOpen(false);
        };
        window.addEventListener("mousedown", onDown, true);
        return () => window.removeEventListener("mousedown", onDown, true);
    }, [open]);

    function close() {
        setOpen(false);
        buttonRef.current.focus({ preventScroll: true });
    }

    function onKeyDown(e) {
        if (!open) return;
        const all = items();
        const at = all.indexOf(document.activeElement);
        const to = {
            ArrowDown: at === 0 ? 1 : at + 2,
            ArrowUp: at <= 2 ? 0 : at - 2,
            ArrowRight: at + 1,
            ArrowLeft: at - 1,
            Home: 0,
            End: all.length - 1,
        }[e.key];
        if (e.key === "Tab") setOpen(false);
        if (to === undefined && e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation(); // Escape must not close the panel too
        if (e.key === "Escape") close();
        else all[Math.max(0, Math.min(all.length - 1, to))].focus();
    }

    return h(
        "div",
        { className: `tp-select${open ? " tp-select-open" : ""}`, ref: rootRef, onKeyDown },
        h(
            "button",
            {
                ref: buttonRef,
                type: "button",
                className: "tp-select-button",
                "aria-haspopup": "listbox",
                "aria-expanded": open,
                "aria-label": label,
                onClick: () => setOpen(!open),
            },
            options.find(([id]) => id === value)[1],
            svgNode(ICONS.chevron)
        ),
        open
            ? h(
                  "div",
                  { className: "tp-select-list", role: "listbox", "aria-label": label },
                  ...options.map(([id, name]) =>
                      h(
                          "button",
                          {
                              key: id,
                              type: "button",
                              role: "option",
                              lang: id || undefined,
                              tabIndex: -1,
                              "aria-selected": id === value,
                              onClick: () => {
                                  close();
                                  if (id !== value) onChange(id);
                              },
                          },
                          h("span", null, name),
                          id === value ? svgNode(ICONS.check) : null
                      )
                  )
              )
            : null
    );
}

// A few choices as cards. options: [id, text, icons]: what happens, in its order. A null
// between two icons means that the second one takes another click.
export function Choices({ label, value, options, onChange }) {
    return h(
        "div",
        { className: "tp-choices", role: "radiogroup", "aria-label": label },
        ...options.map(([id, text, icons]) =>
            h(
                "button",
                {
                    key: id,
                    type: "button",
                    role: "radio",
                    className: "tp-choice",
                    "aria-checked": id === value,
                    onClick: () => onChange(id),
                },
                h(
                    "span",
                    { className: "tp-choice-icons", "aria-hidden": true },
                    ...icons.map((icon) =>
                        icon
                            ? h("span", { className: "tp-face" }, svgNode(icon))
                            : h("i", null, svgNode(ICONS.chevron))
                    )
                ),
                h("span", { className: "tp-choice-name" }, text)
            )
        )
    );
}

export function ShortcutSetting({ pref, label, desc, value }) {
    const [listening, setListening] = useState(false);
    function onKeyDown(e) {
        if (!listening) return;
        if (e.key === "Tab") return;
        e.preventDefault();
        e.stopPropagation();
        const shortcut = e.key === "Backspace" ? "" : shortcutOf(e.nativeEvent);
        if (e.key !== "Escape") {
            if (shortcut === null) return; // wait for a usable key
            // One key does one thing.
            const freed = SHORTCUT_PREFS.filter((name) => userPrefs[name] === shortcut);
            updatePrefs({
                ...Object.fromEntries(freed.map((name) => [name, ""])),
                [pref]: shortcut,
            });
        }
        setListening(false);
    }

    return h(
        "button",
        {
            type: "button",
            className: "tp-setting",
            onClick: (e) => {
                e.currentTarget.focus();
                setListening(!listening);
            },
            "aria-description": desc,
            onKeyDown,
            onBlur: () => setListening(false),
        },
        h(
            "span",
            null,
            h(
                "span",
                { className: "tp-toggle-title" },
                label,
                h(Info, { text: desc, inButton: true })
            ),
            listening ? h("span", { className: "tp-toggle-desc" }, t("shortcutHint")) : null
        ),
        h(Keys, { keys: listening ? ["…"] : shortcutKeys(value), waiting: listening })
    );
}
