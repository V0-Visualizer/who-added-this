# Contributing to Who Added This?!

Bug reports, translations, ideas, and small fixes are welcome. For a larger change to the panel or to how tracks are removed, open an issue first so we can agree on what it should do.

## Report a bug or suggest a change

Use the [issue templates](https://github.com/V0-Visualizer/who-added-this/issues/new/choose). Screenshots help, but crop or hide account details and private playlist names.

## Try your changes in Spotify

1. Fork and clone the repo. Create a branch from `main`.
2. Make your change in `who-added-this.js`. There is no build step.
3. Run `./install.sh` or `install.ps1` to copy the file and apply it. Repeat after each edit.

Removing tracks changes your real playlists, so test with a throwaway playlist.

## Check the change

Run the unit tests from the repo root with Node.js 22 or newer:

```sh
node --test
```

The browser smoke test runs the extension against a mock Spotify page. Install its packages without adding them to the repo:

```sh
npm install --no-save --package-lock=false playwright react@18 react-dom@18
npx playwright install chromium
node scripts/smoke.cjs
```

For changes to removing or restoring, also test in Spotify Desktop: a track saved twice in one playlist, a playlist inside a folder, Liked Songs, and Undo from both the result screen and the history. Check that the track returns to its old place.

## Conventions

- Text lives in `TRANSLATIONS`. A new string needs all 11 languages, and the tests check this.
- A new version gets an entry in `CHANGELOG`. Users see it after the update, so write what changes for them. The tests check that it is there.
- Skins only set the `--tp-*` color tokens. Components read the tokens.
- In the list skins, the accent color means a track is leaving and `--tp-keep` means it is coming back. Slice has its own layout and uses the accent and, for most colors, one cream.
- Accent colors live in `ACCENTS`. Mix other shades from `--tpa-bg`, `--tpa-deep` and `--tpa-bright` instead of writing them out.

The covers and banners are drawn by the HTML files in `artwork/`. The panel recording and screenshots show the mock page, not a real account.

## Open a pull request

Open the PR against `main`. Describe what changed, why, and how you verified it. A before-and-after screenshot is useful for visual changes. Do not commit credentials or personal data.
