// Icons. The mark is three playlists with the same track cut out of each.
const MARK_PATH =
    "M2.5 1.75H10L8.8 4.75H2.5a1.5 1.5 0 0 1 0-3zM12.4 1.75h1.1a1.5 1.5 0 0 1 0 3h-2.3z" +
    "M2.5 6.5h5.6L6.9 9.5H2.5a1.5 1.5 0 0 1 0-3zM10.5 6.5h3a1.5 1.5 0 0 1 0 3H9.3z" +
    "M2.5 11.25h3.7L5 14.25H2.5a1.5 1.5 0 0 1 0-3zM8.6 11.25h4.9a1.5 1.5 0 0 1 0 3H7.4z";

function markIcon(size) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="${MARK_PATH}"/></svg>`;
}

function lineIcon(size, body) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

// The V0 Visualizer mark and a few of its cards, for the Easter egg.
export const V0_PATH =
    "M219.9 65.2C223.1 69.4 225.3 74.3 226.9 79.5C228.6 85 229.6 90.6 229.9 96.3C230.3 102.5 230 " +
    "108.6 229 114.7C228.1 120.8 226.5 126.7 224.4 132.5C222.2 138.4 219.5 144 216.2 149.4C212.9 " +
    "154.9 209.1 160.1 204.9 164.9C200.9 169.6 196.6 174 191.9 178C187 182.1 181.7 185.7 176.1 18" +
    "8.9C170.6 192.2 164.9 195.1 158.9 197.4C153.2 199.7 147.3 201.4 141.2 202.5C135.4 203.5 129." +
    "6 203.9 123.7 203.5C118.1 203.1 112.6 202 107.3 200C102.2 198.1 97.4 195.4 93.2 192C88.8 188" +
    ".5 85 184.3 81.8 179.7C78.3 174.6 75.5 168.9 72.7 163.3C69.8 157.2 67 151.2 63.6 145.4C60.5 " +
    "140.2 57 135.2 52.7 131.2C48.6 127.4 43.9 124.5 39.1 121.4C35.2 118.8 31.4 116 28.9 112.1C27" +
    " 109.1 25.9 105.3 26.1 101.7C26.2 98 27.6 94.4 29.9 91.5C32.2 88.5 35.4 86.2 39 84.9C43 83.5" +
    " 47.4 83.3 51.5 84.2C55.8 85 59.7 87.1 63.1 89.9C66.7 92.8 69.6 96.5 71.8 100.6C74.5 105.6 7" +
    "6.2 111.2 77.3 116.8C78.6 123.4 79.3 129.9 80 136.7C80.5 141.5 81 146.4 83.8 150.4C85.2 152." +
    "5 87.3 154.4 89.6 155C92.4 155.7 95.5 154.6 98.2 153.2C103 150.7 106.7 147.1 110.1 143.2C114" +
    ".2 138.6 117.9 133.5 121.4 128.2C125.2 122.2 128.7 116.1 132.3 109.9C135.9 103.7 139.8 97.5 " +
    "143.5 91.4C147.2 85.5 150.8 79.6 154.8 73.8C158 69.4 161.5 65 165.8 61.8C170.1 58.6 175.3 56" +
    ".5 180.6 54.9C185.4 53.3 190.4 52.2 195.4 52.4C200.1 52.5 204.9 53.8 209.1 56C213.3 58.2 217" +
    " 61.4 219.9 65.2ZM156.1 107C152.6 111.5 149.6 116.2 146.8 121.2C144.1 126.1 141.7 131.2 139." +
    "7 136.5C137.7 141.8 136.1 147.2 134.9 152.6C133.9 157.9 133.3 163.3 133 168.8C132.9 173.1 13" +
    "2.9 177.5 134.8 181.6C135.9 183.9 137.5 186.2 139.7 187.1C142.2 188.2 145.5 187.6 148.4 186." +
    "5C153.2 184.8 157 181.9 160.7 178.9C164.8 175.4 168.8 171.6 172.3 167.4C175.9 163.1 179.1 15" +
    "8.5 182 153.7C185 148.9 187.6 143.8 189.8 138.5C192 133.5 193.8 128.4 195.1 123.1C196.3 118 " +
    "197 112.7 196.9 107.4C196.8 103.3 196.3 99.2 194.3 95.6C192.9 92.9 190.6 90.5 187.9 89.4C185" +
    " 88.2 181.6 88.5 178.4 89.3C174.1 90.5 170.3 92.8 166.9 95.5C162.8 98.8 159.3 102.8 156.1 10" +
    "7Z";
// From the series Running Wild in Wilderness, as printed on the back of each card.
export const V0_CARDS = [
    { id: "overtone", name: "Overtone", number: "01", rarity: "Mythic", print: "Holo" },
    { id: "ghost-note", name: "Ghost Note", number: "11", rarity: "Rare", print: "Live" },
    { id: "red-crown", name: "Red Crown", number: "24", rarity: "Common", print: "Foil" },
    { id: "black-hole", name: "Black Hole", number: "07", rarity: "Epic", print: "Live" },
    { id: "moonwake", name: "Moonwake", number: "22", rarity: "Uncommon", print: "Live" },
    { id: "petal-waltz", name: "Petal Waltz", number: "15", rarity: "Rare", print: "Holo" },
];

export const ICONS = {
    logo: markIcon(16),
    slide: `<svg class="tp-icon-slide" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l5 5-5 5M12 6l5 5-5 5"/></svg>`,
    logoLarge: markIcon(26),
    emptyHistory: lineIcon(
        38,
        `<path d="M2.6 5.6A6 6 0 1 1 2 8.4"/><path d="M2.2 2.6v3.2h3.2"/><path d="M8 5v3.2l2.2 1.4"/>`
    ),
    emptySearch: lineIcon(
        38,
        `<circle cx="7" cy="7" r="4.75"/><path d="M10.6 10.6 14 14M5.4 5.4l3.2 3.2M8.6 5.4 5.4 8.6"/>`
    ),
    emptyTrack: lineIcon(
        38,
        `<circle cx="5" cy="12" r="2.25"/><path d="M7.25 12V7.4M7.25 4.4V2.5l5.5 2v3M2 2l12 12"/>`
    ),
    out: lineIcon(14, `<path d="M5.5 10.5l5-5M6.25 5.25h4.5v4.5"/>`),
    info: lineIcon(13, `<circle cx="8" cy="8" r="6.25"/><path d="M8 7.5v3.6M8 4.9v.1"/>`),
    stats: lineIcon(16, `<path d="M3.25 13V9M8 13V3M12.75 13V6.5"/>`),
    playFull: `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 2.9a.8.8 0 0 1 1.2-.7l7.6 5.1a.85.85 0 0 1 0 1.4l-7.6 5.1a.8.8 0 0 1-1.2-.7z"/></svg>`,
    pauseFull: `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.5" width="3.2" height="11" rx="1"/><rect x="9.3" y="2.5" width="3.2" height="11" rx="1"/></svg>`,
    // Playlists behind each other. Solid, to stand next to a number.
    stack: `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="4" y="1.5" width="8" height="1.7" rx=".85"/><rect x="2.75" y="4.3" width="10.5" height="1.7" rx=".85"/><rect x="1.5" y="7.1" width="13" height="7.4" rx="2"/></svg>`,
    crown: lineIcon(16, `<path d="M2.25 4.75 5 7.5l3-4.75 3 4.75 2.75-2.75-1.25 6.5h-9zM3.5 13.75h9"/>`),
    filter: lineIcon(16, `<path d="M2.25 4h11.5M4.5 8h7M6.75 12h2.5"/>`),
    sort: lineIcon(16, `<path d="M5 3v10M2.5 10.5 5 13l2.5-2.5M11 13V3M8.5 5.5 11 3l2.5 2.5"/>`),
    library: lineIcon(16, `<path d="M3 2.75v10.5M6.5 2.75v10.5M9.75 3.1l3.4 9.9"/>`),
    note: lineIcon(
        12,
        `<circle cx="4.75" cy="12" r="1.9"/><path d="M6.65 12V3.2l6-1.2v8.4"/><circle cx="10.75" cy="10.6" r="1.9"/>`
    ),
    grid: lineIcon(
        15,
        `<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>`
    ),
    list: lineIcon(15, `<path d="M2.5 4h11M2.5 8h11M2.5 12h11"/>`),
    play: lineIcon(12, `<path d="M4.5 2.8v10.4L13 8z"/>`),
    grip: lineIcon(
        16,
        `<path stroke-width="2.4" stroke-linecap="round" d="M5.5 3.5v.01M10.5 3.5v.01M5.5 8v.01M10.5 8v.01M5.5 12.5v.01M10.5 12.5v.01"/>`
    ),
    people: lineIcon(
        16,
        '<circle cx="6" cy="5.5" r="2.5"/><path d="M1.75 13.25c.3-2.6 2-4 4.25-4s3.95 1.4 4.25 4M10.75 3.2a2.5 2.5 0 0 1 0 4.6M12 9.6c1.35.55 2.1 1.8 2.3 3.65"/>'
    ),
    versions: lineIcon(
        16,
        '<circle cx="6" cy="8" r="4"/><path d="M8.6 3.9a4.6 4.6 0 0 1 0 8.2M11.4 3.5a5.6 5.6 0 0 1 0 9"/>'
    ),
    blocked: lineIcon(16, '<circle cx="8" cy="8" r="5.75"/><path d="M4 4l8 8"/>'),
    clock: lineIcon(16, '<circle cx="8" cy="8" r="5.75"/><path d="M8 4.75V8l2.25 1.5"/>'),
    compare: lineIcon(
        16,
        '<circle cx="5.9" cy="8" r="4.1"/><circle cx="10.1" cy="8" r="4.1"/>'
    ),
    news: lineIcon(
        16,
        '<path d="M8 2.2 9.4 6l3.9 1.4-3.9 1.4L8 12.6 6.6 8.8 2.7 7.4 6.6 6z"/><path d="M13 11.3v2.6M11.7 12.6h2.6"/>'
    ),
    broom: lineIcon(
        16,
        '<path d="M13.3 2.7 8.9 7.1M6.4 6.2l3.4 3.4M6.4 6.2C4.6 7 3.2 8.6 2.5 11l2.5 2.5c2.4-.7 4-2.1 4.8-3.9"/>'
    ),
    message: lineIcon(16, '<path d="M2.5 3h11v8H7.2L4.5 13.4V11h-2z"/><path d="M5.3 6h5.4M5.3 8.3h3.4"/>'),
    shield: lineIcon(
        16,
        '<path d="M8 1.9 13 3.7v4c0 3.1-2 5.3-5 6.4-3-1.1-5-3.3-5-6.4v-4z"/><path d="M5.8 7.9l1.6 1.6 2.9-3"/>'
    ),
    plus: lineIcon(16, '<path d="M8 3.5v9M3.5 8h9"/>'),
    swap: lineIcon(16, '<path d="M5 2.5v11M2.5 11 5 13.5 7.5 11M11 13.5v-11M8.5 5 11 2.5 13.5 5"/>'),
    move: lineIcon(
        16,
        '<path d="M2.5 4.5h6M2.5 8h4M2.5 11.5h6M9.5 8h4.25M11.5 5.5 14 8l-2.5 2.5"/>'
    ),
    copies: lineIcon(
        16,
        '<rect x="5.5" y="5.5" width="8" height="8" rx="1.75"/><path d="M2.5 10.25v-6A1.75 1.75 0 0 1 4.25 2.5h6"/>'
    ),
    trash: lineIcon(
        24,
        `<path d="M2.75 4.25h10.5M6 4.25v-1.5h4v1.5M4 4.25l.6 9h6.8l.6-9M6.75 7v3.75M9.25 7v3.75"/>`
    ),
    lockOpen: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><rect x="1.75" y="7" width="8.5" height="7" rx="1.75"/><path d="M8 7V4.75a2.75 2.75 0 0 1 5.5 0v1.5"/></svg>`,
    lockClosed: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="7" width="10" height="7.25" rx="1.75" fill="currentColor"/><path d="M5.25 7V4.75a2.75 2.75 0 0 1 5.5 0V7"/></svg>`,
    // Left out, and counted again
    eyeOff: lineIcon(
        16,
        '<path d="M6.3 4a6.6 6.6 0 0 1 1.7-.2c3 0 5 2 6 4.2a8.6 8.6 0 0 1-1.7 2.4M9.9 11.8c-.6.2-1.2.4-1.9.4-3 0-5-2-6-4.2a8.6 8.6 0 0 1 2.4-3"/><path d="M6.6 6.7a1.9 1.9 0 0 0 2.7 2.7M2.6 2.6l10.8 10.8"/>'
    ),
    eye: lineIcon(
        16,
        '<path d="M2 8c1-2.2 3-4.2 6-4.2s5 2 6 4.2c-1 2.2-3 4.2-6 4.2S3 10.2 2 8z"/><circle cx="8" cy="8" r="1.9"/>'
    ),
    open: lineIcon(16, `<path d="M6 3.5H3.5v9h9V10M9 2.5h4.5V7M13.5 2.5 7.5 8.5"/>`),
    v0: `<svg width="34" height="34" viewBox="0 0 256 256" fill="currentColor" role="img" aria-label="V0 Visualizer"><path d="${V0_PATH}"/></svg>`,
    // The app icon of V0 Visualizer
    v0Tile: `<svg viewBox="0 0 192 192"><defs><linearGradient id="tp-v0-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#74a291"/><stop offset=".5" stop-color="#1f5342"/><stop offset="1" stop-color="#14382c"/></linearGradient></defs><rect width="192" height="192" rx="44" fill="url(#tp-v0-tile)"/><svg x="47" y="60" width="98" height="72" viewBox="26.1 52.4 204.0 151.3"><path d="${V0_PATH}" fill="#f3eee4"/></svg></svg>`,
    done: lineIcon(18, `<path d="M3 8.5l3.4 3.4L13 4.8"/>`),
    back: lineIcon(
        18,
        `<path d="M5.5 2.5 2.5 5.5l3 3"/><path d="M2.5 5.5h7a4 4 0 0 1 0 8H6"/>`
    ),
    warning: lineIcon(18, `<path d="M8 2.2 14.3 13.3H1.7zM8 6.5v3M8 11.4v.1"/>`),
    bin: `<svg width="62" height="73" viewBox="0 0 88 104" aria-hidden="true"><path d="M17 31h54l-4.6 58a8 8 0 0 1-8 7.4H29.6a8 8 0 0 1-8-7.4z" fill="var(--tp-ink)"/><path d="M34 46l1.7 34M44 46v34M54 46l-1.7 34" fill="none" stroke="var(--tp-bg)" stroke-width="4" stroke-linecap="round"/></svg>`,
    lid: `<svg width="62" height="73" viewBox="0 0 88 104" overflow="visible" aria-hidden="true"><g><path d="M35 17v-3a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v3" fill="none" stroke="var(--tp-ink)" stroke-width="5"/><rect x="11" y="16" width="66" height="10" rx="5" fill="var(--tp-ink)"/></g></svg>`,
    purge: markIcon(14),
    menu: markIcon(16),
    spinner: `<svg class="tp-spin" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="6" stroke="currentColor" stroke-opacity="0.25" stroke-width="2"/>
            <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>`,
    track: lineIcon(16, `<circle cx="5" cy="12" r="2.25"/><path d="M7.25 12V2.5l5.5 2v3"/>`),
    history: lineIcon(
        16,
        `<path d="M2.6 5.6A6 6 0 1 1 2 8.4"/><path d="M2.2 2.6v3.2h3.2"/><path d="M8 5v3.2l2.2 1.4"/>`
    ),
    refresh: lineIcon(
        16,
        `<path d="M13.6 6.4A6 6 0 0 0 2.9 5"/><path d="M2.4 9.6A6 6 0 0 0 13.1 11"/><path d="M2.6 2.2V5h2.8"/><path d="M13.4 13.8V11h-2.8"/>`
    ),
    settings: lineIcon(
        16,
        `<path d="M2 4.75h6M12.5 4.75H14M2 11.25h1.5M8 11.25h6"/><circle cx="10.25" cy="4.75" r="2"/><circle cx="5.75" cy="11.25" r="2"/>`
    ),
    skin: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.5a3.5 3.5 0 0 1 0 7z" fill="currentColor"/></svg>`,
    close: lineIcon(14, `<path d="M4 4l8 8M12 4l-8 8"/>`),
    heart: `<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 14.2 2.3 8.4a3.7 3.7 0 0 1 0-5.2 3.6 3.6 0 0 1 5.1 0l.6.6.6-.6a3.6 3.6 0 0 1 5.1 0 3.7 3.7 0 0 1 0 5.2z"/>
        </svg>`,
    playlist: lineIcon(14, `<path d="M2.5 4h11M2.5 8h11M2.5 12h6"/>`),
    minus: `<svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M3.5 8h9"/></svg>`,
    chevron: `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>`,
    check: `<svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.4 3.4L13 4.8"/></svg>`,
    search: lineIcon(14, `<circle cx="7" cy="7" r="4.75"/><path d="M10.6 10.6 14 14"/>`),
    undo: lineIcon(
        13,
        `<path d="M5.5 2.5 2.5 5.5l3 3"/><path d="M2.5 5.5h7a4 4 0 0 1 0 8H6"/>`
    ),
    undoLarge: lineIcon(
        26,
        `<path d="M5.5 2.5 2.5 5.5l3 3"/><path d="M2.5 5.5h7a4 4 0 0 1 0 8H6"/>`
    ),
    download: lineIcon(13, `<path d="M8 2v7.5M4.8 6.6 8 9.8l3.2-3.2M2.5 13.5h11"/>`),
    upload: lineIcon(13, `<path d="M8 10V2.6M4.8 5.7 8 2.5l3.2 3.2M2.5 13.5h11"/>`),
    // The keys of a Mac. As letters they are thin and sit at different heights.
    keyControl: lineIcon(13, `<path d="M3 10.25 8 5.25l5 5"/>`),
    keyOption: lineIcon(13, `<path d="M2 3.75h3.5l5 8.5H14M10 3.75h4"/>`),
    keyShift: lineIcon(13, `<path d="M8 2.25 2.5 8h2.75v5.25h5.5V8h2.75z"/>`),
    keyCommand: lineIcon(
        13,
        `<path d="M6 6V4.1A1.9 1.9 0 1 0 4.1 6h7.8A1.9 1.9 0 1 0 10 4.1v7.8a1.9 1.9 0 1 0 1.9-1.9H4.1A1.9 1.9 0 1 0 6 11.9z"/>`
    ),
    keyDelete: lineIcon(
        14,
        `<path d="M5.5 3.25h8.25v9.5H5.5L1.75 8zM7.9 6.25l3.5 3.5M11.4 6.25l-3.5 3.5"/>`
    ),
    support: lineIcon(
        16,
        `<path d="M2.5 6h9v4a3.5 3.5 0 0 1-3.5 3.5H6A3.5 3.5 0 0 1 2.5 10z"/><path d="M11.5 7h.75a1.75 1.75 0 0 1 0 3.5h-.8"/><path d="M5.5 1.75v1.5M8.5 1.75v1.5"/>`
    ),
};
