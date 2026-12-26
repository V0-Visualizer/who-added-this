import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { peopleLookup } from "../people-lookup.js";
import { formatDay, people } from "../people.js";
import { svgNode } from "./parts.js";
import { h, useEffect, useState } from "./react.js";

// Draws again when the name of someone who added a track arrives.
export function usePeople(uris) {
    const [version, setVersion] = useState(0);
    const key = [...new Set(uris)].join();
    useEffect(() => {
        const listener = () => setVersion((n) => n + 1);
        peopleLookup.listeners.add(listener);
        peopleLookup.want(key.split(","));
        return () => peopleLookup.listeners.delete(listener);
    }, [key]);
    return version;
}

// Only for tracks that someone else added: who it was, and when.
export function Adder({ entry }) {
    const { name, image } = people.get(entry.addedBy);
    const date = entry.addedAt ? formatDay(entry.addedAt) : null;
    const label = date ? t("addedByName", { name, date }) : name;
    return h(
        "span",
        { className: "tp-adder", title: label },
        h(Face, { name, image }),
        h("b", null, name),
        date ? h("span", { className: "tp-adder-date" }, date) : null
    );
}

export function Face({ name, image }) {
    return image
        ? h("img", { className: "tp-face", src: image, alt: "", draggable: false })
        : h(
              "span",
              { className: "tp-face", "aria-hidden": true },
              Array.from(name)[0]?.toLocaleUpperCase()
          );
}

export function SharedMark() {
    return h(
        "span",
        { className: "tps-shared", title: t("sharedMark"), "aria-label": t("sharedMark") },
        svgNode(ICONS.people)
    );
}

// Next to the slider, while a shared playlist is ticked.
export function SharedNote({ playlists }) {
    if (playlists.length === 0) return null;
    return h(
        "span",
        {
            className: "tp-shared-note",
            role: "status",
            title: playlists.map((pl) => pl.name).join(", "),
        },
        svgNode(ICONS.people),
        h("b", null, t("sharedNote"))
    );
}
