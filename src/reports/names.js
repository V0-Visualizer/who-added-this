// Functions that list the names to take out. The modules that know names add theirs.
export const nameSources = new Set();

// Takes out what says something about the person: names, IDs, addresses, folders.
export function withoutNames(text, name) {
    let plain = String(text)
        // Up to the end of the path: folders can have spaces in their names.
        .replace(/(?:[a-z]:)?[/\\]+(?:Users|home)[/\\](?:(?!: )[^"'\n)<>|])*/gi, "…")
        .replace(/spotify:(\w+):[^\s"',)<]+/g, "spotify:$1:…")
        .replace(/https?:\/\/([^\s/"',)]+)[^\s"',)]*/g, "https://$1/…")
        .replace(/[^\s@"'<]+@[^\s@"'>]+/g, "…")
        .replace(/\b[A-Za-z0-9]{22}\b/g, "…");
    const names = [name];
    for (const list of nameSources) names.push(...list());
    // The longest first, in case one is a part of another.
    const found = names.filter((item) => item && plain.includes(item));
    for (const item of found.sort((a, b) => b.length - a.length)) {
        const safe = item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // A short one would also hit normal words, so it only counts in quotes.
        const pattern =
            item.length < 3
                ? `(?<=["'“‘«])${safe}(?=["'”’»])`
                : `(?<![\\p{L}\\p{N}])${safe}(?![\\p{L}\\p{N}])`;
        plain = plain.replace(new RegExp(pattern, "gu"), "…");
    }
    // Words in quotes are most likely a title. Code in quotes has no spaces.
    return plain.replace(
        /(["“«])([^"“”«»\n]*)(["”»])|(?<![\p{L}\p{N}])(['‘])([^'‘’\n]*)(['’])(?![\p{L}\p{N}])/gu,
        (all, a, one, b, c, two, d) =>
            /\s|[^\x20-\x7e]/.test(one ?? two) ? `${a || c}…${b || d}` : all
    );
}
