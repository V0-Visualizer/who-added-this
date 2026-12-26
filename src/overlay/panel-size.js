import { npButtonEl } from "../in-spotify/now-playing.js";

export function loadSavedSize(storageKey, defaults) {
    try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (parsed && Number.isFinite(parsed.width) && Number.isFinite(parsed.height)) {
            return { width: parsed.width, height: parsed.height };
        }
    } catch {
        // ignore
    }
    return defaults;
}

export function savePanelSize(storageKey, size) {
    try {
        localStorage.setItem(
            storageKey,
            JSON.stringify({ width: Math.round(size.width), height: Math.round(size.height) })
        );
    } catch {
        // ignore
    }
}

export function getInitialPanelRect(size) {
    const margin = 14;
    if (npButtonEl && npButtonEl.isConnected) {
        const rect = npButtonEl.getBoundingClientRect();
        if (rect.width > 0 && rect.top > 0) {
            let left = rect.left - 18;
            left = Math.max(margin, Math.min(left, window.innerWidth - size.width - margin));
            let top = rect.top - size.height - 14;
            top = Math.max(margin, Math.min(top, window.innerHeight - size.height - margin));
            return { left: Math.round(left), top: Math.round(top) };
        }
    }
    return {
        left: 20,
        top: Math.max(margin, Math.round(window.innerHeight - size.height - 96)),
    };
}
