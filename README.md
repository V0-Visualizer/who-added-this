# Who Added This?!

[![The title asks who added this. In five playlists a block lights up and answers "you". All five drop out, then come back with Undo.](https://raw.githubusercontent.com/V0-Visualizer/who-added-this/main/assets/demo.gif)](https://github.com/V0-Visualizer/who-added-this#install)

*Illustrated demo.*

It was you. It is always you. Pick the song you can't stand anymore and slide: it leaves every playlist you can edit, and Liked Songs, in one go. Changed your mind? Undo puts it back where it was.

[Install](https://github.com/V0-Visualizer/who-added-this#install) · [Features](https://github.com/V0-Visualizer/who-added-this#features) · [How it works](https://github.com/V0-Visualizer/who-added-this#how-it-works) · [Good to know](https://github.com/V0-Visualizer/who-added-this#good-to-know) · [Troubleshooting](https://github.com/V0-Visualizer/who-added-this#troubleshooting) · [Contribute](https://github.com/V0-Visualizer/who-added-this#contribute) · [Support](https://github.com/V0-Visualizer/who-added-this#support)

Built by [HasanJWS](https://github.com/SwiftExplorer567), the developer behind [V0 Visualizer](https://v0visualizer.com/).

### Support

If this saves you some clicking, or some embarrassment, you can [buy me a coffee](https://buymeacoffee.com/hasanjws).

<a href="https://buymeacoffee.com/hasanjws"><img src="https://raw.githubusercontent.com/V0-Visualizer/who-added-this/main/assets/support.png" alt="Support Who Added This?! on Buy Me a Coffee" width="620"></a>

## Features

![A recording of the panel: every playlist the song is in, the slide that removes it, the covers dropping into a bin, and Undo bringing everything back.](https://raw.githubusercontent.com/V0-Visualizer/who-added-this/main/assets/panel.gif)

*Recorded with made-up playlists.*

### Remove a song

- **Know before you open it.** A number next to the add button shows how many places the current track is saved in. Track lists show it too, from two places up.
- **Slide to remove.** Every playlist is a strip, and the track lights up at its real position. Let go early and nothing happens.
- **You choose what goes.** Everything is selected at first. Click a playlist to leave it alone.
- **One track or many.** Select tracks anywhere in Spotify, right-click and choose **Remove from all playlists**. They are removed together and undone together.
- **See who added it, and when.** If someone else added the song, its playlist shows their picture, their name and the date.
- **Or move it.** Choose **Move to a playlist** and the song is added there before it leaves the others. Undo takes back both halves.
- **Undo, now or later.** Slide back on the result screen, or find the track in your history weeks later. The history says which cleanup removed what, and can be searched, exported as JSON and imported again.

### Keep the rest tidy

![The Playlists tab with one locked playlist, the Duplicates tab, and the Statistics tab with a heat map of the last five weeks.](https://raw.githubusercontent.com/V0-Visualizer/who-added-this/main/assets/tabs.png)

- **Lock playlists.** A locked playlist starts unticked and asks before you tick it. Lock it in the Playlists tab, or with the padlock on its row. Its page in Spotify shows a small lock.
- **One place to clean up.** The Cleanup tab shows how much there is of each kind. Apart from exact duplicates, nothing is ticked for you, and everything can be undone.
- **Find duplicates.** See which copy stays and which ones go, then clean every playlist at once or a single one. Locked playlists are listed but never touched.
- **Find other versions.** A single, an album version and a remaster of one song are framed together, with album and length. You can turn this off in the settings.
- **Unplayable and forgotten tracks.** Tracks Spotify can no longer play, and tracks added long ago: pick any number of years, or one calendar year. Keep a forgotten one and it is not asked about again. The kept ones are listed there and in the Playlists tab, where you can put them back.
- **Added by others.** See everything other people added to playlists you own and remove it, all at once or for one person. The other lists can be narrowed down the same way, also to what you added yourself. There, playlists that belong to someone else only appear after a warning.
- **Compare two playlists.** See the tracks they share. The shield marks the playlist that keeps them, the bin the one that loses them.
- **Shared playlists are marked.** A note next to the slider says when a removal counts for everyone. A setting lets shared playlists start unticked. Duplicates and Compare leave shared playlists and those of other people alone until you allow it. Until then they are grey, and duplicates list them last.
- **Statistics.** How much you cleared, on which days, and which playlists needed it most. Every new week starts with a look back at the last one.

### Make it yours

- **Shortcuts.** <kbd>T</kbd> opens and closes the panel. You can change the key or turn it off. The first start shows the rest.
- **What's new.** After an update the panel shows what changed since the version you had. The full list is in the settings.
- **Skip after removing.** Optional: the next track starts when you remove the one that is playing.
- **11 languages.** English, Turkish, Spanish, Portuguese, German, French, Russian, Japanese, Korean, Chinese, and Italian. It follows Spotify unless you pick one.
- **Any size.** Drag the panel by its header, and resize it from any side or corner.
- **Twelve colors and five looks.** The default is Slice, shown above. Piano Black, Tactile, Glass and Spotify Native use a plain list with a **Remove** button:

![The panel in its four list looks: Piano Black, Tactile, Glass, and Spotify Native.](https://raw.githubusercontent.com/V0-Visualizer/who-added-this/main/assets/skins.png)

## Install

You need Spotify Desktop with [Spicetify](https://spicetify.app/docs/getting-started).

Open **Marketplace → Extensions** in Spotify and search for **Who Added This?!**. Select **Install** once the listing has been indexed.

**With the installer:** Download or clone this repo, then run the script in its folder. On Windows:

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

On macOS or Linux:

```sh
./install.sh
```

**Manual install:** Copy `who-added-this.js` into the `Extensions` folder next to your Spicetify config file (`spicetify -c` prints its path). Then run:

```sh
spicetify config extensions who-added-this.js
spicetify apply
```

Use either Marketplace or a manual copy, not both. To remove a manual copy, run `spicetify config extensions who-added-this.js-` and `spicetify apply`.

## How it works

The first time it runs, the extension reads the playlists you can edit, including those in folders, and saves an index of which tracks are in them. The next time you open Spotify, the count is there right away and only playlists that changed are read.

Spotify shows how many tracks a playlist has, but not whether they were swapped. To catch edits made on another device, playlists that haven't been read for an hour are checked again quietly in the background. **Rescan Playlists** in the panel checks everything at once.

When you remove a track, each playlist is read once more first, so only entries that are still there are removed. Every removal is written to the history before it happens, so if Spotify closes halfway you can still undo what was done. An undo that gets cut off continues at the next start, and nothing is added twice.

It uses the Spotify session you are already signed in to. There is no API key and no separate server. The index and the history stay in Spotify's local storage on your computer. The names of people who added tracks are looked up in Spotify. It contacts two other places. Once a day it asks GitHub for the number of the latest release, which you can turn off in the settings. And it loads a few card pictures from v0visualizer.com, but only if you open the Easter egg (click the logo).

## Good to know

- **Undo puts the track back where it was.** It looks for the songs that were next to it. If those are gone too, it uses the old position number, which can be slightly off. The original "date added" is not restored.
- **Shared playlists count too.** If you can edit a collaborative playlist, the track is removed for everyone in it. Untick it if you don't want that.
- **Duplicates means the same recording, not the same song.** Spotify can list one recording under several IDs. Those count as duplicates if the title, the artists and the album are the same and the length differs by a second at most. The clean edition of an explicit track is not a duplicate. Other releases of a song are listed under Versions, matched by title, main artist and a length within five seconds. Live versions and remixes are not matched, and local files are left out.
- **Forgotten goes by the date a track was added.** Spotify doesn't tell extensions when you last played it.
- **The history keeps your last 500 removals.** Clearing Spotify's local data clears it as well.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| No button next to the add button | Play a music track and give Spotify a few seconds to load. Podcasts and local files are not supported. |
| No number on the button | The first scan may still be running, or the track isn't in any of your playlists. |
| "Playlists could not be read" | Spotify didn't return some playlists. Use the rescan button in the panel before you remove anything. |
| Something broke after an update | Run `spicetify backup apply`. If that doesn't help, [open an issue](https://github.com/V0-Visualizer/who-added-this/issues/new/choose) with your Spotify, Spicetify, and extension versions. |

This is an unofficial extension and is not affiliated with Spotify or Spicetify. Changes to Spotify Desktop can break it.

## Contribute

Found a bug or have an idea? [Open an issue](https://github.com/V0-Visualizer/who-added-this/issues/new/choose). If you want to send a fix or improve a translation, the [contribution guide](https://github.com/V0-Visualizer/who-added-this/blob/main/CONTRIBUTING.md) shows how to run it locally and what to test.

### Other Projects

<p align="center">
  <a href="https://github.com/V0-Visualizer/modern-waveform">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/V0-Visualizer/who-added-this/main/assets/modern-waveform-dark.png">
      <img src="https://raw.githubusercontent.com/V0-Visualizer/who-added-this/main/assets/modern-waveform-light.png" width="260" alt="Modern Waveform: A waveform seek bar for Spotify Desktop.">
    </picture>
  </a>
  <a href="https://v0visualizer.com/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/V0-Visualizer/modern-waveform/main/assets/v0-visualizer-dark.gif">
      <img src="https://raw.githubusercontent.com/V0-Visualizer/modern-waveform/main/assets/v0-visualizer-light.gif" width="260" alt="V0 Visualizer: Last.fm stats, collages, and live listening rooms.">
    </picture>
  </a>
  <a href="https://observer.hasanjws.com/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/V0-Visualizer/modern-waveform/main/assets/observer-dark.gif">
      <img src="https://raw.githubusercontent.com/V0-Visualizer/modern-waveform/main/assets/observer-light.gif" width="260" alt="Observer: See how much you watch, channel by channel.">
    </picture>
  </a>
</p>

## License

[MIT](https://github.com/V0-Visualizer/who-added-this/blob/main/LICENSE)
