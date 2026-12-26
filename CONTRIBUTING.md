# Contributing to Who Added This?!

Bug reports, translations, ideas, and small fixes are welcome. For a larger change to the panel or to how tracks are removed, open an issue first so we can agree on what it should do.

## Report a bug or suggest a change

Use the [issue templates](https://github.com/V0-Visualizer/who-added-this/issues/new/choose). Screenshots help, but crop or hide account details and private playlist names.

## Try your changes in Spotify

1. Fork and clone the repo. Create a branch from `main`.
2. Run `npm install` once. You need Node.js 22 or newer.
3. Make your change in `src/`. Don't edit `who-added-this.js`: it is made from `src/`.
4. Run `npm run build`, then `./install.sh` or `install.ps1` to copy the file and apply it. Repeat after each edit.
5. Commit `who-added-this.js` together with `src/`. Marketplace loads that file from the repo.

Removing tracks changes your real playlists, so test with a throwaway playlist.

## Check the change

Run the unit tests from the repo root. They also check that `who-added-this.js` matches `src/`:

```sh
npm test
```

The browser smoke test runs the extension against a mock Spotify page. It needs a browser of its own once:

```sh
npx playwright install chromium
npm run test:browser
```

Both also run on GitHub for every pull request.

For changes to removing or restoring, also test in Spotify Desktop: a track saved twice in one playlist, a playlist inside a folder, Liked Songs, and Undo from both the result screen and the history. Check that the track returns to its old place.

## Where things are

| Folder | What is in it |
|---|---|
| `src/start.js` | Waits for Spotify, then starts everything |
| `src/i18n/` | The texts, one file for each language |
| `src/spotify/` | Everything that asks Spotify for something or changes something there |
| `src/playlist-index/` | Which track is in which playlist, saved between sessions |
| `src/changes/` | Removing, adding, moving, and undoing |
| `src/cleanup/`, `src/lists/` | Finding duplicates and other things to clean up; sorting and searching playlists |
| `src/in-spotify/` | The badge, the numbers in track lists, and the lock |
| `src/settings/`, `src/reports/` | Settings, statistics, updates; feedback and diagnostics |
| `src/overlay/`, `src/ui/` | Opening the panel; its pages |
| `src/styles/` | The CSS. The order in `index.js` counts |

- Modules never import each other in a circle, and the tests check this. When a lower one has to tell a higher one something, it uses a signal from `src/signals.js`.
- Only the module that owns a variable changes it. Others call one of its functions.
- Spotify's React is there only after the start. Import it from `src/ui/react.js`, and wrap what needs it earlier in `whenReact`.

## Conventions

- Text lives in `src/i18n/`. A new string needs all 11 languages, and the tests check this.
- A new version gets an entry in `CHANGELOG`. Users see it after the update, so write what changes for them. The tests check that it is there.
- Skins only set the `--tp-*` color tokens. Components read the tokens.
- In the list skins, the accent color means a track is leaving and `--tp-keep` means it is coming back. Slice has its own layout and uses the accent and, for most colors, one cream.
- Accent colors live in `ACCENTS`. Mix other shades from `--tpa-bg`, `--tpa-deep` and `--tpa-bright` instead of writing them out.

The covers and banners are drawn by the HTML files in `artwork/`. The panel recording and screenshots show the mock page, not a real account.

## Open a pull request

Open the PR against `main`. Describe what changed, why, and how you verified it. A before-and-after screenshot is useful for visual changes. Do not commit credentials or personal data.
