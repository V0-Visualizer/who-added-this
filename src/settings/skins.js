import { SKIN_STORAGE_KEY } from "../constants.js";

// Skin Management
export const SKIN_OPTIONS = [
    { id: "slice", labelKey: "skinSlice", descKey: "skinSliceDesc" },
    { id: "piano", labelKey: "skinPiano", descKey: "skinPianoDesc" },
    { id: "tactile", labelKey: "skinTactile", descKey: "skinTactileDesc" },
    { id: "glass", labelKey: "skinGlass", descKey: "skinGlassDesc" },
    { id: "native", labelKey: "skinNative", descKey: "skinNativeDesc" },
];
const VALID_SKINS = SKIN_OPTIONS.map((s) => s.id);

function loadSkin() {
    try {
        const val = localStorage.getItem(SKIN_STORAGE_KEY);
        return VALID_SKINS.includes(val) ? val : "slice";
    } catch {
        return "slice";
    }
}

export let activeSkin = loadSkin();
export const skinListeners = new Set();

export function setSkin(nextSkin) {
    activeSkin = VALID_SKINS.includes(nextSkin) ? nextSkin : "slice";
    try {
        localStorage.setItem(SKIN_STORAGE_KEY, activeSkin);
    } catch {
        // ignore
    }
    for (const fn of skinListeners) {
        try {
            fn(activeSkin);
        } catch {
            // ignore
        }
    }
}

export function getNextSkinOption(current = activeSkin) {
    const idx = SKIN_OPTIONS.findIndex((s) => s.id === current);
    return SKIN_OPTIONS[(idx + 1) % SKIN_OPTIONS.length];
}

export function cycleSkin() {
    setSkin(getNextSkinOption(activeSkin).id);
}
