import { t } from "../i18n/index.js";
import { ICONS } from "../icons.js";
import { playlistIndex } from "../playlist-index/index.js";
import { getTrackMetadata } from "../playlist-index/track-details.js";
import { chunks } from "../spotify/liked.js";
import { getIdFromUri } from "../spotify/tracks.js";
import { svgNode } from "./parts.js";
import { h, React, useEffect, useRef, useState } from "./react.js";

// How many rows of a long list are drawn at once. More come while scrolling.
const SONGS_SHOWN = 100;

// Several tracks stand under one name: this opens the list of all of them.
function Songs({ uris, label }) {
    const [spot, setSpot] = useState(null);
    const [limit, setLimit] = useState(SONGS_SHOWN);
    const [, redraw] = useState(null);
    const buttonRef = useRef(null);
    const listRef = useRef(null);
    const nameOf = (uri) => playlistIndex.trackMeta.get(getIdFromUri(uri));

    function toggle() {
        if (spot) return setSpot(null);
        const panel = buttonRef.current.closest(".tp-panel");
        const main = buttonRef.current.closest(".tp-main");
        const [box, page, button] = [panel, main, buttonRef.current].map((el) =>
            el.getBoundingClientRect()
        );
        const room = page.bottom - button.bottom - 14;
        setLimit(SONGS_SHOWN);
        setSpot({
            panel,
            style: {
                left: `${page.left - box.left - panel.clientLeft + 8}px`,
                width: `${page.width - 16}px`,
                // Low on the page it opens upwards.
                ...(room > 150
                    ? { top: `${button.bottom - box.top + 6}px`, maxHeight: `${room}px` }
                    : {
                          bottom: `${box.bottom - button.top + 6}px`,
                          maxHeight: `${button.top - page.top - 14}px`,
                      }),
            },
        });
    }

    useEffect(() => {
        if (!spot) return;
        listRef.current.focus({ preventScroll: true });
        const onDown = (e) => {
            const inside = [buttonRef, listRef].some((ref) => ref.current?.contains(e.target));
            if (!inside) setSpot(null);
        };
        window.addEventListener("mousedown", onDown, true);
        return () => window.removeEventListener("mousedown", onDown, true);
    }, [spot]);

    // Tracks that are in none of your playlists are not in the index.
    const shown = spot ? uris.slice(0, limit) : [];
    const missing = shown.filter((uri) => !nameOf(uri)).join();
    useEffect(() => {
        if (!missing) return;
        let alive = true;
        (async () => {
            for (const part of chunks(missing.split(","), 5)) {
                const list = await Promise.all(part.map(getTrackMetadata));
                if (!alive) return;
                for (const meta of list) playlistIndex.trackMeta.set(meta.id, meta);
                redraw({});
            }
        })().catch(() => {});
        return () => {
            alive = false;
        };
    }, [missing]);

    const text = t("tracksFound", { count: uris.length });
    return h(
        React.Fragment,
        null,
        h(
            "button",
            {
                ref: buttonRef,
                type: "button",
                className: "tp-songs-more",
                "aria-haspopup": "dialog",
                "aria-expanded": Boolean(spot),
                title: text,
                "aria-label": text,
                onMouseDown: (e) => e.stopPropagation(),
                onClick: (e) => {
                    e.stopPropagation();
                    toggle();
                },
            },
            label ? h("span", null, label) : svgNode(ICONS.list),
            svgNode(ICONS.chevron)
        ),
        spot
            ? Spicetify.ReactDOM.createPortal(
                  h(
                      "div",
                      {
                          ref: listRef,
                          className: "tp-songs",
                          role: "dialog",
                          "aria-label": text,
                          tabIndex: -1,
                          style: spot.style,
                          onScroll: ({ currentTarget: el }) => {
                              const left = el.scrollHeight - el.scrollTop - el.clientHeight;
                              if (left < 400 && limit < uris.length) {
                                  setLimit(limit + SONGS_SHOWN);
                              }
                          },
                          onKeyDown: (e) => {
                              if (e.key !== "Escape") return;
                              e.stopPropagation(); // Only the list closes
                              setSpot(null);
                              buttonRef.current.focus();
                          },
                      },
                      h("div", { className: "tp-songs-count" }, text),
                      h(
                          "ol",
                          null,
                          shown.map((uri, i) => {
                              const meta = nameOf(uri);
                              return h(
                                  "li",
                                  { key: uri },
                                  h("span", { className: "tp-songs-at" }, i + 1),
                                  meta?.imageUrl
                                      ? h("img", {
                                            src: meta.imageUrl,
                                            alt: "",
                                            loading: "lazy",
                                        })
                                      : h("span", { className: "tp-songs-art" }, svgNode(ICONS.track)),
                                  h(
                                      "span",
                                      { className: "tp-songs-name" },
                                      h("b", { title: meta?.name }, meta?.name || "…"),
                                      h("small", null, meta?.artists)
                                  )
                              );
                          })
                      )
                  ),
                  spot.panel
              )
            : null
    );
}

// The name of a track. For several of them "+3" opens the whole list.
export const songsOf = (track) =>
    track?.uris?.length > 1
        ? h(Songs, { uris: track.uris, label: track.first ? `+${track.uris.length - 1}` : null })
        : null;
