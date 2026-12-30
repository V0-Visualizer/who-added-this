import { npButtonEl } from "../in-spotify/now-playing.js";
import { onPanelKey, togglePower } from "../keyboard.js";
import { closeOverlay, finishOverlay, overlayState, setOverlayListener } from "../overlay/state.js";
import { prefsListeners, userPrefs } from "../settings/prefs.js";
import { activeSkin, skinListeners } from "../settings/skins.js";
import { Guard } from "./guard.js";
import { PowerBar } from "./power-bar.js";
import { h, loadReact, useEffect, useRef, useState } from "./react.js";
import { UnifiedWindow } from "./unified-window.js";

function OverlayApp() {
    const [state, setState] = useState(overlayState);
    const [skin, setSkinState] = useState(activeSkin);
    const [prefs, setPrefsState] = useState(userPrefs);
    const containerRef = useRef(null);
    const interactingRef = useRef(false);

    useEffect(() => {
        setOverlayListener(setState);
        skinListeners.add(setSkinState);
        prefsListeners.add(setPrefsState);
        return () => {
            setOverlayListener(null);
            skinListeners.delete(setSkinState);
            prefsListeners.delete(setPrefsState);
        };
    }, []);

    useEffect(() => {
        if (!state.open) return;

        const onKeyDown = (e) => {
            if (e.key === "Escape") closeOverlay();
        };
        // Before Spotify, which has its own use for some of them.
        const onKey = (e) =>
            onPanelKey(e, containerRef.current?.querySelector(".tp-panel"));
        const onMouseDown = (e) => {
            if (interactingRef.current) return;
            if (
                containerRef.current &&
                !containerRef.current.contains(e.target) &&
                !(npButtonEl && npButtonEl.contains(e.target))
            ) {
                closeOverlay();
            }
        };

        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("keydown", onKey, true);
        const timer = setTimeout(() => {
            window.addEventListener("mousedown", onMouseDown);
        }, 0);

        return () => {
            clearTimeout(timer);
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keydown", onKey, true);
            window.removeEventListener("mousedown", onMouseDown);
        };
    }, [state.open]);

    const there = state.open || Boolean(state.resting);
    if (!there && !state.power) return null;

    return h(
        "div",
        { ref: containerRef },
        there
            ? h(
                  Guard,
                  { key: `panel-${state.session}`, name: "Panel", onClose: finishOverlay },
                  h(UnifiedWindow, {
                      // The layouts have their own sizes.
                      key: skin === "slice" ? "slice" : "classic",
                      state,
                      skin,
                      prefs,
                      interactingRef,
                  })
              )
            : null,
        state.power
            ? h(
                  Guard,
                  { key: "power", name: "Search bar", onClose: () => togglePower(false) },
                  h(PowerBar, { skin, prefs })
              )
            : null
    );
}

// Spotify's React has to be there before anything is drawn.
export function createOverlayApp() {
    loadReact();
    return OverlayApp;
}
