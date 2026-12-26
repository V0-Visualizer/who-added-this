// User Preferences
const SPOTIFY_TOKENS = {
    ink: "#ffffff",
    dim: "#b3b3b3",
    lit: "#1ed760",
    "on-lit": "#000000",
    on: "#000000",
    "on-active": "#121212",
    active: "#ffffff",
    keep: "#ffffff",
    card: "#ffffff",
    "on-card": "#121212",
};

// Styles. Skins only set tokens; components read them.
// The accent (--tp-cut) always means "leaving", --tp-keep "coming back".
// Most share one lightness, so the cream text reads equally well on each. `tokens`
// replaces the defaults that do not suit a color. A green remove button also needs an
// undo button (`keep`) that is not green.
// The names are in TRANSLATIONS.accentNames, in this order.
export const ACCENTS = [
    // Spotify's own black, greys and green: flat, and with the sunken grooves
    {
        id: "spotify",
        bg: "#121212",
        deep: "#313131",
        bright: "#1ed760",
        swatch: "linear-gradient(to top, #1ed760 30%, #3a3a3a 30%)",
        tokens: { ...SPOTIFY_TOKENS, groove: "none", well: "none" },
    },
    {
        id: "spotify-sunken",
        bg: "#181818",
        deep: "#0a0a0a",
        bright: "#1ed760",
        swatch: "linear-gradient(to top, #1ed760 30%, #000000 30%)",
        tokens: {
            ...SPOTIFY_TOKENS,
            groove: "inset 0 1px 3px rgba(0, 0, 0, 0.9), 0 1px 0 rgba(255, 255, 255, 0.09)",
            well: "inset 0 2px 6px rgba(0, 0, 0, 0.9), 0 1px 0 rgba(255, 255, 255, 0.1)",
        },
    },
    { id: "red", bg: "#a52c1d", deep: "#7d1c11", bright: "#db2f1a" },
    { id: "orange", bg: "#984501", deep: "#6f3101", bright: "#bb5600" },
    { id: "amber", bg: "#835a03", deep: "#604100", bright: "#976900" },
    // Spotify's green is too light for cream text.
    {
        id: "green",
        bg: "#1db954",
        deep: "#189f48",
        bright: "#1ed760",
        tokens: {
            ink: "#06180c",
            on: "#06180c",
            "on-lit": "#1ed760",
            "on-active": "#06180c",
            active: "#ffffff",
            keep: "#f6f4f2",
            card: "#ffffff",
            "on-card": "#06180c",
            cup: "#06180c",
            trail: "#0c3a1c",
            "lit-hover": "#0b2a15",
        },
    },
    {
        id: "teal",
        bg: "#026565",
        deep: "#004747",
        bright: "#027f7f",
        tokens: { keep: "#f6f4f2" },
    },
    { id: "blue", bg: "#1a57a1", deep: "#0b3c75", bright: "#2071d2" },
    { id: "indigo", bg: "#4d3fae", deep: "#35287f", bright: "#6c58f2" },
    { id: "purple", bg: "#782f8d", deep: "#551c65", bright: "#a843c4" },
    { id: "pink", bg: "#9f2054", deep: "#74103a", bright: "#d3286e" },
    { id: "graphite", bg: "#413c3a", deep: "#272322", bright: "#6a615e" },
];
export const DEFAULT_ACCENT = "spotify";
