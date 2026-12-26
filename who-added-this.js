// NAME: Who Added This?!
// AUTHOR: HasanJWS
// VERSION: 1.4.0
// DESCRIPTION: Remove a track from every playlist you can edit and Liked Songs at once, then undo it if you change your mind.

(function WhoAddedThis() {
    "use strict";

    const VERSION = "1.4.0";
    // The keys keep the first name of the extension, so nothing saved gets lost.
    const STORAGE_KEY = "spicetify_track_purger_history_v1";
    const LAYOUT_STORAGE_KEY = "spicetify_track_purger_layout_v3";
    const SKIN_STORAGE_KEY = "spicetify_track_purger_skin_v3";
    const PREFS_STORAGE_KEY = "spicetify_track_purger_prefs_v1";
    const STYLE_ID = "who-added-this-styles";
    const ROOT_ID = "tp-floating-root";
    const NP_BTN_ID = "tp-nowplaying-btn";
    const NP_GAP = 12; // px between the icon of the add button and the badge
    const SUPPORT_URL = "https://buymeacoffee.com/hasanjws";
    const V0_URL = "https://v0visualizer.com/";
    const REPO_URL = "https://github.com/V0-Visualizer/who-added-this";
    const RELEASE_API = "https://api.github.com/repos/V0-Visualizer/who-added-this/releases/latest";
    const UPDATE_STORAGE_KEY = "who_added_this_update_v1";
    const UPDATE_RETRY_MS = 60 * 60 * 1000;
    // Marketplace loads the file from jsDelivr, which may hand out the old one for this long.
    const CDN_DELAY_MS = 60 * 60 * 1000;
    const FROM_MARKETPLACE = /^https:\/\/cdn\.jsdelivr\./.test(
        globalThis.document?.currentScript?.src || ""
    );
    const GUIDE_DELAY_MS = 1500; // lets the badge find its place first
    const GUIDE_STORAGE_KEY = "spicetify_track_purger_guide_v1";
    const SUPPORT_STORAGE_KEY = "spicetify_track_purger_support_v2";
    const STATS_STORAGE_KEY = "spicetify_track_purger_stats_v1";
    const KEPT_STORAGE_KEY = "spicetify_track_purger_kept_v1";
    const VERSION_STORAGE_KEY = "spicetify_track_purger_version_v1";
    const PEOPLE_STORAGE_KEY = "spicetify_track_purger_people_v1";
    const CHECKED_STORAGE_KEY = "spicetify_track_purger_checked_v1";
    const STARTED_AT = Date.now();
    const COPY_GAP_MS = 1000; // one recording can differ this much between two IDs
    const VERSION_GAP_MS = 5000; // two versions of a song may differ this much in length
    const FORGOTTEN_YEARS = [1, 2, 3, 5, 10, 20]; // offered, any other number works too
    const MAX_YEARS = 50;
    const DAY_MS = 24 * 60 * 60 * 1000;
    const LIKED_KEY = "__liked__";
    const ADD_CHUNK = 100; // The Web API takes no more in one request.
    const MAX_HISTORY_ITEMS = 500;
    const SCAN_CONCURRENCY = 5;
    const BG_WARMUP_CONCURRENCY = 3;
    const BG_WARMUP_DELAY_MS = 1600;
    const EVENT_SYNC_DELAY_MS = 500;
    const CHECK_INTERVAL_MS = 5 * 60 * 1000;
    const RECHECK_AGE_MS = 60 * 60 * 1000;
    const INDEX_DB_NAME = "track-purger";

    // -------------------------------------------------------------------------
    // Localization (Auto-detects Spotify client locale, falls back to English)
    // -------------------------------------------------------------------------
    const TRANSLATIONS = {
        en: {
            appName: "Who Added This?!",
            contextRemove: "Remove from all playlists",
            unreadable: "{count} playlists could not be read. Rescan to check them too.",
            restoreNote: "Undo puts the track back in its old place. Its date added will be new.",
            playbarTooltipCount: "In {count} playlists • Click to open",
            playbarTooltipOne: "In 1 playlist • Click to open",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "Bold strips, slide to cut",
            slideRemove: "Slide to remove",
            protectedSection: "Locked playlists",
            protectedDesc: "A locked playlist starts unticked, and asks before you tick it.",
            protect: "Lock",
            unprotect: "Unlock",
            lockedAsk: "Locked. Remove it here too?",
            yes: "Yes",
            no: "No",
            openPlaylist: "Open playlist",
            openTrack: "Open track",
            supportShort: "Buy me a coffee",
            skinPiano: "Piano Black",
            skinPianoDesc: "Near-black, strongest contrast",
            skinTactile: "Tactile",
            skinTactileDesc: "Dark grey with raised buttons",
            skinGlass: "Glass",
            skinGlassDesc: "See-through, blurs what's behind",
            skinNative: "Spotify Native",
            skinNativeDesc: "Flat, uses your theme's colors",
            scanning: "Scanning...",
            scanningProgress: "Scanning ({progress})...",
            scanningAlready: "Scan already in progress...",
            invalidTrack: "No valid track selected.",
            noPlayingTrack: "No track is currently playing.",
            notFound: '"{name}" was not found in Liked Songs or your playlists.',
            scanError: "An error occurred while scanning.",
            foundInMany: "Saved in",
            selectAll: "Select all",
            deselectAll: "Deselect all",
            likedSongs: "Liked Songs",
            likedBadge: "Liked",
            cancel: "Cancel",
            removeCount: "Remove ({count})",
            removing: "Removing...",
            removedSuccessOne: '"{name}" removed from 1 place.',
            removedSuccessMany: '"{name}" removed from {count} places.',
            removedPartial: "Removed from {removed}, failed in {failed}.",
            historySummary: "{tracks} tracks • {playlists} playlist removals",
            searchPlaceholder: "Search track, artist, or playlist...",
            historyEmpty: "No removed tracks yet.",
            historyNoMatch: "No matching records found.",
            undo: "Undo",
            undoTooltip: "Restore track to all removed locations",
            restoredBadge: "Restored",
            restoredSuccess: '"{name}" restored to its previous locations.',
            restoredPartial: "Could not restore to: {list}",
            deleteRecord: "Delete record",
            exportJson: "Export JSON",
            exportSuccess: "History exported as JSON.",
            exportError: "Export failed.",
            clearHistory: "Clear",
            confirmClear: "Confirm clear",
            historyCleared: "Removal history cleared.",
            close: "Close",
            refresh: "Rescan Playlists",
            refreshing: "Rescanning...",
            supportProject: "Support the Project",
            tabPurge: "Current Track",
            tabCopies: "Duplicates",
            tabCleanup: "Cleanup",
            kindOthers: "By others",
            othersHint: "Tracks that someone else added to your playlists.",
            othersEmpty: "Nobody else added a track.",
            periodOlder: "Over {years} ago",
            periodIn: "Added in {year}",
            periodOlderTitle: "Added more than",
            periodInTitle: "Added in the year",
            periodOwn: "Own number of years",
            yearsLess: "One year less",
            yearsMore: "One year more",
            keptTracks: "Kept",
            keptEmpty: "You have not kept any track yet.",
            keptDone: "Kept: {name}",
            keptBack: "Ask again",
            byAnyone: "Added by anyone",
            byOthers: "Added by others",
            byName: "Added by {name}",
            newsTitle: "What's new",
            newsUpdated: "Updated from {from} to {version}",
            newsDesc: "What changed in each version",
            logCleanup:
                "One place to clean up|Duplicates, other versions of a song, unplayable tracks and tracks you forgot, all in the Cleanup tab. You can compare two playlists there too.",
            logCopies:
                "Duplicates finds more|Spotify sometimes gives one recording several IDs. Those copies now count as duplicates. If the first one can't be played, one that can stays.",
            logPeople:
                "See who added a track|If it was someone else, you see their picture, their name and the date. You can also clean up what one person added.",
            logMove:
                "Move to a playlist|Take a track out of its playlists and put it into another one in one step.",
            logShared:
                "Shared playlists are safe|Duplicates and Compare leave them alone until you allow it. A note tells you when a removal counts for everyone.",
            cleanShared: "Clean up my shared playlists",
            cleanJoined: "Clean up other people's playlists",
            cleanGone: "What you remove is gone for everyone in them.",
            logPlace:
                "Straight to the right spot|Click a cover, and Spotify scrolls to the track's place in the playlist.",
            logHistory:
                "A clearer history|It says which cleanup removed what, and you can import an exported history again.",
            logNews:
                "What's new, right here|After an update you see what changed since your last version. The list is always in the settings.",
            logFeedback: "Feedback form|Report a problem or suggest an idea from the settings.",
            logButton: "Update button|It shows up in the panel when a new version is out.",
            logSmall: "Small panels|Buttons and texts fit better when the panel is small.",
            logVersion:
                "Version in the settings|See which version you have and if a newer one is out.",
            logCheck:
                "Daily check|Once a day it asks GitHub for new versions. You can turn that off.",
            logBadge: "Playlist count|It no longer overlaps the buttons of other extensions.",
            logRemove:
                "Remove a song everywhere|From every playlist you can edit and from Liked Songs, in one go.",
            logUndo:
                "Undo at any time|Right away or later from the history. Tracks go back to their old place.",
            logOrder:
                "Keep things tidy|Find duplicates, lock playlists you want left alone, and see your statistics.",
            logLooks: "Your look, your language|Five looks, twelve colors and 11 languages.",
            byMe: "Added by me",
            scopeTitle: "Whose playlists",
            scopeMine: "Mine",
            scopeJoined: "Someone else's",
            joinedAsk: "These playlists belong to someone else. What you remove there is gone for everyone who uses them.",
            joinedShow: "Show them",
            kindVersions: "Versions",
            kindUnplayable: "Unplayable",
            kindForgotten: "Forgotten",
            kindCompare: "Compare",
            versionsHint:
                "These look like one song in different versions, such as a single and a remaster. Nothing is ticked for you.",
            versionsBadge: "Same song, {count} versions",
            versionsEmpty: "No playlist has two versions of one song.",
            unplayableHint: "Spotify cannot play these right now. Some may come back later.",
            unplayableEmpty: "Every track can be played.",
            forgottenHint: "Added long ago. Keep a track and it is not asked about again.",
            forgottenEmpty: "Nothing this old is left.",
            forgottenKeep: "Keep",
            showMore: "Show more",
            compareHint: "Tracks that are in both playlists. They are removed from the second one.",
            comparePick: "Choose a playlist",
            compareEmpty: "These playlists have no track in common.",
            compareSwap: "Swap the playlists",
            lockedLeftOut: "Locked playlists are left out.",
            tracksFound: "Tracks: {count}",
            tracksRemoved: "Tracks removed: {count}",
            tracksAsk: "Remove {count} tracks?",
            addedByName: "{name} added it, {date}",
            addedOn: "Added {date}",
            someone: "Someone else",
            ticksMenu: "Add to / remove from playlists",
            ticksShort: "Add",
            ticksHint:
                "Tick a playlist to add, untick it to remove. Nothing changes until you save.",
            ticksHere: "Already in",
            ticksRecent: "Recently used",
            ticksRest: "Other playlists",
            ticksSome: "some of them",
            ticksSave: "Save",
            ticksSaving: "Saving...",
            ticksSaved: "Saved: {changes}",
            ticksFailed: "Did not work: {list}",
            ticksUndone: "Changes undone.",
            ticksWillAdd: "Will be added",
            ticksWillRemove: "Will be removed",
            ticksHow: "Tick to add, untick to remove",
            emptyAdd: "Add to a playlist",
            tracksMoved: "Tracks moved to {name}: {count}",
            tracksMoveAsk: "Move {count} tracks to {name}?",
            filterLabel: "Show",
            filterAll: "All tracks",
            sortLabel: "Sort by",
            sortOrder: "Playlist order",
            sortNewest: "Newest first",
            sortOldest: "Oldest first",
            sortTitle: "Title",
            sortArtist: "Artist",
            sortPerson: "Who added it",
            searchTracks: "Search this playlist",
            playlistHint:
                "Filter and sort the tracks, then tick the ones to remove, move or add elsewhere.",
            shortcutAddLabel: "Shortcut for adding",
            shortcutAddDesc: "Opens the playlists of the current track, to tick and untick them",
            keyAdd: "Add to playlists",
            keyMove: "Move to a playlist",
            keyAll: "Tick or untick everything",
            keyTabs: "Go to a page of the panel",
            keySearch: "Search",
            keySave: "Save the ticks",
            powerLabel: "Search bar shortcut",
            powerDesc:
                "Opens a search bar in the middle of the window, for songs, playlists and everything the panel can do",
            powerPlaceholder: "Search songs, playlists and actions",
            powerSong: "Playing now",
            powerPages: "Go to",
            powerTracks: "Songs in your playlists",
            powerUndo: "Undo: {name}",
            powerAdd: "Add the playing song",
            powerOpen: "Open",
            listSortName: "Name",
            listSortOwn: "Your own order",
            listSortPlayed: "Played last",
            listSortSpotify: "Order in Spotify",
            listSortAdded: "Last added to",
            listSortSize: "Most songs",
            listReverse: "Reverse",
            playedAgo: "Played: {when}",
            addedAgo: "Last added to: {when}",
            neverPlayed: "Not played yet",
            onlyAll: "All playlists",
            onlyOwn: "Only yours",
            onlyShared: "Shared",
            onlyCopies: "With duplicates",
            onlyStale: "Not played for half a year",
            onlyEmpty: "Empty",
            logListFacts:
                "When you played a playlist|The Playlists tab shows when each one was played and when something was added. Sort by that, by size or like in Spotify, turn the order around, or only show shared, empty or long unplayed ones.",
            logLarge:
                "Made for very large libraries|Tested with 909 playlists and 59,757 songs. The regular check only writes down what has changed, and opening the settings no longer makes Spotify stand still.",
            listDragHint: "Drag a playlist with the mouse to put them in your own order.",
            ticksKey: "Tick",
            keyMoveRow: "Go from row to row",
            logListOrder:
                "Your order, list or grid|Drag playlists into your own order, or sort them by name or by what you played last. Show the tick boxes as a list or a grid, and fold away Recently used. In the search, use the arrow keys, Space to tick and Enter to save.",
            logTosses:
                "The bin everywhere|What you remove drops into the bin in every look and on every page, and comes back out on an undo. What you add or move drops into the cover of its playlist.",
            logSongs:
                "See every song you chose|With several songs selected, click +3 next to the name to see all of them, however long the list is.",
            newPlaylist: "New playlist",
            newPlaylistNamed: "New playlist: {name}",
            newPlaylistName: "Name of the new playlist",
            newPlaylistAdd: "Use it",
            newPlaylistHint:
                "It is created when you save or move. An undo takes the tracks out again, but the empty playlist stays.",
            logNewList:
                "New playlists|Add or move tracks to a playlist that does not exist yet. Type a name wherever you choose a playlist.",
            logPower:
                "Search bar|Ctrl+Space opens a search bar in the middle of Spotify. Find a song or a playlist, add the playing song to it, or jump to any cleanup and page. You can change the keys in the settings.",
            logPlaylist:
                "Open a playlist|Click a playlist in the Playlists tab to filter, search and sort its tracks, or see who added them. Then remove, move or copy the ones you tick.",
            logMoveMany:
                "Move while cleaning up|Tracks you tick in Cleanup can go to another playlist instead of being removed.",
            logKeys:
                "More shortcuts|Shift+T adds the current track to playlists. In the panel, keys add, move, undo and search. The settings list them all.",
            addedTag: "Added to {name}",
            logTicks:
                "Tick boxes for playlists|Right-click a track to see all your playlists. Tick to add, untick to remove, and save it all at once. The search answers right away.",
            moveTo: "Move to a playlist",
            moveTitle: "Move to which playlist?",
            movingTo: "Moves to {name}",
            moveStop: "Do not move it",
            slideMove: "Slide to move",
            moveCount: "Move ({count})",
            moveAsk: "Move it to {name}?",
            movedDone: '"{name}" moved to {playlist}.',
            moveHas: "Already there",
            moveFailed: "Could not add it to {name}. Nothing was removed.",
            movedTag: "Moved to {name}",
            sharedMark: "Shared playlist",
            sharedNote: "Shared: removed for everyone",
            sharedOffLabel: "Start shared playlists unticked",
            sharedOffDesc: "You tick them yourself, because a removal counts for everyone in them.",
            versionsLabel: "Find other versions",
            versionsDesc:
                "Shows singles, album versions and remasters of the same song in Cleanup.",
            importJson: "Import",
            importDone: "Entries added: {count}",
            importError: "This file is not an exported history.",
            copiesCount: "Extra copies: {count}",
            copiesSummary: "Extra copies: {count} • Playlists: {playlists}",
            copiesHint: "Every track stays in the playlist once.",
            copiesEmpty: "No playlist has the same track twice.",
            copiesRemoved: "Extra copies removed: {count}",
            copiesFailed: "Could not clean up: {list}",
            controlsSection: "Controls",
            shortcutLabel: "Keyboard shortcut",
            shortcutDesc: "Opens and closes the panel for the current track",
            shortcutHint: "Press the new key. Backspace turns it off, Esc cancels.",
            shortcutOff: "Off",
            skipLabel: "Skip after removing",
            skipDesc: "Plays the next track when you remove the one that is playing",
            copyStays: "Stays",
            copyGoes: "Goes",
            slideCopies: "Remove extras",
            copiesPick: "Open a playlist to clean only that one.",
            copiesEmptyOne: "This playlist has no duplicates.",
            copiesMenu: "Find duplicates",
            back: "Back",
            guideText: "Removes a track from all your playlists at once.",
            guideLater: "You can find this list in the settings.",
            guideStart: "Get started",
            keysAll: "All shortcuts",
            keySpace: "Space",
            keyRightClick: "Right-click",
            keyTick: "Tick or untick the row under the pointer",
            keyLock: "Lock or unlock that playlist",
            keyOpen: "Open that playlist in Spotify",
            keyClose: "Close the panel",
            keyMenu: "On tracks: remove them. On a playlist: find duplicates.",
            tabPlaylists: "Playlists",
            playlistsSummary: "Playlists: {count} • Locked: {locked}",
            playlistsSearch: "Search playlists",
            onlyLocked: "Only locked",
            viewGrid: "Show as grid",
            viewList: "Show as list",
            lockHint: "Click a playlist to open it. The padlock locks it.",
            noLocked: "No playlist is locked yet.",
            copiesLockedHint: "This playlist is locked, so nothing is removed here.",
            copiesEmptyOpen: "Only locked playlists have duplicates.",
            updateSection: "Version",
            versionRow: "Version {version}",
            updateNone: "Up to date",
            updateOut: "{version} is out",
            updateGet: "You have {version}. Download the new file and install it again.",
            updateRestart: "You have {version}. Restart Spotify to get the new one.",
            updateSoon: "{version} arrives within the hour",
            updateFailed: "Could not check",
            updateLabel: "Check for updates",
            updateDesc: "Asks GitHub once a day if there is a new version.",
            aboutSection: "About",
            aboutDesc:
                "Removes a track from all your playlists at once, and puts it back if you change your mind.",
            feedbackSection: "Feedback",
            feedbackProblem: "Problem",
            feedbackIdea: "Idea",
            feedbackProblemHint: "What happened, and what did you expect?",
            feedbackIdeaHint: "What would make it better?",
            feedbackAdds: "Added to your message: {info}",
            feedbackNote: "You send it on GitHub with your account there. Everyone can read it.",
            feedbackSend: "Continue on GitHub",
            feedbackOpened: "Opened in your browser. Send it there.",
            projectsSection: "Other projects",
            projectV0: "Last.fm stats, collages, and live listening rooms.",
            projectWaveform: "A waveform seek bar for Spotify Desktop.",
            projectObserver: "See how much you watch, channel by channel.",
            copiesRestoring: "Putting back: {done} of {total}",
            restoreSafe: "If Spotify closes, this continues at the next start.",
            restoreResumed: "Finishing the undo that was cut off.",
            statPlaylists: "Playlists",
            statSongs: "Different songs",
            statSize: "On disk, about",
            indexChecked: "Checked {time}",
            indexEmpty: "Empty. The next scan fills it again.",
            indexClear: "Clear",
            indexAsk:
                "Clear the index? Your playlists, locks and history stay. The next scan takes longer.",
            indexCleared: "Playlist index cleared.",
            tabStats: "Statistics",
            statsSince: "Since {date}",
            statsTotal: "places cleared in total",
            statSongsRemoved: "Songs removed",
            statCopies: "Extra copies",
            statLists: "Playlists cleaned",
            statsDays: "Last 5 weeks",
            statsTop: "Cleaned the most",
            statsEmpty: "Nothing cleared yet. Your first cleanup shows up here.",
            supportTitle: "Did this help you?",
            supportPitch:
                "I make this by myself, and it’s free for everyone. If it saved you some time, you can buy me a coffee.",
            supportLater: "Not now",
            indexClearRow: "Clear the index",
            removeAsk: "Remove from {count} places?",
            copiesAsk: "Remove {count} extra copies?",
            statsInfo: "Removals you undid are not counted. The numbers stay on this computer.",
            lockMarkLabel: "Lock on playlist pages",
            lockMarkDesc:
                "Shows a lock above the name on pages of playlists you locked. Other playlists show nothing.",
            lockMarkTooltip: "Who Added This?!: locked. Click to manage.",
            supportLike: "Enjoying it? Support the project",
            dayForgotten: "No longer in the history: {count}",
            dayEmpty: "Nothing was cleared on this day.",
            clearedText: "extra copies cleared",
            clearedFrom: "Playlists: {count}",
            clearedRest: "Show the rest ({count})",
            statsLastWeek: "places cleared last week",
            tabHistory: "History",
            tabSettings: "Settings",
            settingsTitle: "Settings",
            appearanceSection: "Appearance",
            indexSection: "Playlist Index",
            rescanNow: "Rescan Now",
            rescanDone: "Playlist index updated ({count} playlists).",
            languageSection: "Language",
            languageAuto: "Same as Spotify",
            accentSection: "Color",
            accentNames:
                "Spotify Original|Spotify Original (Sunken)|Red|Orange|Amber|Green|Teal|Blue|Indigo|Purple|Pink|Graphite",
            badgeSection: "Counts",
            playEgg: "Play the Easter egg",
            includeLikedLabel: "Include Liked Songs in count",
            includeLikedDesc: "Count Liked Songs as one more place (+1)",
            rowCountLabel: "Numbers in track lists",
            rowCountDesc:
                "Show how many places a track is in, next to its add button, from two places up",
            rowCountTooltip: "Saved in {count} places. Click to clean up.",
            unknownTrack: "Unknown Track",
            unknownArtist: "Unknown Artist",
            untitledPlaylist: "Untitled Playlist",
        },
        tr: {
            appName: "Who Added This?!",
            contextRemove: "Tüm listelerden kaldır",
            unreadable:
                "{count} çalma listesi okunamadı. Onları da kontrol etmek için yeniden tara.",
            restoreNote: "Geri alınca şarkı eski yerine döner. Eklenme tarihi yenilenir.",
            playbarTooltipCount: "{count} playlistte kayıtlı • Açmak için tıkla",
            playbarTooltipOne: "1 playlistte kayıtlı • Açmak için tıkla",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "Şeritler, kaydırarak kes",
            slideRemove: "Kaldırmak için kaydır",
            protectedSection: "Kilitli playlistler",
            protectedDesc: "Kilitli playlist işaretsiz açılır ve işaretlemeden önce sorar.",
            protect: "Kilitle",
            unprotect: "Kilidi aç",
            lockedAsk: "Kilitli. Buradan da silinsin mi?",
            yes: "Evet",
            no: "Hayır",
            openPlaylist: "Playlisti aç",
            openTrack: "Şarkıyı aç",
            supportShort: "Bana kahve ısmarla",
            skinPiano: "Piano Black",
            skinPianoDesc: "Siyaha yakın, en yüksek kontrast",
            skinTactile: "Tactile",
            skinTactileDesc: "Koyu gri, kabartmalı düğmeler",
            skinGlass: "Glass",
            skinGlassDesc: "Yarı saydam, arkası bulanık görünür",
            skinNative: "Spotify Native",
            skinNativeDesc: "Düz, temanın renklerini kullanır",
            scanning: "Taranıyor...",
            scanningProgress: "Taranıyor ({progress})...",
            scanningAlready: "Tarama zaten devam ediyor...",
            invalidTrack: "Geçerli bir şarkı seçilmedi.",
            noPlayingTrack: "Şu an çalan bir şarkı bulunamadı.",
            notFound: '"{name}" Beğenilenler\'de veya playlistlerinde bulunamadı.',
            scanError: "Tarama sırasında bir hata oluştu.",
            foundInMany: "Kayıtlı yerler",
            selectAll: "Tümünü seç",
            deselectAll: "Seçimi kaldır",
            likedSongs: "Beğenilen Şarkılar",
            likedBadge: "Beğenilenler",
            cancel: "İptal",
            removeCount: "Kaldır ({count})",
            removing: "Kaldırılıyor...",
            removedSuccessOne: '"{name}" 1 yerden kaldırıldı.',
            removedSuccessMany: '"{name}" {count} yerden kaldırıldı.',
            removedPartial: "{removed} yerden kaldırıldı, {failed} yerde hata oluştu.",
            historySummary: "{tracks} şarkı • {playlists} playlist kaldırımı",
            searchPlaceholder: "Şarkı, sanatçı veya playlist ara...",
            historyEmpty: "Henüz kaldırılmış şarkı kaydı yok.",
            historyNoMatch: "Aramana uygun kayıt bulunamadı.",
            undo: "Geri Al",
            undoTooltip: "Kaldırıldığı tüm yerlere geri ekle",
            restoredBadge: "Geri Alındı",
            restoredSuccess: '"{name}" eski yerlerine geri eklendi.',
            restoredPartial: "Bazı yerlere geri eklenemedi: {list}",
            deleteRecord: "Kaydı sil",
            exportJson: "JSON İndir",
            exportSuccess: "Geçmiş JSON olarak indirildi.",
            exportError: "Dışa aktarma başarısız oldu.",
            clearHistory: "Temizle",
            confirmClear: "Emin misin?",
            historyCleared: "Kaldırma geçmişi temizlendi.",
            close: "Kapat",
            refresh: "Playlistleri Yeniden Tara",
            refreshing: "Yeniden taranıyor...",
            supportProject: "Projeyi Destekle",
            tabPurge: "Mevcut Şarkı",
            tabCopies: "Kopyalar",
            tabCleanup: "Temizlik",
            kindOthers: "Başkaları",
            othersHint: "Playlistlerine başkasının eklediği şarkılar.",
            othersEmpty: "Başka kimse şarkı eklememiş.",
            periodOlder: "{years} ve öncesi",
            periodIn: "{year} yılında eklenen",
            periodOlderTitle: "Şu kadar yıldan eski",
            periodInTitle: "Şu yıl eklenen",
            periodOwn: "Kendi yıl sayın",
            yearsLess: "Bir yıl azalt",
            yearsMore: "Bir yıl artır",
            keptTracks: "Kalanlar",
            keptEmpty: "Henüz kalsın dediğin şarkı yok.",
            keptDone: "Kalıyor: {name}",
            keptBack: "Yeniden sor",
            byAnyone: "Herkesin ekledikleri",
            byOthers: "Başkalarının ekledikleri",
            byName: "{name} ekledi",
            newsTitle: "Yenilikler",
            newsUpdated: "{from} sürümünden {version} sürümüne güncellendi",
            newsDesc: "Her sürümde neler değişti",
            logCleanup:
                "Temizlik tek yerde|Kopyalar, bir şarkının diğer sürümleri, çalınamayan ve unutulan şarkılar Temizlik sekmesinde. Orada iki playlisti de karşılaştırabilirsin.",
            logCopies:
                "Daha çok kopya bulur|Spotify bazen aynı kayda birden fazla kimlik verir. Bunlar da artık kopya sayılıyor. İlk kopya çalınamıyorsa çalınabilen biri kalır.",
            logPeople:
                "Şarkıyı kim eklemiş, gör|Başkası eklediyse fotoğrafı, adı ve tarihi görünür. Bir kişinin eklediklerini de temizleyebilirsin.",
            logMove:
                "Playliste taşı|Şarkıyı playlistlerinden çıkarıp tek adımda başka bir playliste koy.",
            logShared:
                "Ortak playlistler güvende|Kopyalar ve Karşılaştır, sen izin verene kadar onlara dokunmaz. Bir şarkı herkes için silinecekse bir not bunu söyler.",
            cleanShared: "Ortak playlistlerime dokun",
            cleanJoined: "Başkalarının playlistlerine dokun",
            cleanGone: "Sildiğin şarkılar oradaki herkes için silinir.",
            logPlace:
                "Doğrudan şarkının yerine|Kapağa tıkla, Spotify playlistte şarkının olduğu yere kaydırsın.",
            logHistory:
                "Daha anlaşılır geçmiş|Hangi temizliğin neyi kaldırdığını yazar. Dışa aktardığın geçmişi geri de alabilirsin.",
            logNews:
                "Yenilikler burada|Güncellemeden sonra, önceki sürümünden bu yana değişenleri görürsün. Liste her zaman ayarlarda.",
            logFeedback: "Geri bildirim formu|Ayarlardan sorun bildir veya fikir öner.",
            logButton: "Güncelleme düğmesi|Yeni sürüm çıkınca panelde görünür.",
            logSmall: "Küçük paneller|Panel küçükken düğmeler ve yazılar daha iyi sığıyor.",
            logVersion: "Ayarlarda sürüm|Hangi sürümü kullandığını ve yenisi var mı gör.",
            logCheck:
                "Günlük kontrol|Günde bir kez GitHub'a yeni sürüm var mı diye sorar. Kapatabilirsin.",
            logBadge: "Playlist sayısı|Artık diğer eklentilerin düğmeleriyle çakışmıyor.",
            logRemove:
                "Şarkıyı her yerden kaldır|Düzenleyebildiğin tüm playlistlerden ve Beğenilen Şarkılar'dan, tek seferde.",
            logUndo:
                "İstediğin zaman geri al|Hemen ya da sonra geçmişten. Şarkılar eski yerine döner.",
            logOrder:
                "Düzeni koru|Kopyaları bul, dokunulmasın istediğin playlistleri kilitle, istatistiklerine bak.",
            logLooks: "Senin görünümün, senin dilin|Beş görünüm, on iki renk ve 11 dil.",
            byMe: "Benim eklediklerim",
            scopeTitle: "Kimin playlistleri",
            scopeMine: "Benim",
            scopeJoined: "Başkasının",
            joinedAsk: "Bu playlistler başkasına ait. Oradan sildiğin şarkılar, o playlisti kullanan herkes için silinir.",
            joinedShow: "Yine de göster",
            kindVersions: "Sürümler",
            kindUnplayable: "Çalınamayan",
            kindForgotten: "Unutulan",
            kindCompare: "Karşılaştır",
            versionsHint:
                "Bunlar aynı şarkının farklı sürümlerine benziyor, örneğin single ve remaster. Hiçbiri senin yerine işaretlenmez.",
            versionsBadge: "Aynı şarkı, {count} sürüm",
            versionsEmpty: "Hiçbir playlistte bir şarkının iki sürümü yok.",
            unplayableHint: "Spotify bunları şu an çalamıyor. Bazıları sonra geri gelebilir.",
            unplayableEmpty: "Bütün şarkılar çalınabiliyor.",
            forgottenHint: "Uzun zaman önce eklenmiş. Kalsın dediğin şarkı bir daha sorulmaz.",
            forgottenEmpty: "Bu kadar eski şarkı kalmadı.",
            forgottenKeep: "Kalsın",
            showMore: "Daha fazla göster",
            compareHint: "İki playlistte de olan şarkılar. İkinci playlistten silinirler.",
            comparePick: "Playlist seç",
            compareEmpty: "Bu playlistlerin ortak şarkısı yok.",
            compareSwap: "Playlistlerin yerini değiştir",
            lockedLeftOut: "Kilitli playlistler burada yer almaz.",
            tracksFound: "Şarkı: {count}",
            tracksRemoved: "Kaldırılan şarkı: {count}",
            tracksAsk: "{count} şarkı kaldırılsın mı?",
            addedByName: "{name} ekledi, {date}",
            addedOn: "Eklenme: {date}",
            someone: "Başka biri",
            ticksMenu: "Playlistlere ekle / çıkar",
            ticksShort: "Ekle",
            ticksHint:
                "Eklemek için işaretle, çıkarmak için işareti kaldır. Kaydedene kadar hiçbir şey değişmez.",
            ticksHere: "Şu an içinde",
            ticksRecent: "Son kullanılanlar",
            ticksRest: "Diğer playlistler",
            ticksSome: "bir kısmı",
            ticksSave: "Kaydet",
            ticksSaving: "Kaydediliyor...",
            ticksSaved: "Kaydedildi: {changes}",
            ticksFailed: "Olmadı: {list}",
            ticksUndone: "Değişiklikler geri alındı.",
            ticksWillAdd: "Eklenecek",
            ticksWillRemove: "Çıkarılacak",
            ticksHow: "Eklemek için tikle, çıkarmak için tiki kaldır",
            emptyAdd: "Bir playliste ekle",
            tracksMoved: "{name} listesine taşınan şarkı: {count}",
            tracksMoveAsk: "{count} şarkı {name} listesine taşınsın mı?",
            filterLabel: "Göster",
            filterAll: "Tüm şarkılar",
            sortLabel: "Sırala",
            sortOrder: "Playlist sırası",
            sortNewest: "Önce en yeni",
            sortOldest: "Önce en eski",
            sortTitle: "Şarkı adı",
            sortArtist: "Sanatçı",
            sortPerson: "Ekleyen kişi",
            searchTracks: "Bu playlistte ara",
            playlistHint:
                "Şarkıları süz ve sırala, sonra silmek, taşımak veya başka yere eklemek istediklerini tikle.",
            shortcutAddLabel: "Ekleme kısayolu",
            shortcutAddDesc: "Çalan şarkının playlistlerini açar, tikleyip kaldırabilirsin",
            keyAdd: "Playlistlere ekler",
            keyMove: "Bir playliste taşır",
            keyAll: "Hepsini tikler veya bırakır",
            keyTabs: "Panelin bir sayfasına gider",
            keySearch: "Arar",
            keySave: "Tikleri kaydeder",
            powerLabel: "Arama çubuğu kısayolu",
            powerDesc:
                "Pencerenin ortasında şarkılar, playlistler ve paneldeki her şey için bir arama çubuğu açar",
            powerPlaceholder: "Şarkı, playlist veya işlem ara",
            powerSong: "Şu an çalan",
            powerPages: "Git",
            powerTracks: "Playlistlerindeki şarkılar",
            powerUndo: "Geri al: {name}",
            powerAdd: "Çalan şarkıyı ekle",
            powerOpen: "Aç",
            listSortName: "Ada göre",
            listSortOwn: "Kendi sıran",
            listSortPlayed: "Son çalınan",
            listSortSpotify: "Spotify'daki sıra",
            listSortAdded: "Son eklenen",
            listSortSize: "En çok şarkı",
            listReverse: "Ters çevir",
            playedAgo: "Çalındı: {when}",
            addedAgo: "Son ekleme: {when}",
            neverPlayed: "Henüz çalınmadı",
            onlyAll: "Tüm playlistler",
            onlyOwn: "Yalnızca seninkiler",
            onlyShared: "Paylaşılanlar",
            onlyCopies: "Kopya olanlar",
            onlyStale: "Yarım yıldır çalınmayanlar",
            onlyEmpty: "Boş olanlar",
            logListFacts:
                "Playlisti en son ne zaman çaldın|Playlistler sekmesi her birinin ne zaman çalındığını ve ne zaman şarkı eklendiğini gösterir. Buna, boyuta veya Spotify'daki sıraya göre sırala, sırayı ters çevir ya da yalnızca paylaşılan, boş veya uzun süredir çalınmayanları göster.",
            logLarge:
                "Çok büyük kütüphaneler için|909 playlist ve 59.757 şarkıyla test edildi. Düzenli kontrol yalnızca değişeni kaydeder, ayarları açmak artık Spotify'ı dondurmaz.",
            listDragHint: "Kendi sıranı oluşturmak için playlistleri fareyle sürükle.",
            ticksKey: "Tikle",
            keyMoveRow: "Satırlar arasında gezinir",
            logListOrder:
                "Kendi sıran, liste veya ızgara|Playlistleri sürükleyerek kendi sırana diz ya da ada veya son çalınana göre sırala. Tik ekranını liste veya ızgara olarak göster, Son kullanılanlar bölümünü kapat. Aramada ok tuşlarıyla gez, Boşluk ile tikle, Enter ile kaydet.",
            logTosses:
                "Her yerde çöp kutusu|Sildiğin şarkılar her görünümde ve her sayfada çöp kutusuna düşer, geri alınca içinden çıkar. Eklediğin veya taşıdığın şarkı da playlistinin kapağına girer.",
            logSongs:
                "Seçtiğin tüm şarkıları gör|Birden fazla şarkı seçiliyken adın yanındaki +3'e tıkla, liste ne kadar uzun olursa olsun hepsini gör.",
            newPlaylist: "Yeni playlist",
            newPlaylistNamed: "Yeni playlist: {name}",
            newPlaylistName: "Yeni playlistin adı",
            newPlaylistAdd: "Kullan",
            newPlaylistHint:
                "Kaydedince veya taşıyınca oluşturulur. Geri alırsan şarkılar çıkar, boş playlist kalır.",
            logNewList:
                "Yeni playlist aç|Şarkıları henüz olmayan bir playliste ekle veya taşı. Playlist seçtiğin her yerde bir ad yazman yeter.",
            logPower:
                "Arama çubuğu|Ctrl+Space Spotify'ın ortasında bir arama çubuğu açar. Şarkı veya playlist bul, çalan şarkıyı ona ekle, istediğin temizliğe veya sayfaya geç. Tuşları ayarlardan değiştirebilirsin.",
            logPlaylist:
                "Playlistin içini aç|Playlistler sekmesinde bir playliste tıkla: şarkıları süz, ara, sırala, kimin eklediğini gör. Tiklediklerini sil, taşı veya başka yere ekle.",
            logMoveMany:
                "Temizlerken taşı|Temizlik'te tiklediğin şarkıları silmek yerine başka bir playliste taşıyabilirsin.",
            logKeys:
                "Daha çok kısayol|Shift+T çalan şarkıyı playlistlere ekler. Panelde tuşlarla ekler, taşır, geri alır ve ararsın. Tüm liste ayarlarda.",
            addedTag: "{name} listesine eklendi",
            logTicks:
                "Tik kutulu playlist listesi|Şarkıya sağ tıkla, bütün playlistlerini gör. Eklemek için işaretle, çıkarmak için işareti kaldır, hepsini birden kaydet. Arama anında sonuç verir.",
            moveTo: "Playliste taşı",
            moveTitle: "Hangi playliste taşınsın?",
            movingTo: "{name} listesine taşınır",
            moveStop: "Taşımaktan vazgeç",
            slideMove: "Taşımak için kaydır",
            moveCount: "Taşı ({count})",
            moveAsk: "{name} listesine taşınsın mı?",
            movedDone: '"{name}", {playlist} listesine taşındı.',
            moveHas: "Zaten orada",
            moveFailed: "{name} listesine eklenemedi. Hiçbir şey silinmedi.",
            movedTag: "{name} listesine taşındı",
            sharedMark: "Ortak playlist",
            sharedNote: "Ortak: herkes için silinir",
            sharedOffLabel: "Ortak playlistler işaretsiz gelsin",
            sharedOffDesc:
                "Silinen şarkı oradaki herkes için gider, bu yüzden kendin işaretlersin.",
            versionsLabel: "Farklı sürümleri bul",
            versionsDesc:
                "Aynı şarkının single, albüm ve remaster sürümlerini Temizlik'te gösterir.",
            importJson: "İçe aktar",
            importDone: "Eklenen kayıt: {count}",
            importError: "Bu dosya dışa aktarılmış bir geçmiş değil.",
            copiesCount: "Fazla kopya: {count}",
            copiesSummary: "Fazla kopya: {count} • Playlist: {playlists}",
            copiesHint: "Her şarkının bir kopyası playlistte kalır.",
            copiesEmpty: "Hiçbir playlistte aynı şarkı iki kez yok.",
            copiesRemoved: "Silinen fazla kopya: {count}",
            copiesFailed: "Temizlenemedi: {list}",
            controlsSection: "Kontroller",
            shortcutLabel: "Klavye kısayolu",
            shortcutDesc: "Çalan şarkının panelini açar ve kapatır",
            shortcutHint: "Yeni tuşa bas. Backspace kapatır, Esc vazgeçer.",
            shortcutOff: "Kapalı",
            skipLabel: "Silince geç",
            skipDesc: "Çalan şarkıyı silince sonraki şarkıya geçer",
            copyStays: "Kalır",
            copyGoes: "Silinir",
            slideCopies: "Fazlaları sil",
            copiesPick: "Yalnızca birini temizlemek için playliste tıkla.",
            copiesEmptyOne: "Bu playlistte kopya yok.",
            copiesMenu: "Kopyaları bul",
            back: "Geri",
            guideText: "Bir şarkıyı tüm playlistlerinden tek seferde siler.",
            guideLater: "Bu listeyi ayarlarda bulabilirsin.",
            guideStart: "Başla",
            keysAll: "Tüm kısayollar",
            keySpace: "Boşluk",
            keyRightClick: "Sağ tık",
            keyTick: "İmlecin altındaki satırı işaretler",
            keyLock: "O playlisti kilitler veya açar",
            keyOpen: "O playlisti Spotify'da açar",
            keyClose: "Paneli kapatır",
            keyMenu: "Şarkılarda siler, playlistte kopyaları bulur",
            tabPlaylists: "Playlistler",
            playlistsSummary: "Playlist: {count} • Kilitli: {locked}",
            playlistsSearch: "Playlist ara",
            onlyLocked: "Yalnızca kilitliler",
            viewGrid: "Izgara olarak göster",
            viewList: "Liste olarak göster",
            lockHint: "Açmak için playliste tıkla. Asma kilit onu kilitler.",
            noLocked: "Henüz kilitli playlist yok.",
            copiesLockedHint: "Bu playlist kilitli, buradan hiçbir şey silinmez.",
            copiesEmptyOpen: "Yalnızca kilitli playlistlerde kopya var.",
            updateSection: "Sürüm",
            versionRow: "Sürüm {version}",
            updateNone: "Güncel",
            updateOut: "{version} çıktı",
            updateGet: "Sende {version} var. Yeni dosyayı indirip tekrar kur.",
            updateRestart: "Sende {version} var. Yenisi için Spotify'ı yeniden başlat.",
            updateSoon: "{version} bir saat içinde geliyor",
            updateFailed: "Denetlenemedi",
            updateLabel: "Güncellemeleri denetle",
            updateDesc: "Yeni sürüm var mı diye günde bir kez GitHub'a bakar.",
            aboutSection: "Hakkında",
            aboutDesc:
                "Bir şarkıyı tüm playlistlerinden tek seferde siler, vazgeçersen geri koyar.",
            feedbackSection: "Geri bildirim",
            feedbackProblem: "Sorun",
            feedbackIdea: "Öneri",
            feedbackProblemHint: "Ne oldu, ne olmasını bekliyordun?",
            feedbackIdeaHint: "Ne daha iyi olurdu?",
            feedbackAdds: "Mesajına eklenir: {info}",
            feedbackNote: "GitHub'da, oradaki hesabınla gönderirsin. Herkes okuyabilir.",
            feedbackSend: "GitHub'da devam et",
            feedbackOpened: "Tarayıcında açıldı. Oradan gönder.",
            projectsSection: "Diğer projeler",
            projectV0: "Last.fm istatistikleri, kolajlar ve canlı dinleme odaları.",
            projectWaveform: "Spotify masaüstü için dalga biçimli ilerleme çubuğu.",
            projectObserver: "Ne kadar izlediğini kanal kanal gör.",
            copiesRestoring: "Geri konuyor: {done} / {total}",
            restoreSafe: "Spotify kapanırsa sonraki açılışta kaldığı yerden sürer.",
            restoreResumed: "Yarıda kalan geri alma tamamlanıyor.",
            statPlaylists: "Playlist",
            statSongs: "Farklı şarkı",
            statSize: "Diskte, yaklaşık",
            indexChecked: "Son kontrol: {time}",
            indexEmpty: "Boş. Sonraki tarama yeniden doldurur.",
            indexClear: "Temizle",
            indexAsk:
                "İndeks temizlensin mi? Playlistlerin, kilitlerin ve geçmişin kalır. Sonraki tarama daha uzun sürer.",
            indexCleared: "Playlist indeksi temizlendi.",
            tabStats: "İstatistikler",
            statsSince: "{date} tarihinden beri",
            statsTotal: "yer temizlendi",
            statSongsRemoved: "Silinen şarkı",
            statCopies: "Fazla kopya",
            statLists: "Temizlenen playlist",
            statsDays: "Son 5 hafta",
            statsTop: "En çok temizlenenler",
            statsEmpty: "Henüz bir şey temizlenmedi. İlk temizliğin burada görünür.",
            supportTitle: "İşine yaradı mı?",
            supportPitch:
                "Bunu tek başıma yapıyorum ve herkese ücretsiz. Seni biraz uğraştan kurtardıysa bana bir kahve ısmarlayabilirsin.",
            supportLater: "Şimdi değil",
            indexClearRow: "İndeksi temizle",
            removeAsk: "{count} yerden kaldırılsın mı?",
            copiesAsk: "{count} fazla kopya silinsin mi?",
            statsInfo: "Geri aldıkların sayılmaz. Sayılar bu bilgisayarda kalır.",
            lockMarkLabel: "Playlist sayfasında kilit",
            lockMarkDesc:
                "Kilitlediğin playlistlerin sayfasında adın üstünde kilit gösterir. Diğerlerinde bir şey görünmez.",
            lockMarkTooltip: "Who Added This?!: kilitli. Yönetmek için tıkla.",
            supportLike: "Beğendiysen projeyi destekle",
            dayForgotten: "Geçmişte artık olmayan: {count}",
            dayEmpty: "Bu gün temizlik yapılmadı.",
            clearedText: "fazla kopya temizlendi",
            clearedFrom: "Playlist: {count}",
            clearedRest: "Kalanları göster ({count})",
            statsLastWeek: "yer geçen hafta temizlendi",
            tabHistory: "Geçmiş",
            tabSettings: "Ayarlar",
            settingsTitle: "Ayarlar",
            appearanceSection: "Görünüm (Tema)",
            indexSection: "Playlist İndeksi",
            rescanNow: "Şimdi Tara",
            rescanDone: "Playlist indeksi güncellendi ({count} playlist).",
            languageSection: "Dil",
            languageAuto: "Spotify ile aynı",
            accentSection: "Renk",
            accentNames:
                "Spotify Original|Spotify Original (Göçük)|Kırmızı|Turuncu|Kehribar|Yeşil|Camgöbeği|Mavi|Çivit mavisi|Mor|Pembe|Grafit",
            badgeSection: "Sayaçlar",
            playEgg: "Easter egg'i oynat",
            includeLikedLabel: "Beğenilen Şarkıları sayıma dahil et",
            includeLikedDesc: "Beğenilenlerdeyse sayaca +1 ekle",
            rowCountLabel: "Şarkı listelerinde sayı",
            rowCountDesc:
                "İki ve daha çok yerde olan şarkıların sayısını ekle düğmesinin yanında göster",
            rowCountTooltip: "{count} yerde kayıtlı. Temizlemek için tıkla.",
            unknownTrack: "Bilinmeyen Şarkı",
            unknownArtist: "Bilinmeyen Sanatçı",
            untitledPlaylist: "Adsız Playlist",
        },
        es: {
            appName: "Who Added This?!",
            contextRemove: "Eliminar de todas las playlists",
            unreadable:
                "No se pudieron leer {count} playlists. Vuelve a escanear para comprobarlas.",
            restoreNote:
                "Al deshacer, la canción vuelve a su lugar anterior. Su fecha de adición será nueva.",
            playbarTooltipCount: "En {count} playlists • Haz clic para abrir",
            playbarTooltipOne: "En 1 playlist • Haz clic para abrir",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "Tiras, desliza para cortar",
            slideRemove: "Desliza para eliminar",
            protectedSection: "Playlists bloqueadas",
            protectedDesc:
                "Una playlist bloqueada empieza sin marcar y pregunta antes de marcarla.",
            protect: "Bloquear",
            unprotect: "Desbloquear",
            lockedAsk: "Bloqueada. ¿Quitarla también aquí?",
            yes: "Sí",
            no: "No",
            openPlaylist: "Abrir playlist",
            openTrack: "Abrir canción",
            supportShort: "Invítame a un café",
            skinPiano: "Piano Black",
            skinPianoDesc: "Casi negro, máximo contraste",
            skinTactile: "Tactile",
            skinTactileDesc: "Gris oscuro con botones en relieve",
            skinGlass: "Glass",
            skinGlassDesc: "Translúcido, difumina el fondo",
            skinNative: "Spotify Native",
            skinNativeDesc: "Plano, usa los colores de tu tema",
            scanning: "Escaneando...",
            scanningProgress: "Escaneando ({progress})...",
            scanningAlready: "Ya hay un escaneo en curso...",
            invalidTrack: "No se seleccionó una canción válida.",
            noPlayingTrack: "No hay ninguna canción reproduciéndose.",
            notFound: '"{name}" no se encontró en Tus me gusta ni en tus playlists.',
            scanError: "Ocurrió un error al escanear.",
            foundInMany: "Guardada en",
            selectAll: "Seleccionar todo",
            deselectAll: "Deseleccionar todo",
            likedSongs: "Canciones que te gustan",
            likedBadge: "Me gusta",
            cancel: "Cancelar",
            removeCount: "Eliminar ({count})",
            removing: "Eliminando...",
            removedSuccessOne: '"{name}" eliminada de 1 lugar.',
            removedSuccessMany: '"{name}" eliminada de {count} lugares.',
            removedPartial: "Eliminada de {removed}, falló en {failed}.",
            historySummary: "{tracks} canciones • {playlists} playlists",
            searchPlaceholder: "Buscar canción, artista o playlist...",
            historyEmpty: "Aún no hay canciones eliminadas.",
            historyNoMatch: "No se encontraron coincidencias.",
            undo: "Deshacer",
            undoTooltip: "Restaurar canción a todos los lugares anteriores",
            restoredBadge: "Restaurada",
            restoredSuccess: '"{name}" restaurada a sus ubicaciones anteriores.',
            restoredPartial: "No se pudo restaurar en: {list}",
            deleteRecord: "Eliminar registro",
            exportJson: "Exportar JSON",
            exportSuccess: "Historial exportado como JSON.",
            exportError: "Error al exportar.",
            clearHistory: "Borrar",
            confirmClear: "¿Confirmar?",
            historyCleared: "Historial borrado.",
            close: "Cerrar",
            refresh: "Reescanear playlists",
            refreshing: "Reescaneando...",
            supportProject: "Apoyar el proyecto",
            tabPurge: "Canción actual",
            tabCopies: "Duplicados",
            tabCleanup: "Limpieza",
            kindOthers: "De otros",
            othersHint: "Canciones que otra persona añadió a tus playlists.",
            othersEmpty: "Nadie más ha añadido canciones.",
            periodOlder: "Hace más de {years}",
            periodIn: "Añadidas en {year}",
            periodOlderTitle: "Añadidas hace más de",
            periodInTitle: "Añadidas en el año",
            periodOwn: "Otro número de años",
            yearsLess: "Un año menos",
            yearsMore: "Un año más",
            keptTracks: "Conservadas",
            keptEmpty: "Todavía no has conservado ninguna canción.",
            keptDone: "Conservada: {name}",
            keptBack: "Volver a preguntar",
            byAnyone: "Añadidas por cualquiera",
            byOthers: "Añadidas por otros",
            byName: "Añadidas por {name}",
            newsTitle: "Novedades",
            newsUpdated: "Actualizado de {from} a {version}",
            newsDesc: "Qué cambió en cada versión",
            logCleanup:
                "Un solo lugar para limpiar|Duplicados, otras versiones de una canción, canciones no disponibles y olvidadas, todo en la pestaña Limpieza. También puedes comparar dos playlists.",
            logCopies:
                "Encuentra más duplicados|A veces Spotify da varios ID a una misma grabación. Ahora esas copias cuentan como duplicados. Si la primera no se puede reproducir, se queda una que sí.",
            logPeople:
                "Mira quién añadió una canción|Si fue otra persona, ves su foto, su nombre y la fecha. También puedes limpiar lo que añadió una persona.",
            logMove:
                "Mover a una playlist|Saca una canción de sus playlists y ponla en otra en un solo paso.",
            logShared:
                "Playlists compartidas a salvo|Duplicados y Comparar no las tocan hasta que lo permitas. Una nota avisa cuando lo que quitas desaparece para todos.",
            cleanShared: "Limpiar mis playlists compartidas",
            cleanJoined: "Limpiar playlists de otras personas",
            cleanGone: "Lo que quites desaparece para todos.",
            logPlace:
                "Directo a su sitio|Haz clic en una portada y Spotify se desplaza hasta la canción en la playlist.",
            logHistory:
                "Un historial más claro|Indica qué limpieza quitó cada cosa, y puedes volver a importar un historial exportado.",
            logNews:
                "Las novedades, aquí|Tras actualizar ves qué cambió desde tu última versión. La lista está siempre en los ajustes.",
            logFeedback:
                "Formulario de comentarios|Informa de un problema o propón una idea desde los ajustes.",
            logButton: "Botón de actualización|Aparece en el panel cuando sale una versión nueva.",
            logSmall:
                "Paneles pequeños|Los botones y textos encajan mejor cuando el panel es pequeño.",
            logVersion: "Versión en los ajustes|Mira qué versión tienes y si hay una más nueva.",
            logCheck:
                "Comprobación diaria|Una vez al día pregunta a GitHub por versiones nuevas. Puedes desactivarlo.",
            logBadge: "Número de playlists|Ya no se superpone a los botones de otras extensiones.",
            logRemove:
                "Quita una canción de todas partes|De todas las playlists que puedes editar y de Canciones que te gustan, de una vez.",
            logUndo:
                "Deshaz cuando quieras|Al momento o más tarde desde el historial. Las canciones vuelven a su sitio.",
            logOrder:
                "Mantén el orden|Encuentra duplicados, bloquea las playlists que no quieras tocar y mira tus estadísticas.",
            logLooks: "Tu estilo, tu idioma|Cinco estilos, doce colores y 11 idiomas.",
            byMe: "Añadidas por mí",
            scopeTitle: "Playlists de quién",
            scopeMine: "Mías",
            scopeJoined: "De otra persona",
            joinedAsk: "Estas playlists son de otra persona. Lo que quites desaparece para todos los que las usan.",
            joinedShow: "Mostrarlas",
            kindVersions: "Versiones",
            kindUnplayable: "No disponibles",
            kindForgotten: "Olvidadas",
            kindCompare: "Comparar",
            versionsHint:
                "Parecen la misma canción en versiones distintas, como un sencillo y una remasterización. No se marca nada por ti.",
            versionsBadge: "La misma canción, {count} versiones",
            versionsEmpty: "Ninguna playlist tiene dos versiones de una canción.",
            unplayableHint: "Spotify no puede reproducirlas ahora. Algunas pueden volver.",
            unplayableEmpty: "Todas las canciones se pueden reproducir.",
            forgottenHint: "Añadidas hace mucho. Si conservas una, no se vuelve a preguntar.",
            forgottenEmpty: "No queda nada tan antiguo.",
            forgottenKeep: "Conservar",
            showMore: "Mostrar más",
            compareHint: "Canciones que están en las dos playlists. Se quitan de la segunda.",
            comparePick: "Elige una playlist",
            compareEmpty: "Estas playlists no tienen canciones en común.",
            compareSwap: "Intercambiar las playlists",
            lockedLeftOut: "Las playlists bloqueadas no se incluyen.",
            tracksFound: "Canciones: {count}",
            tracksRemoved: "Canciones quitadas: {count}",
            tracksAsk: "¿Quitar {count} canciones?",
            addedByName: "La añadió {name}, {date}",
            addedOn: "Añadida: {date}",
            someone: "Otra persona",
            ticksMenu: "Añadir a playlists o quitar",
            ticksShort: "Añadir",
            ticksHint:
                "Marca una playlist para añadir, desmárcala para quitar. Nada cambia hasta que guardes.",
            ticksHere: "Ya está en",
            ticksRecent: "Usadas recientemente",
            ticksRest: "Otras playlists",
            ticksSome: "algunas",
            ticksSave: "Guardar",
            ticksSaving: "Guardando...",
            ticksSaved: "Guardado: {changes}",
            ticksFailed: "No funcionó: {list}",
            ticksUndone: "Cambios deshechos.",
            ticksWillAdd: "Se añadirá",
            ticksWillRemove: "Se quitará",
            ticksHow: "Marca para añadir, desmarca para quitar",
            emptyAdd: "Añadir a una playlist",
            tracksMoved: "Canciones movidas a {name}: {count}",
            tracksMoveAsk: "¿Mover {count} canciones a {name}?",
            filterLabel: "Mostrar",
            filterAll: "Todas las canciones",
            sortLabel: "Ordenar por",
            sortOrder: "Orden de la playlist",
            sortNewest: "Más recientes primero",
            sortOldest: "Más antiguas primero",
            sortTitle: "Título",
            sortArtist: "Artista",
            sortPerson: "Quién la añadió",
            searchTracks: "Buscar en esta playlist",
            playlistHint:
                "Filtra y ordena las canciones, y marca las que quieras eliminar, mover o añadir a otra.",
            shortcutAddLabel: "Atajo para añadir",
            shortcutAddDesc:
                "Abre las playlists de la canción actual para marcarlas o desmarcarlas",
            keyAdd: "Añadir a playlists",
            keyMove: "Mover a una playlist",
            keyAll: "Marcar o desmarcar todo",
            keyTabs: "Ir a una página del panel",
            keySearch: "Buscar",
            keySave: "Guardar las marcas",
            powerLabel: "Atajo de la barra de búsqueda",
            powerDesc:
                "Abre una barra de búsqueda en el centro de la ventana, para canciones, playlists y todo lo que hace el panel",
            powerPlaceholder: "Busca canciones, playlists y acciones",
            powerSong: "Sonando ahora",
            powerPages: "Ir a",
            powerTracks: "Canciones en tus playlists",
            powerUndo: "Deshacer: {name}",
            powerAdd: "Añadir la canción que suena",
            powerOpen: "Abrir",
            listSortName: "Nombre",
            listSortOwn: "Tu propio orden",
            listSortPlayed: "Última reproducción",
            listSortSpotify: "Orden en Spotify",
            listSortAdded: "Último añadido",
            listSortSize: "Más canciones",
            listReverse: "Invertir",
            playedAgo: "Reproducida: {when}",
            addedAgo: "Último añadido: {when}",
            neverPlayed: "Aún sin reproducir",
            onlyAll: "Todas las playlists",
            onlyOwn: "Solo las tuyas",
            onlyShared: "Compartidas",
            onlyCopies: "Con duplicados",
            onlyStale: "Sin reproducir en medio año",
            onlyEmpty: "Vacías",
            logListFacts:
                "Cuándo escuchaste una playlist|La pestaña Playlists muestra cuándo se reprodujo cada una y cuándo se añadió algo. Ordena por eso, por tamaño o como en Spotify, invierte el orden, o muestra solo las compartidas, vacías o que llevan mucho sin sonar.",
            logLarge:
                "Para bibliotecas muy grandes|Probado con 909 playlists y 59.757 canciones. La revisión periódica solo guarda lo que ha cambiado, y abrir los ajustes ya no congela Spotify.",
            listDragHint: "Arrastra una playlist con el ratón para ordenarlas a tu manera.",
            ticksKey: "Marcar",
            keyMoveRow: "Ir de fila en fila",
            logListOrder:
                "Tu orden, lista o cuadrícula|Arrastra las playlists a tu propio orden, u ordénalas por nombre o por lo último que escuchaste. Muestra las casillas en lista o cuadrícula y pliega las usadas hace poco. En la búsqueda, usa las flechas, Espacio para marcar y Enter para guardar.",
            logTosses:
                "La papelera en todas partes|Lo que quitas cae a la papelera en todos los estilos y páginas, y vuelve a salir al deshacer. Lo que añades o mueves cae en la portada de su playlist.",
            logSongs:
                "Mira todas las canciones elegidas|Con varias canciones seleccionadas, pulsa +3 junto al nombre para verlas todas, por larga que sea la lista.",
            newPlaylist: "Nueva playlist",
            newPlaylistNamed: "Nueva playlist: {name}",
            newPlaylistName: "Nombre de la nueva playlist",
            newPlaylistAdd: "Usar",
            newPlaylistHint:
                "Se crea al guardar o mover. Al deshacer salen las canciones, pero la playlist vacía se queda.",
            logNewList:
                "Playlists nuevas|Añade o mueve canciones a una playlist que aún no existe. Escribe un nombre donde elijas una playlist.",
            logPower:
                "Barra de búsqueda|Ctrl+Espacio abre una barra de búsqueda en el centro de Spotify. Busca una canción o una playlist, añádele la canción que suena o ve a cualquier limpieza o página. Puedes cambiar las teclas en los ajustes.",
            logPlaylist:
                "Abre una playlist|Haz clic en una playlist en la pestaña Playlists para filtrar, buscar y ordenar sus canciones o ver quién las añadió. Luego elimina, mueve o copia las que marques.",
            logMoveMany:
                "Mover al limpiar|Las canciones que marques en Limpieza pueden ir a otra playlist en vez de eliminarse.",
            logKeys:
                "Más atajos|Shift+T añade la canción actual a playlists. En el panel hay teclas para añadir, mover, deshacer y buscar. Están todas en los ajustes.",
            addedTag: "Añadida a {name}",
            logTicks:
                "Casillas para tus playlists|Haz clic derecho en una canción para ver todas tus playlists. Marca para añadir, desmarca para quitar y guarda todo a la vez. La búsqueda responde al instante.",
            moveTo: "Mover a una playlist",
            moveTitle: "¿A qué playlist?",
            movingTo: "Se mueve a {name}",
            moveStop: "No mover",
            slideMove: "Desliza para mover",
            moveCount: "Mover ({count})",
            moveAsk: "¿Mover a {name}?",
            movedDone: '"{name}" se movió a {playlist}.',
            moveHas: "Ya está ahí",
            moveFailed: "No se pudo añadir a {name}. No se quitó nada.",
            movedTag: "Movida a {name}",
            sharedMark: "Playlist compartida",
            sharedNote: "Compartida: se quita para todos",
            sharedOffLabel: "Empezar sin marcar las compartidas",
            sharedOffDesc: "Las marcas tú, porque lo que quitas desaparece para todos.",
            versionsLabel: "Buscar otras versiones",
            versionsDesc:
                "Muestra en Limpieza los sencillos, versiones de álbum y remasterizaciones de una misma canción.",
            importJson: "Importar",
            importDone: "Entradas añadidas: {count}",
            importError: "Este archivo no es un historial exportado.",
            copiesCount: "Copias de más: {count}",
            copiesSummary: "Copias de más: {count} • Playlists: {playlists}",
            copiesHint: "Cada canción se queda una vez en la playlist.",
            copiesEmpty: "Ninguna playlist tiene la misma canción dos veces.",
            copiesRemoved: "Copias de más eliminadas: {count}",
            copiesFailed: "No se pudo limpiar: {list}",
            controlsSection: "Controles",
            shortcutLabel: "Atajo de teclado",
            shortcutDesc: "Abre y cierra el panel de la canción actual",
            shortcutHint: "Pulsa la nueva tecla. Retroceso lo desactiva, Esc cancela.",
            shortcutOff: "Desactivado",
            skipLabel: "Saltar tras eliminar",
            skipDesc: "Pasa a la siguiente canción al eliminar la que suena",
            copyStays: "Se queda",
            copyGoes: "Se va",
            slideCopies: "Quitar copias",
            copiesPick: "Abre una playlist para limpiar solo esa.",
            copiesEmptyOne: "Esta playlist no tiene duplicados.",
            copiesMenu: "Buscar duplicados",
            back: "Atrás",
            guideText: "Elimina una canción de todas tus playlists a la vez.",
            guideLater: "Puedes ver esta lista en los ajustes.",
            guideStart: "Empezar",
            keysAll: "Todos los atajos",
            keySpace: "Espacio",
            keyRightClick: "Clic derecho",
            keyTick: "Marca o desmarca la fila bajo el puntero",
            keyLock: "Bloquea o desbloquea esa playlist",
            keyOpen: "Abre esa playlist en Spotify",
            keyClose: "Cierra el panel",
            keyMenu: "En canciones: eliminarlas. En una playlist: buscar duplicados.",
            tabPlaylists: "Playlists",
            playlistsSummary: "Playlists: {count} • Bloqueadas: {locked}",
            playlistsSearch: "Buscar playlists",
            onlyLocked: "Solo bloqueadas",
            viewGrid: "Ver en cuadrícula",
            viewList: "Ver en lista",
            lockHint: "Haz clic en una playlist para abrirla. El candado la bloquea.",
            noLocked: "Aún no hay playlists bloqueadas.",
            copiesLockedHint: "Esta playlist está bloqueada, así que no se elimina nada.",
            copiesEmptyOpen: "Solo las playlists bloqueadas tienen duplicados.",
            updateSection: "Versión",
            versionRow: "Versión {version}",
            updateNone: "Al día",
            updateOut: "Ya está la {version}",
            updateGet: "Tienes la {version}. Descarga el archivo nuevo e instálalo otra vez.",
            updateRestart: "Tienes la {version}. Reinicia Spotify para obtener la nueva.",
            updateSoon: "{version} llega en menos de una hora",
            updateFailed: "No se pudo comprobar",
            updateLabel: "Buscar actualizaciones",
            updateDesc: "Pregunta a GitHub una vez al día si hay una versión nueva.",
            aboutSection: "Acerca de",
            aboutDesc:
                "Quita una canción de todas tus playlists a la vez y la devuelve si cambias de idea.",
            feedbackSection: "Comentarios",
            feedbackProblem: "Problema",
            feedbackIdea: "Idea",
            feedbackProblemHint: "¿Qué pasó y qué esperabas?",
            feedbackIdeaHint: "¿Qué lo haría mejor?",
            feedbackAdds: "Se añade a tu mensaje: {info}",
            feedbackNote: "Lo envías en GitHub con tu cuenta. Cualquiera puede leerlo.",
            feedbackSend: "Continuar en GitHub",
            feedbackOpened: "Se abrió en tu navegador. Envíalo desde allí.",
            projectsSection: "Otros proyectos",
            projectV0: "Estadísticas de Last.fm, collages y salas de escucha en vivo.",
            projectWaveform: "Una barra de progreso con forma de onda para Spotify de escritorio.",
            projectObserver: "Mira cuánto ves, canal por canal.",
            copiesRestoring: "Devolviendo: {done} de {total}",
            restoreSafe: "Si Spotify se cierra, continúa al volver a abrirlo.",
            restoreResumed: "Terminando la restauración interrumpida.",
            statPlaylists: "Playlists",
            statSongs: "Canciones distintas",
            statSize: "En disco, aprox.",
            indexChecked: "Comprobado: {time}",
            indexEmpty: "Vacío. El próximo escaneo lo llena.",
            indexClear: "Vaciar",
            indexAsk:
                "¿Vaciar el índice? Tus playlists, bloqueos e historial se conservan. El próximo escaneo tardará más.",
            indexCleared: "Índice de playlists vaciado.",
            tabStats: "Estadísticas",
            statsSince: "Desde el {date}",
            statsTotal: "lugares limpiados en total",
            statSongsRemoved: "Canciones quitadas",
            statCopies: "Copias de más",
            statLists: "Playlists limpiadas",
            statsDays: "Últimas 5 semanas",
            statsTop: "Las más limpiadas",
            statsEmpty: "Aún no se ha limpiado nada. Tu primera limpieza aparecerá aquí.",
            supportTitle: "¿Te ha servido?",
            supportPitch:
                "Hago esto por mi cuenta y es gratis para todos. Si te ha ahorrado tiempo, puedes invitarme a un café.",
            supportLater: "Ahora no",
            indexClearRow: "Vaciar el índice",
            removeAsk: "¿Quitar de {count} lugares?",
            copiesAsk: "¿Quitar {count} copias de más?",
            statsInfo: "Lo que deshaces no cuenta. Los números se quedan en este ordenador.",
            lockMarkLabel: "Candado en las playlists",
            lockMarkDesc:
                "Muestra un candado sobre el nombre en las páginas de las playlists que bloqueaste. En las demás no aparece nada.",
            lockMarkTooltip: "Who Added This?!: bloqueada. Haz clic para gestionarla.",
            supportLike: "¿Te gusta? Apoya el proyecto",
            dayForgotten: "Ya no está en el historial: {count}",
            dayEmpty: "Este día no se limpió nada.",
            clearedText: "copias de más eliminadas",
            clearedFrom: "Playlists: {count}",
            clearedRest: "Mostrar el resto ({count})",
            statsLastWeek: "lugares limpiados la semana pasada",
            tabHistory: "Historial",
            tabSettings: "Ajustes",
            settingsTitle: "Ajustes",
            appearanceSection: "Apariencia",
            indexSection: "Índice de playlists",
            rescanNow: "Escanear ahora",
            rescanDone: "Índice actualizado ({count} playlists).",
            languageSection: "Idioma",
            languageAuto: "Igual que Spotify",
            accentSection: "Color",
            accentNames:
                "Spotify Original|Spotify Original (Hundido)|Rojo|Naranja|Ámbar|Verde|Verde azulado|Azul|Índigo|Morado|Rosa|Grafito",
            badgeSection: "Contadores",
            playEgg: "Abrir el easter egg",
            includeLikedLabel: "Incluir Canciones que te gustan",
            includeLikedDesc: "Sumar +1 al contador si está en Me gusta",
            rowCountLabel: "Números en las listas",
            rowCountDesc:
                "Muestra junto al botón de añadir en cuántos sitios está una canción, a partir de dos",
            rowCountTooltip: "Guardada en {count} sitios. Haz clic para limpiar.",
            unknownTrack: "Canción desconocida",
            unknownArtist: "Artista desconocido",
            untitledPlaylist: "Playlist sin título",
        },
        pt: {
            appName: "Who Added This?!",
            contextRemove: "Remover de todas as playlists",
            unreadable:
                "Não foi possível ler {count} playlists. Verifique novamente para incluí-las.",
            restoreNote:
                "Ao desfazer, a música volta para o lugar anterior. A data de adição será nova.",
            playbarTooltipCount: "Em {count} playlists • Clique para abrir",
            playbarTooltipOne: "Em 1 playlist • Clique para abrir",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "Tiras, deslize para cortar",
            slideRemove: "Deslize para remover",
            protectedSection: "Playlists bloqueadas",
            protectedDesc:
                "Uma playlist bloqueada começa desmarcada e pergunta antes de ser marcada.",
            protect: "Bloquear",
            unprotect: "Desbloquear",
            lockedAsk: "Bloqueada. Remover daqui também?",
            yes: "Sim",
            no: "Não",
            openPlaylist: "Abrir playlist",
            openTrack: "Abrir música",
            supportShort: "Me pague um café",
            skinPiano: "Piano Black",
            skinPianoDesc: "Quase preto, contraste máximo",
            skinTactile: "Tactile",
            skinTactileDesc: "Cinza-escuro com botões em relevo",
            skinGlass: "Glass",
            skinGlassDesc: "Translúcido, desfoca o fundo",
            skinNative: "Spotify Native",
            skinNativeDesc: "Plano, usa as cores do seu tema",
            scanning: "Verificando...",
            scanningProgress: "Verificando ({progress})...",
            scanningAlready: "Verificação já em andamento...",
            invalidTrack: "Nenhuma música válida selecionada.",
            noPlayingTrack: "Nenhuma música está tocando no momento.",
            notFound: '"{name}" não foi encontrada nas Músicas Curtidas nem nas suas playlists.',
            scanError: "Ocorreu um erro durante a verificação.",
            foundInMany: "Salva em",
            selectAll: "Selecionar tudo",
            deselectAll: "Desmarcar tudo",
            likedSongs: "Músicas Curtidas",
            likedBadge: "Curtidas",
            cancel: "Cancelar",
            removeCount: "Remover ({count})",
            removing: "Removendo...",
            removedSuccessOne: '"{name}" removida de 1 lugar.',
            removedSuccessMany: '"{name}" removida de {count} lugares.',
            removedPartial: "Removida de {removed}, falhou em {failed}.",
            historySummary: "{tracks} músicas • {playlists} playlists",
            searchPlaceholder: "Buscar música, artista ou playlist...",
            historyEmpty: "Nenhuma música removida ainda.",
            historyNoMatch: "Nenhum registro encontrado.",
            undo: "Desfazer",
            undoTooltip: "Restaurar música para todos os locais removidos",
            restoredBadge: "Restaurada",
            restoredSuccess: '"{name}" restaurada aos locais anteriores.',
            restoredPartial: "Não foi possível restaurar em: {list}",
            deleteRecord: "Excluir registro",
            exportJson: "Exportar JSON",
            exportSuccess: "Histórico exportado como JSON.",
            exportError: "Falha ao exportar.",
            clearHistory: "Limpar",
            confirmClear: "Confirmar?",
            historyCleared: "Histórico limpo.",
            close: "Fechar",
            refresh: "Reescanear playlists",
            refreshing: "Reescaneando...",
            supportProject: "Apoiar o projeto",
            tabPurge: "Música atual",
            tabCopies: "Duplicadas",
            tabCleanup: "Limpeza",
            kindOthers: "De outros",
            othersHint: "Músicas que outra pessoa adicionou às suas playlists.",
            othersEmpty: "Ninguém mais adicionou músicas.",
            periodOlder: "Há mais de {years}",
            periodIn: "Adicionadas em {year}",
            periodOlderTitle: "Adicionadas há mais de",
            periodInTitle: "Adicionadas no ano",
            periodOwn: "Outro número de anos",
            yearsLess: "Um ano a menos",
            yearsMore: "Um ano a mais",
            keptTracks: "Mantidas",
            keptEmpty: "Você ainda não manteve nenhuma música.",
            keptDone: "Mantida: {name}",
            keptBack: "Perguntar de novo",
            byAnyone: "Adicionadas por qualquer pessoa",
            byOthers: "Adicionadas por outros",
            byName: "Adicionadas por {name}",
            newsTitle: "Novidades",
            newsUpdated: "Atualizado de {from} para {version}",
            newsDesc: "O que mudou em cada versão",
            logCleanup:
                "Um só lugar para limpar|Duplicadas, outras versões de uma música, músicas indisponíveis e esquecidas, tudo na aba Limpeza. Lá também dá para comparar duas playlists.",
            logCopies:
                "Encontra mais duplicadas|Às vezes o Spotify dá vários IDs à mesma gravação. Agora essas cópias contam como duplicadas. Se a primeira não puder tocar, fica uma que toca.",
            logPeople:
                "Veja quem adicionou|Se foi outra pessoa, você vê a foto, o nome e a data. Também dá para limpar o que uma pessoa adicionou.",
            logMove:
                "Mover para uma playlist|Tire uma música das playlists e coloque em outra em um só passo.",
            logShared:
                "Playlists compartilhadas protegidas|Duplicadas e Comparar não mexem nelas até você permitir. Um aviso mostra quando a remoção vale para todos.",
            cleanShared: "Limpar minhas playlists compartilhadas",
            cleanJoined: "Limpar playlists de outras pessoas",
            cleanGone: "O que você remover some para todos.",
            logPlace:
                "Direto ao lugar certo|Clique em uma capa e o Spotify rola até a música na playlist.",
            logHistory:
                "Histórico mais claro|Ele diz qual limpeza removeu o quê, e você pode importar de volta um histórico exportado.",
            logNews:
                "As novidades, aqui|Depois de atualizar, você vê o que mudou desde a sua última versão. A lista fica sempre nas configurações.",
            logFeedback:
                "Formulário de feedback|Relate um problema ou sugira uma ideia nas configurações.",
            logButton: "Botão de atualização|Aparece no painel quando sai uma versão nova.",
            logSmall: "Painéis pequenos|Botões e textos cabem melhor quando o painel é pequeno.",
            logVersion: "Versão nas configurações|Veja qual versão você tem e se há uma mais nova.",
            logCheck:
                "Verificação diária|Uma vez por dia pergunta ao GitHub por versões novas. Você pode desativar.",
            logBadge: "Número de playlists|Não fica mais por cima dos botões de outras extensões.",
            logRemove:
                "Remova uma música de tudo|De todas as playlists que você pode editar e das Músicas Curtidas, de uma vez.",
            logUndo:
                "Desfaça quando quiser|Na hora ou depois, pelo histórico. As músicas voltam ao lugar antigo.",
            logOrder:
                "Mantenha a ordem|Encontre duplicadas, bloqueie playlists que não quer mexer e veja suas estatísticas.",
            logLooks: "Seu visual, seu idioma|Cinco visuais, doze cores e 11 idiomas.",
            byMe: "Adicionadas por mim",
            scopeTitle: "Playlists de quem",
            scopeMine: "Minhas",
            scopeJoined: "De outra pessoa",
            joinedAsk: "Estas playlists são de outra pessoa. O que você remover some para todos que as usam.",
            joinedShow: "Mostrar",
            kindVersions: "Versões",
            kindUnplayable: "Indisponíveis",
            kindForgotten: "Esquecidas",
            kindCompare: "Comparar",
            versionsHint:
                "Parecem a mesma música em versões diferentes, como um single e uma remasterização. Nada é marcado por você.",
            versionsBadge: "A mesma música, {count} versões",
            versionsEmpty: "Nenhuma playlist tem duas versões de uma música.",
            unplayableHint: "O Spotify não consegue tocar estas agora. Algumas podem voltar.",
            unplayableEmpty: "Todas as músicas podem ser tocadas.",
            forgottenHint:
                "Adicionadas há muito tempo. Se você mantiver uma, não perguntamos de novo.",
            forgottenEmpty: "Não sobrou nada tão antigo.",
            forgottenKeep: "Manter",
            showMore: "Mostrar mais",
            compareHint: "Músicas que estão nas duas playlists. Elas saem da segunda.",
            comparePick: "Escolha uma playlist",
            compareEmpty: "Estas playlists não têm músicas em comum.",
            compareSwap: "Trocar as playlists",
            lockedLeftOut: "Playlists bloqueadas ficam de fora.",
            tracksFound: "Músicas: {count}",
            tracksRemoved: "Músicas removidas: {count}",
            tracksAsk: "Remover {count} músicas?",
            addedByName: "{name} adicionou, {date}",
            addedOn: "Adicionada: {date}",
            someone: "Outra pessoa",
            ticksMenu: "Adicionar a playlists ou remover",
            ticksShort: "Adicionar",
            ticksHint:
                "Marque uma playlist para adicionar, desmarque para remover. Nada muda até você salvar.",
            ticksHere: "Já está em",
            ticksRecent: "Usadas recentemente",
            ticksRest: "Outras playlists",
            ticksSome: "algumas",
            ticksSave: "Salvar",
            ticksSaving: "Salvando...",
            ticksSaved: "Salvo: {changes}",
            ticksFailed: "Não funcionou: {list}",
            ticksUndone: "Alterações desfeitas.",
            ticksWillAdd: "Será adicionada",
            ticksWillRemove: "Será removida",
            ticksHow: "Marque para adicionar, desmarque para remover",
            emptyAdd: "Adicionar a uma playlist",
            tracksMoved: "Músicas movidas para {name}: {count}",
            tracksMoveAsk: "Mover {count} músicas para {name}?",
            filterLabel: "Mostrar",
            filterAll: "Todas as músicas",
            sortLabel: "Ordenar por",
            sortOrder: "Ordem da playlist",
            sortNewest: "Mais novas primeiro",
            sortOldest: "Mais antigas primeiro",
            sortTitle: "Título",
            sortArtist: "Artista",
            sortPerson: "Quem adicionou",
            searchTracks: "Buscar nesta playlist",
            playlistHint:
                "Filtre e ordene as músicas e marque as que quer remover, mover ou adicionar a outra.",
            shortcutAddLabel: "Atalho para adicionar",
            shortcutAddDesc: "Abre as playlists da música atual para marcar e desmarcar",
            keyAdd: "Adicionar a playlists",
            keyMove: "Mover para uma playlist",
            keyAll: "Marcar ou desmarcar tudo",
            keyTabs: "Ir para uma página do painel",
            keySearch: "Buscar",
            keySave: "Salvar as marcações",
            powerLabel: "Atalho da barra de busca",
            powerDesc:
                "Abre uma barra de busca no centro da janela, para músicas, playlists e tudo o que o painel faz",
            powerPlaceholder: "Busque músicas, playlists e ações",
            powerSong: "Tocando agora",
            powerPages: "Ir para",
            powerTracks: "Músicas nas suas playlists",
            powerUndo: "Desfazer: {name}",
            powerAdd: "Adicionar a música que está tocando",
            powerOpen: "Abrir",
            listSortName: "Nome",
            listSortOwn: "Sua própria ordem",
            listSortPlayed: "Tocadas por último",
            listSortSpotify: "Ordem no Spotify",
            listSortAdded: "Última adição",
            listSortSize: "Mais músicas",
            listReverse: "Inverter",
            playedAgo: "Tocada: {when}",
            addedAgo: "Última adição: {when}",
            neverPlayed: "Ainda não tocada",
            onlyAll: "Todas as playlists",
            onlyOwn: "Só as suas",
            onlyShared: "Compartilhadas",
            onlyCopies: "Com duplicatas",
            onlyStale: "Sem tocar há meio ano",
            onlyEmpty: "Vazias",
            logListFacts:
                "Quando você tocou uma playlist|A aba Playlists mostra quando cada uma foi tocada e quando algo foi adicionado. Ordene por isso, por tamanho ou como no Spotify, inverta a ordem, ou veja só as compartilhadas, vazias ou há muito não tocadas.",
            logLarge:
                "Para bibliotecas muito grandes|Testado com 909 playlists e 59.757 músicas. A verificação regular só grava o que mudou, e abrir as configurações não trava mais o Spotify.",
            listDragHint: "Arraste uma playlist com o mouse para montar sua própria ordem.",
            ticksKey: "Marcar",
            keyMoveRow: "Ir de linha em linha",
            logListOrder:
                "Sua ordem, lista ou grade|Arraste as playlists para a sua própria ordem, ou ordene por nome ou pelo que tocou por último. Mostre as caixas em lista ou grade e recolha as usadas recentemente. Na busca, use as setas, Espaço para marcar e Enter para salvar.",
            logTosses:
                "A lixeira em todo lugar|O que você remove cai na lixeira em todos os visuais e páginas, e sai de novo ao desfazer. O que você adiciona ou move cai na capa da playlist.",
            logSongs:
                "Veja todas as músicas escolhidas|Com várias músicas selecionadas, clique em +3 ao lado do nome para ver todas, por maior que seja a lista.",
            newPlaylist: "Nova playlist",
            newPlaylistNamed: "Nova playlist: {name}",
            newPlaylistName: "Nome da nova playlist",
            newPlaylistAdd: "Usar",
            newPlaylistHint:
                "Ela é criada ao salvar ou mover. Ao desfazer, as músicas saem, mas a playlist vazia fica.",
            logNewList:
                "Playlists novas|Adicione ou mova músicas para uma playlist que ainda não existe. Digite um nome onde você escolhe uma playlist.",
            logPower:
                "Barra de busca|Ctrl+Espaço abre uma barra de busca no centro do Spotify. Encontre uma música ou playlist, adicione a ela a música que está tocando ou vá para qualquer limpeza ou página. Você pode mudar as teclas nos ajustes.",
            logPlaylist:
                "Abra uma playlist|Clique em uma playlist na aba Playlists para filtrar, buscar e ordenar as músicas ou ver quem as adicionou. Depois remova, mova ou copie as que marcar.",
            logMoveMany:
                "Mover ao limpar|As músicas que você marca na Limpeza podem ir para outra playlist em vez de serem removidas.",
            logKeys:
                "Mais atalhos|Shift+T adiciona a música atual a playlists. No painel há teclas para adicionar, mover, desfazer e buscar. A lista está nos ajustes.",
            addedTag: "Adicionada a {name}",
            logTicks:
                "Caixas de seleção para playlists|Clique com o botão direito em uma música para ver todas as suas playlists. Marque para adicionar, desmarque para remover e salve tudo de uma vez. A busca responde na hora.",
            moveTo: "Mover para uma playlist",
            moveTitle: "Para qual playlist?",
            movingTo: "Vai para {name}",
            moveStop: "Não mover",
            slideMove: "Deslize para mover",
            moveCount: "Mover ({count})",
            moveAsk: "Mover para {name}?",
            movedDone: '"{name}" foi movida para {playlist}.',
            moveHas: "Já está lá",
            moveFailed: "Não foi possível adicionar a {name}. Nada foi removido.",
            movedTag: "Movida para {name}",
            sharedMark: "Playlist compartilhada",
            sharedNote: "Compartilhada: sai para todos",
            sharedOffLabel: "Começar com as compartilhadas desmarcadas",
            sharedOffDesc: "Você mesmo marca, porque a remoção vale para todos nelas.",
            versionsLabel: "Encontrar outras versões",
            versionsDesc:
                "Mostra em Limpeza singles, versões de álbum e remasterizações da mesma música.",
            importJson: "Importar",
            importDone: "Entradas adicionadas: {count}",
            importError: "Este arquivo não é um histórico exportado.",
            copiesCount: "Cópias extras: {count}",
            copiesSummary: "Cópias extras: {count} • Playlists: {playlists}",
            copiesHint: "Cada música fica uma vez na playlist.",
            copiesEmpty: "Nenhuma playlist tem a mesma música duas vezes.",
            copiesRemoved: "Cópias extras removidas: {count}",
            copiesFailed: "Não foi possível limpar: {list}",
            controlsSection: "Controles",
            shortcutLabel: "Atalho de teclado",
            shortcutDesc: "Abre e fecha o painel da música atual",
            shortcutHint: "Pressione a nova tecla. Backspace desativa, Esc cancela.",
            shortcutOff: "Desativado",
            skipLabel: "Pular após remover",
            skipDesc: "Toca a próxima música quando você remove a que está tocando",
            copyStays: "Fica",
            copyGoes: "Sai",
            slideCopies: "Remover cópias",
            copiesPick: "Abra uma playlist para limpar só ela.",
            copiesEmptyOne: "Esta playlist não tem duplicadas.",
            copiesMenu: "Encontrar duplicadas",
            back: "Voltar",
            guideText: "Remove uma música de todas as suas playlists de uma vez.",
            guideLater: "Você encontra esta lista nas configurações.",
            guideStart: "Começar",
            keysAll: "Todos os atalhos",
            keySpace: "Espaço",
            keyRightClick: "Clique direito",
            keyTick: "Marca ou desmarca a linha sob o ponteiro",
            keyLock: "Bloqueia ou desbloqueia essa playlist",
            keyOpen: "Abre essa playlist no Spotify",
            keyClose: "Fecha o painel",
            keyMenu: "Em músicas: remover. Em uma playlist: encontrar duplicadas.",
            tabPlaylists: "Playlists",
            playlistsSummary: "Playlists: {count} • Bloqueadas: {locked}",
            playlistsSearch: "Buscar playlists",
            onlyLocked: "Só bloqueadas",
            viewGrid: "Mostrar em grade",
            viewList: "Mostrar em lista",
            lockHint: "Clique em uma playlist para abri-la. O cadeado a bloqueia.",
            noLocked: "Nenhuma playlist bloqueada ainda.",
            copiesLockedHint: "Esta playlist está bloqueada, então nada é removido.",
            copiesEmptyOpen: "Só playlists bloqueadas têm duplicadas.",
            updateSection: "Versão",
            versionRow: "Versão {version}",
            updateNone: "Atualizada",
            updateOut: "A {version} saiu",
            updateGet: "Você tem a {version}. Baixe o arquivo novo e instale de novo.",
            updateRestart: "Você tem a {version}. Reinicie o Spotify para receber a nova.",
            updateSoon: "{version} chega em até uma hora",
            updateFailed: "Não foi possível verificar",
            updateLabel: "Verificar atualizações",
            updateDesc: "Pergunta ao GitHub uma vez por dia se há uma versão nova.",
            aboutSection: "Sobre",
            aboutDesc:
                "Remove uma música de todas as suas playlists de uma vez e a devolve se você mudar de ideia.",
            feedbackSection: "Feedback",
            feedbackProblem: "Problema",
            feedbackIdea: "Ideia",
            feedbackProblemHint: "O que aconteceu e o que você esperava?",
            feedbackIdeaHint: "O que deixaria melhor?",
            feedbackAdds: "Vai junto com a mensagem: {info}",
            feedbackNote: "Você envia pelo GitHub, com a sua conta. Qualquer pessoa pode ler.",
            feedbackSend: "Continuar no GitHub",
            feedbackOpened: "Aberto no navegador. Envie por lá.",
            projectsSection: "Outros projetos",
            projectV0: "Estatísticas do Last.fm, colagens e salas de audição ao vivo.",
            projectWaveform: "Uma barra de progresso em forma de onda para o Spotify Desktop.",
            projectObserver: "Veja quanto você assiste, canal por canal.",
            copiesRestoring: "Devolvendo: {done} de {total}",
            restoreSafe: "Se o Spotify fechar, continua na próxima abertura.",
            restoreResumed: "Concluindo a restauração interrompida.",
            statPlaylists: "Playlists",
            statSongs: "Músicas diferentes",
            statSize: "Em disco, aprox.",
            indexChecked: "Verificado: {time}",
            indexEmpty: "Vazio. A próxima varredura preenche de novo.",
            indexClear: "Limpar",
            indexAsk:
                "Limpar o índice? Suas playlists, bloqueios e histórico ficam. A próxima varredura demora mais.",
            indexCleared: "Índice de playlists limpo.",
            tabStats: "Estatísticas",
            statsSince: "Desde {date}",
            statsTotal: "lugares limpos no total",
            statSongsRemoved: "Músicas removidas",
            statCopies: "Cópias extras",
            statLists: "Playlists limpas",
            statsDays: "Últimas 5 semanas",
            statsTop: "As mais limpas",
            statsEmpty: "Nada foi limpo ainda. Sua primeira limpeza aparece aqui.",
            supportTitle: "Isso te ajudou?",
            supportPitch:
                "Faço isto por conta própria, e é grátis para todos. Se te poupou tempo, você pode me pagar um café.",
            supportLater: "Agora não",
            indexClearRow: "Limpar o índice",
            removeAsk: "Remover de {count} lugares?",
            copiesAsk: "Remover {count} cópias extras?",
            statsInfo: "O que você desfez não conta. Os números ficam neste computador.",
            lockMarkLabel: "Cadeado nas playlists",
            lockMarkDesc:
                "Mostra um cadeado acima do nome nas páginas das playlists que você bloqueou. Nas outras não aparece nada.",
            lockMarkTooltip: "Who Added This?!: bloqueada. Clique para gerenciar.",
            supportLike: "Gostou? Apoie o projeto",
            dayForgotten: "Não está mais no histórico: {count}",
            dayEmpty: "Nada foi limpo neste dia.",
            clearedText: "cópias extras removidas",
            clearedFrom: "Playlists: {count}",
            clearedRest: "Mostrar o restante ({count})",
            statsLastWeek: "lugares limpos na semana passada",
            tabHistory: "Histórico",
            tabSettings: "Configurações",
            settingsTitle: "Configurações",
            appearanceSection: "Aparência",
            indexSection: "Índice de playlists",
            rescanNow: "Escanear agora",
            rescanDone: "Índice atualizado ({count} playlists).",
            languageSection: "Idioma",
            languageAuto: "Igual ao Spotify",
            accentSection: "Cor",
            accentNames:
                "Spotify Original|Spotify Original (Rebaixado)|Vermelho|Laranja|Âmbar|Verde|Verde-azulado|Azul|Índigo|Roxo|Rosa|Grafite",
            badgeSection: "Contadores",
            playEgg: "Abrir o easter egg",
            includeLikedLabel: "Incluir Músicas Curtidas",
            includeLikedDesc: "Somar +1 ao contador se estiver curtida",
            rowCountLabel: "Números nas listas",
            rowCountDesc:
                "Mostra ao lado do botão de adicionar em quantos lugares a música está, a partir de dois",
            rowCountTooltip: "Salva em {count} lugares. Clique para limpar.",
            unknownTrack: "Música desconhecida",
            unknownArtist: "Artista desconhecido",
            untitledPlaylist: "Playlist sem título",
        },
        de: {
            appName: "Who Added This?!",
            contextRemove: "Aus allen Playlists entfernen",
            unreadable:
                "{count} Playlists konnten nicht gelesen werden. Scanne erneut, um sie zu prüfen.",
            restoreNote:
                "Rückgängig setzt den Titel an seine alte Stelle zurück. Das Hinzufügedatum ist dann neu.",
            playbarTooltipCount: "In {count} Playlists • Zum Öffnen klicken",
            playbarTooltipOne: "In 1 Playlist • Zum Öffnen klicken",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "Streifen, zum Schneiden ziehen",
            slideRemove: "Zum Entfernen ziehen",
            protectedSection: "Gesperrte Playlists",
            protectedDesc:
                "Eine gesperrte Playlist ist anfangs nicht angehakt und fragt vor dem Anhaken nach.",
            protect: "Sperren",
            unprotect: "Entsperren",
            lockedAsk: "Gesperrt. Auch hier entfernen?",
            yes: "Ja",
            no: "Nein",
            openPlaylist: "Playlist öffnen",
            openTrack: "Titel öffnen",
            supportShort: "Gib mir einen Kaffee aus",
            skinPiano: "Piano Black",
            skinPianoDesc: "Fast schwarz, stärkster Kontrast",
            skinTactile: "Tactile",
            skinTactileDesc: "Dunkelgrau mit erhabenen Tasten",
            skinGlass: "Glass",
            skinGlassDesc: "Durchscheinend, Hintergrund unscharf",
            skinNative: "Spotify Native",
            skinNativeDesc: "Flach, in den Farben deines Themes",
            scanning: "Wird gescannt...",
            scanningProgress: "Wird gescannt ({progress})...",
            scanningAlready: "Scan läuft bereits...",
            invalidTrack: "Kein gültiger Titel ausgewählt.",
            noPlayingTrack: "Derzeit wird kein Titel abgespielt.",
            notFound: '"{name}" wurde weder in Lieblingssongs noch in deinen Playlists gefunden.',
            scanError: "Beim Scannen ist ein Fehler aufgetreten.",
            foundInMany: "Gespeichert in",
            selectAll: "Alle auswählen",
            deselectAll: "Auswahl aufheben",
            likedSongs: "Lieblingssongs",
            likedBadge: "Gefällt mir",
            cancel: "Abbrechen",
            removeCount: "Entfernen ({count})",
            removing: "Wird entfernt...",
            removedSuccessOne: '"{name}" von 1 Ort entfernt.',
            removedSuccessMany: '"{name}" von {count} Orten entfernt.',
            removedPartial: "Von {removed} entfernt, {failed} fehlgeschlagen.",
            historySummary: "{tracks} Titel • {playlists} Playlists",
            searchPlaceholder: "Titel, Künstler oder Playlist suchen...",
            historyEmpty: "Noch keine entfernten Titel.",
            historyNoMatch: "Keine passenden Einträge gefunden.",
            undo: "Rückgängig",
            undoTooltip: "Titel an allen entfernten Orten wiederherstellen",
            restoredBadge: "Wiederhergestellt",
            restoredSuccess: '"{name}" wurde wiederhergestellt.',
            restoredPartial: "Konnte nicht wiederhergestellt werden: {list}",
            deleteRecord: "Eintrag löschen",
            exportJson: "JSON exportieren",
            exportSuccess: "Verlauf als JSON exportiert.",
            exportError: "Export fehlgeschlagen.",
            clearHistory: "Leeren",
            confirmClear: "Bestätigen",
            historyCleared: "Verlauf geleert.",
            close: "Schließen",
            refresh: "Playlists neu scannen",
            refreshing: "Wird neu gescannt...",
            supportProject: "Projekt unterstützen",
            tabPurge: "Aktueller Titel",
            tabCopies: "Duplikate",
            tabCleanup: "Aufräumen",
            kindOthers: "Von anderen",
            othersHint: "Titel, die jemand anderes hinzugefügt hat.",
            othersEmpty: "Niemand sonst hat Titel hinzugefügt.",
            periodOlder: "Älter als {years}",
            periodIn: "Aus dem Jahr {year}",
            periodOlderTitle: "Hinzugefügt vor mehr als",
            periodInTitle: "Hinzugefügt im Jahr",
            periodOwn: "Eigene Anzahl Jahre",
            yearsLess: "Ein Jahr weniger",
            yearsMore: "Ein Jahr mehr",
            keptTracks: "Behalten",
            keptEmpty: "Du hast noch keinen Titel behalten.",
            keptDone: "Behalten: {name}",
            keptBack: "Wieder fragen",
            byAnyone: "Von allen hinzugefügt",
            byOthers: "Von anderen hinzugefügt",
            byName: "Von {name} hinzugefügt",
            newsTitle: "Neuigkeiten",
            newsUpdated: "Aktualisiert von {from} auf {version}",
            newsDesc: "Was sich in jeder Version geändert hat",
            logCleanup:
                "Aufräumen an einem Ort|Duplikate, andere Versionen eines Songs, nicht abspielbare und vergessene Titel, alles im Tab Aufräumen. Dort kannst du auch zwei Playlists vergleichen.",
            logCopies:
                "Findet mehr Duplikate|Spotify gibt einer Aufnahme manchmal mehrere IDs. Solche Kopien zählen jetzt als Duplikate. Lässt sich die erste nicht abspielen, bleibt eine, die es kann.",
            logPeople:
                "Sieh, wer einen Titel hinzugefügt hat|War es jemand anderes, siehst du Bild, Namen und Datum. Du kannst auch aufräumen, was eine Person hinzugefügt hat.",
            logMove:
                "In eine Playlist verschieben|Nimm einen Titel aus seinen Playlists und leg ihn in einem Schritt in eine andere.",
            logShared:
                "Geteilte Playlists sind sicher|Duplikate und Vergleichen lassen sie in Ruhe, bis du es erlaubst. Ein Hinweis zeigt, wenn etwas für alle entfernt wird.",
            cleanShared: "Meine geteilten Playlists aufräumen",
            cleanJoined: "Playlists von anderen aufräumen",
            cleanGone: "Was du entfernst, ist dort für alle weg.",
            logPlace:
                "Direkt an die richtige Stelle|Klick auf ein Cover, und Spotify scrollt zum Titel in der Playlist.",
            logHistory:
                "Klarerer Verlauf|Er zeigt, welche Aufräumaktion was entfernt hat, und du kannst einen exportierten Verlauf wieder importieren.",
            logNews:
                "Neuigkeiten, genau hier|Nach einem Update siehst du, was sich seit deiner letzten Version geändert hat. Die Liste steht immer in den Einstellungen.",
            logFeedback:
                "Feedback-Formular|Melde ein Problem oder schlag eine Idee vor, direkt in den Einstellungen.",
            logButton: "Update-Knopf|Er erscheint im Panel, wenn eine neue Version da ist.",
            logSmall: "Kleine Panels|Knöpfe und Texte passen besser, wenn das Panel klein ist.",
            logVersion:
                "Version in den Einstellungen|Sieh, welche Version du hast und ob es eine neuere gibt.",
            logCheck:
                "Tägliche Prüfung|Einmal am Tag wird bei GitHub nach neuen Versionen gefragt. Du kannst das ausschalten.",
            logBadge: "Playlist-Anzahl|Sie überdeckt die Knöpfe anderer Erweiterungen nicht mehr.",
            logRemove:
                "Einen Song überall entfernen|Aus allen Playlists, die du bearbeiten kannst, und den Lieblingssongs, auf einmal.",
            logUndo:
                "Jederzeit rückgängig|Sofort oder später über den Verlauf. Titel kommen an ihren alten Platz zurück.",
            logOrder:
                "Ordnung halten|Finde Duplikate, sperre Playlists, die bleiben sollen, und sieh dir deine Statistik an.",
            logLooks: "Dein Look, deine Sprache|Fünf Looks, zwölf Farben und 11 Sprachen.",
            byMe: "Von mir hinzugefügt",
            scopeTitle: "Wessen Playlists",
            scopeMine: "Meine",
            scopeJoined: "Von anderen",
            joinedAsk: "Diese Playlists gehören jemand anderem. Was du dort entfernst, ist für alle weg, die sie nutzen.",
            joinedShow: "Anzeigen",
            kindVersions: "Versionen",
            kindUnplayable: "Nicht spielbar",
            kindForgotten: "Vergessen",
            kindCompare: "Vergleichen",
            versionsHint:
                "Das sieht nach einem Song in verschiedenen Versionen aus, etwa Single und Remaster. Nichts ist vorab angehakt.",
            versionsBadge: "Gleicher Song, {count} Versionen",
            versionsEmpty: "Keine Playlist enthält zwei Versionen eines Songs.",
            unplayableHint:
                "Spotify kann diese gerade nicht abspielen. Manche kommen vielleicht zurück.",
            unplayableEmpty: "Alle Titel sind abspielbar.",
            forgottenHint:
                "Vor langer Zeit hinzugefügt. Was du behältst, wird nicht noch einmal gefragt.",
            forgottenEmpty: "So alte Titel gibt es nicht mehr.",
            forgottenKeep: "Behalten",
            showMore: "Mehr anzeigen",
            compareHint:
                "Titel, die in beiden Playlists sind. Sie werden aus der zweiten entfernt.",
            comparePick: "Playlist wählen",
            compareEmpty: "Diese Playlists haben keinen Titel gemeinsam.",
            compareSwap: "Playlists tauschen",
            lockedLeftOut: "Gesperrte Playlists sind nicht dabei.",
            tracksFound: "Titel: {count}",
            tracksRemoved: "Entfernte Titel: {count}",
            tracksAsk: "{count} Titel entfernen?",
            addedByName: "Von {name} hinzugefügt, {date}",
            addedOn: "Hinzugefügt: {date}",
            someone: "Jemand anderes",
            ticksMenu: "Zu Playlists hinzufügen / entfernen",
            ticksShort: "Hinzufügen",
            ticksHint:
                "Haken setzen fügt hinzu, Haken weg entfernt. Bis du speicherst, ändert sich nichts.",
            ticksHere: "Schon enthalten in",
            ticksRecent: "Zuletzt verwendet",
            ticksRest: "Andere Playlists",
            ticksSome: "einige davon",
            ticksSave: "Speichern",
            ticksSaving: "Speichert...",
            ticksSaved: "Gespeichert: {changes}",
            ticksFailed: "Hat nicht geklappt: {list}",
            ticksUndone: "Änderungen rückgängig gemacht.",
            ticksWillAdd: "Wird hinzugefügt",
            ticksWillRemove: "Wird entfernt",
            ticksHow: "Haken setzen: hinzufügen, Haken weg: entfernen",
            emptyAdd: "Zu einer Playlist hinzufügen",
            tracksMoved: "Titel nach {name} verschoben: {count}",
            tracksMoveAsk: "{count} Titel nach {name} verschieben?",
            filterLabel: "Anzeigen",
            filterAll: "Alle Titel",
            sortLabel: "Sortieren nach",
            sortOrder: "Reihenfolge der Playlist",
            sortNewest: "Neueste zuerst",
            sortOldest: "Älteste zuerst",
            sortTitle: "Titel",
            sortArtist: "Künstler",
            sortPerson: "Hinzugefügt von",
            searchTracks: "Diese Playlist durchsuchen",
            playlistHint:
                "Filtere und sortiere die Titel und hake an, was du entfernen, verschieben oder woanders hinzufügen willst.",
            shortcutAddLabel: "Tastenkürzel zum Hinzufügen",
            shortcutAddDesc: "Öffnet die Playlists des aktuellen Titels zum An- und Abhaken",
            keyAdd: "Zu Playlists hinzufügen",
            keyMove: "In eine Playlist verschieben",
            keyAll: "Alles an- oder abhaken",
            keyTabs: "Zu einer Seite des Fensters",
            keySearch: "Suchen",
            keySave: "Haken speichern",
            powerLabel: "Tastenkürzel für die Suchleiste",
            powerDesc:
                "Öffnet eine Suchleiste in der Mitte des Fensters, für Titel, Playlists und alles, was das Fenster kann",
            powerPlaceholder: "Titel, Playlists und Aktionen suchen",
            powerSong: "Läuft gerade",
            powerPages: "Gehe zu",
            powerTracks: "Titel in deinen Playlists",
            powerUndo: "Rückgängig: {name}",
            powerAdd: "Laufenden Titel hinzufügen",
            powerOpen: "Öffnen",
            listSortName: "Name",
            listSortOwn: "Eigene Reihenfolge",
            listSortPlayed: "Zuletzt gespielt",
            listSortSpotify: "Reihenfolge in Spotify",
            listSortAdded: "Zuletzt ergänzt",
            listSortSize: "Meiste Titel",
            listReverse: "Umkehren",
            playedAgo: "Gespielt: {when}",
            addedAgo: "Zuletzt ergänzt: {when}",
            neverPlayed: "Noch nicht gespielt",
            onlyAll: "Alle Playlists",
            onlyOwn: "Nur eigene",
            onlyShared: "Geteilte",
            onlyCopies: "Mit Duplikaten",
            onlyStale: "Seit einem halben Jahr nicht gespielt",
            onlyEmpty: "Leere",
            logListFacts:
                "Wann du eine Playlist gespielt hast|Der Tab Playlists zeigt, wann jede gespielt und wann etwas hinzugefügt wurde. Sortiere danach, nach Größe oder wie in Spotify, kehre die Reihenfolge um oder zeige nur geteilte, leere oder lange nicht gespielte.",
            logLarge:
                "Für sehr große Bibliotheken|Getestet mit 909 Playlists und 59.757 Titeln. Die regelmäßige Prüfung speichert nur, was sich geändert hat, und die Einstellungen halten Spotify nicht mehr an.",
            listDragHint: "Ziehe Playlists mit der Maus in deine eigene Reihenfolge.",
            ticksKey: "Anhaken",
            keyMoveRow: "Von Zeile zu Zeile gehen",
            logListOrder:
                "Deine Reihenfolge, Liste oder Raster|Ziehe Playlists in deine eigene Reihenfolge oder sortiere sie nach Name oder zuletzt gespielt. Zeige die Haken als Liste oder Raster und klappe die zuletzt benutzten ein. In der Suche: Pfeiltasten, Leertaste zum Anhaken, Enter zum Speichern.",
            logTosses:
                "Der Papierkorb überall|Was du entfernst, fällt in jedem Design und auf jeder Seite in den Papierkorb und kommt beim Rückgängigmachen wieder heraus. Was du hinzufügst oder verschiebst, fällt in das Cover seiner Playlist.",
            logSongs:
                "Alle gewählten Titel sehen|Sind mehrere Titel ausgewählt, zeigt ein Klick auf +3 neben dem Namen alle, egal wie lang die Liste ist.",
            newPlaylist: "Neue Playlist",
            newPlaylistNamed: "Neue Playlist: {name}",
            newPlaylistName: "Name der neuen Playlist",
            newPlaylistAdd: "Verwenden",
            newPlaylistHint:
                "Sie entsteht beim Speichern oder Verschieben. Rückgängig nimmt die Titel wieder heraus, die leere Playlist bleibt.",
            logNewList:
                "Neue Playlists|Füge Titel einer Playlist hinzu, die es noch nicht gibt, oder verschiebe sie dorthin. Gib einfach dort einen Namen ein, wo du eine Playlist wählst.",
            logPower:
                "Suchleiste|Strg+Leertaste öffnet eine Suchleiste in der Mitte von Spotify. Finde einen Titel oder eine Playlist, füge den laufenden Titel hinzu oder springe zu jeder Aufräumliste und Seite. Die Tasten kannst du in den Einstellungen ändern.",
            logPlaylist:
                "Playlist öffnen|Klicke im Tab Playlists auf eine Playlist, um ihre Titel zu filtern, zu durchsuchen und zu sortieren oder zu sehen, wer sie hinzugefügt hat. Angehakte kannst du entfernen, verschieben oder kopieren.",
            logMoveMany:
                "Beim Aufräumen verschieben|Titel, die du beim Aufräumen anhakst, können in eine andere Playlist wandern, statt entfernt zu werden.",
            logKeys:
                "Mehr Tastenkürzel|Umschalt+T fügt den aktuellen Titel zu Playlists hinzu. Im Fenster gibt es Tasten zum Hinzufügen, Verschieben, Rückgängigmachen und Suchen. Alle stehen in den Einstellungen.",
            addedTag: "Zu {name} hinzugefügt",
            logTicks:
                "Kästchen für Playlists|Rechtsklick auf einen Titel zeigt alle deine Playlists. Haken setzen, Haken entfernen und alles auf einmal speichern. Die Suche antwortet sofort.",
            moveTo: "In Playlist verschieben",
            moveTitle: "In welche Playlist?",
            movingTo: "Kommt in {name}",
            moveStop: "Nicht verschieben",
            slideMove: "Zum Verschieben ziehen",
            moveCount: "Verschieben ({count})",
            moveAsk: "In {name} verschieben?",
            movedDone: '"{name}" ist jetzt in {playlist}.',
            moveHas: "Schon dort",
            moveFailed: "Konnte nicht zu {name} hinzugefügt werden. Nichts wurde entfernt.",
            movedTag: "Verschoben in {name}",
            sharedMark: "Geteilte Playlist",
            sharedNote: "Geteilt: wird für alle entfernt",
            sharedOffLabel: "Geteilte Playlists nicht vorab anhaken",
            sharedOffDesc: "Du hakst sie selbst an, denn entfernt wird für alle.",
            versionsLabel: "Andere Versionen finden",
            versionsDesc:
                "Zeigt unter Aufräumen Singles, Albumversionen und Remaster desselben Songs.",
            importJson: "Importieren",
            importDone: "Hinzugefügte Einträge: {count}",
            importError: "Diese Datei ist kein exportierter Verlauf.",
            copiesCount: "Überzählige Kopien: {count}",
            copiesSummary: "Überzählige Kopien: {count} • Playlists: {playlists}",
            copiesHint: "Jeder Titel bleibt einmal in der Playlist.",
            copiesEmpty: "In keiner Playlist ist ein Titel doppelt.",
            copiesRemoved: "Entfernte Kopien: {count}",
            copiesFailed: "Nicht bereinigt: {list}",
            controlsSection: "Steuerung",
            shortcutLabel: "Tastenkürzel",
            shortcutDesc: "Öffnet und schließt das Fenster für den aktuellen Titel",
            shortcutHint: "Neue Taste drücken. Rücktaste schaltet aus, Esc bricht ab.",
            shortcutOff: "Aus",
            skipLabel: "Nach dem Entfernen weiter",
            skipDesc: "Spielt den nächsten Titel, wenn du den laufenden entfernst",
            copyStays: "Bleibt",
            copyGoes: "Geht",
            slideCopies: "Kopien entfernen",
            copiesPick: "Öffne eine Playlist, um nur diese zu bereinigen.",
            copiesEmptyOne: "Diese Playlist hat keine Duplikate.",
            copiesMenu: "Duplikate suchen",
            back: "Zurück",
            guideText: "Entfernt einen Titel auf einmal aus allen deinen Playlists.",
            guideLater: "Du findest diese Liste in den Einstellungen.",
            guideStart: "Los geht's",
            keysAll: "Alle Tastenkürzel",
            keySpace: "Leertaste",
            keyRightClick: "Rechtsklick",
            keyTick: "Zeile unter dem Mauszeiger an- oder abwählen",
            keyLock: "Diese Playlist sperren oder entsperren",
            keyOpen: "Diese Playlist in Spotify öffnen",
            keyClose: "Fenster schließen",
            keyMenu: "Bei Titeln: entfernen. Bei einer Playlist: Duplikate suchen.",
            tabPlaylists: "Playlists",
            playlistsSummary: "Playlists: {count} • Gesperrt: {locked}",
            playlistsSearch: "Playlists suchen",
            onlyLocked: "Nur gesperrte",
            viewGrid: "Als Raster zeigen",
            viewList: "Als Liste zeigen",
            lockHint: "Klicke auf eine Playlist, um sie zu öffnen. Das Schloss sperrt sie.",
            noLocked: "Noch keine Playlist gesperrt.",
            copiesLockedHint: "Diese Playlist ist gesperrt, hier wird nichts entfernt.",
            copiesEmptyOpen: "Nur gesperrte Playlists haben Duplikate.",
            updateSection: "Version",
            versionRow: "Version {version}",
            updateNone: "Aktuell",
            updateOut: "{version} ist da",
            updateGet:
                "Du hast {version}. Lade die neue Datei herunter und installiere sie erneut.",
            updateRestart: "Du hast {version}. Starte Spotify neu, um die neue zu bekommen.",
            updateSoon: "{version} kommt innerhalb einer Stunde",
            updateFailed: "Prüfung nicht möglich",
            updateLabel: "Nach Updates suchen",
            updateDesc: "Fragt einmal am Tag bei GitHub nach einer neuen Version.",
            aboutSection: "Über",
            aboutDesc:
                "Entfernt einen Song auf einmal aus allen Playlists und stellt ihn auf Wunsch wieder her.",
            feedbackSection: "Feedback",
            feedbackProblem: "Problem",
            feedbackIdea: "Idee",
            feedbackProblemHint: "Was ist passiert, und was hast du erwartet?",
            feedbackIdeaHint: "Was würde es besser machen?",
            feedbackAdds: "Wird angehängt: {info}",
            feedbackNote: "Du sendest es auf GitHub mit deinem Konto. Alle können es lesen.",
            feedbackSend: "Weiter auf GitHub",
            feedbackOpened: "Im Browser geöffnet. Sende es dort ab.",
            projectsSection: "Weitere Projekte",
            projectV0: "Last.fm-Statistiken, Collagen und Live-Hörräume.",
            projectWaveform: "Eine Wellenform als Fortschrittsleiste für Spotify Desktop.",
            projectObserver: "Sieh, wie viel du schaust, Kanal für Kanal.",
            copiesRestoring: "Wird zurückgelegt: {done} von {total}",
            restoreSafe: "Wird Spotify geschlossen, geht es beim nächsten Start weiter.",
            restoreResumed: "Das unterbrochene Rückgängigmachen wird beendet.",
            statPlaylists: "Playlists",
            statSongs: "Verschiedene Songs",
            statSize: "Speicher, ca.",
            indexChecked: "Geprüft: {time}",
            indexEmpty: "Leer. Der nächste Scan füllt ihn wieder.",
            indexClear: "Leeren",
            indexAsk:
                "Index leeren? Playlists, Sperren und Verlauf bleiben. Der nächste Scan dauert länger.",
            indexCleared: "Playlist-Index geleert.",
            tabStats: "Statistik",
            statsSince: "Seit {date}",
            statsTotal: "Stellen insgesamt bereinigt",
            statSongsRemoved: "Entfernte Songs",
            statCopies: "Doppelte Kopien",
            statLists: "Bereinigte Playlists",
            statsDays: "Letzte 5 Wochen",
            statsTop: "Am meisten bereinigt",
            statsEmpty: "Noch nichts bereinigt. Deine erste Bereinigung erscheint hier.",
            supportTitle: "Hat es dir geholfen?",
            supportPitch:
                "Ich mache das ganz allein, und es ist für alle kostenlos. Wenn es dir Zeit gespart hat, gib mir gern einen Kaffee aus.",
            supportLater: "Nicht jetzt",
            indexClearRow: "Index leeren",
            removeAsk: "Aus {count} Stellen entfernen?",
            copiesAsk: "{count} doppelte Kopien entfernen?",
            statsInfo: "Rückgängig Gemachtes zählt nicht. Die Zahlen bleiben auf diesem Computer.",
            lockMarkLabel: "Schloss auf Playlist-Seiten",
            lockMarkDesc:
                "Zeigt auf den Seiten deiner gesperrten Playlists ein Schloss über dem Namen. Bei anderen erscheint nichts.",
            lockMarkTooltip: "Who Added This?!: gesperrt. Zum Verwalten klicken.",
            supportLike: "Gefällt es dir? Unterstütze das Projekt",
            dayForgotten: "Nicht mehr im Verlauf: {count}",
            dayEmpty: "An diesem Tag wurde nichts entfernt.",
            clearedText: "doppelte Kopien entfernt",
            clearedFrom: "Playlists: {count}",
            clearedRest: "Rest anzeigen ({count})",
            statsLastWeek: "Stellen letzte Woche bereinigt",
            tabHistory: "Verlauf",
            tabSettings: "Einstellungen",
            settingsTitle: "Einstellungen",
            appearanceSection: "Design",
            indexSection: "Playlist-Index",
            rescanNow: "Jetzt scannen",
            rescanDone: "Playlist-Index aktualisiert ({count} Playlists).",
            languageSection: "Sprache",
            languageAuto: "Wie in Spotify",
            accentSection: "Farbe",
            accentNames:
                "Spotify Original|Spotify Original (Vertieft)|Rot|Orange|Bernstein|Grün|Petrol|Blau|Indigo|Lila|Pink|Graphit",
            badgeSection: "Zähler",
            playEgg: "Easter Egg abspielen",
            includeLikedLabel: "Lieblingssongs mitzählen",
            includeLikedDesc: "Lieblingssongs (+1) im Zähler anzeigen",
            rowCountLabel: "Zahlen in Titellisten",
            rowCountDesc:
                "Zeigt neben der Hinzufügen-Taste, an wie vielen Orten ein Titel ist, ab zwei Orten",
            rowCountTooltip: "An {count} Orten gespeichert. Zum Aufräumen klicken.",
            unknownTrack: "Unbekannter Titel",
            unknownArtist: "Unbekannter Künstler",
            untitledPlaylist: "Unbenannte Playlist",
        },
        fr: {
            appName: "Who Added This?!",
            contextRemove: "Retirer de toutes les playlists",
            unreadable:
                "{count} playlists n'ont pas pu être lues. Relancez l'analyse pour les vérifier.",
            restoreNote:
                "L'annulation remet le titre à son ancienne place. Sa date d'ajout sera nouvelle.",
            playbarTooltipCount: "Dans {count} playlists • Cliquez pour ouvrir",
            playbarTooltipOne: "Dans 1 playlist • Cliquez pour ouvrir",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "Des bandes à couper en glissant",
            slideRemove: "Glisser pour retirer",
            protectedSection: "Playlists verrouillées",
            protectedDesc:
                "Une playlist verrouillée est décochée au départ et demande confirmation avant d’être cochée.",
            protect: "Verrouiller",
            unprotect: "Déverrouiller",
            lockedAsk: "Verrouillée. Retirer d’ici aussi ?",
            yes: "Oui",
            no: "Non",
            openPlaylist: "Ouvrir la playlist",
            openTrack: "Ouvrir le titre",
            supportShort: "Offrez-moi un café",
            skinPiano: "Piano Black",
            skinPianoDesc: "Presque noir, contraste maximal",
            skinTactile: "Tactile",
            skinTactileDesc: "Gris foncé, boutons en relief",
            skinGlass: "Glass",
            skinGlassDesc: "Translucide, arrière-plan flouté",
            skinNative: "Spotify Native",
            skinNativeDesc: "Plat, aux couleurs de votre thème",
            scanning: "Analyse...",
            scanningProgress: "Analyse ({progress})...",
            scanningAlready: "Une analyse est déjà en cours...",
            invalidTrack: "Aucun titre valide sélectionné.",
            noPlayingTrack: "Aucun titre en cours de lecture.",
            notFound: '"{name}" est introuvable dans vos Titres likés et playlists.',
            scanError: "Une erreur s'est produite lors de l'analyse.",
            foundInMany: "Enregistré dans",
            selectAll: "Tout sélectionner",
            deselectAll: "Tout désélectionner",
            likedSongs: "Titres likés",
            likedBadge: "Likés",
            cancel: "Annuler",
            removeCount: "Retirer ({count})",
            removing: "Suppression...",
            removedSuccessOne: '"{name}" retiré de 1 endroit.',
            removedSuccessMany: '"{name}" retiré de {count} endroits.',
            removedPartial: "Retiré de {removed}, échec sur {failed}.",
            historySummary: "{tracks} titres • {playlists} playlists",
            searchPlaceholder: "Rechercher un titre, artiste ou playlist...",
            historyEmpty: "Aucun titre supprimé pour le moment.",
            historyNoMatch: "Aucun résultat trouvé.",
            undo: "Annuler",
            undoTooltip: "Restaurer le titre à tous ses emplacements précédents",
            restoredBadge: "Restauré",
            restoredSuccess: '"{name}" restauré à ses emplacements précédents.',
            restoredPartial: "Impossible de restaurer dans : {list}",
            deleteRecord: "Supprimer l'entrée",
            exportJson: "Exporter JSON",
            exportSuccess: "Historique exporté en JSON.",
            exportError: "Échec de l'exportation.",
            clearHistory: "Effacer",
            confirmClear: "Confirmer",
            historyCleared: "Historique effacé.",
            close: "Fermer",
            refresh: "Réanalyser les playlists",
            refreshing: "Réanalyse...",
            supportProject: "Soutenir le projet",
            tabPurge: "Titre actuel",
            tabCopies: "Doublons",
            tabCleanup: "Ménage",
            kindOthers: "Des autres",
            othersHint: "Titres ajoutés par quelqu'un d'autre à vos playlists.",
            othersEmpty: "Personne d'autre n'a ajouté de titre.",
            periodOlder: "Il y a plus de {years}",
            periodIn: "Ajoutés en {year}",
            periodOlderTitle: "Ajoutés il y a plus de",
            periodInTitle: "Ajoutés en",
            periodOwn: "Autre nombre d'années",
            yearsLess: "Un an de moins",
            yearsMore: "Un an de plus",
            keptTracks: "Gardés",
            keptEmpty: "Vous n'avez encore gardé aucun titre.",
            keptDone: "Gardé : {name}",
            keptBack: "Redemander",
            byAnyone: "Ajoutés par tous",
            byOthers: "Ajoutés par d'autres",
            byName: "Ajoutés par {name}",
            newsTitle: "Nouveautés",
            newsUpdated: "Mis à jour de {from} vers {version}",
            newsDesc: "Ce qui a changé dans chaque version",
            logCleanup:
                "Un seul endroit pour nettoyer|Doublons, autres versions d'un titre, titres indisponibles et oubliés, tout est dans l'onglet Nettoyage. Vous pouvez aussi y comparer deux playlists.",
            logCopies:
                "Plus de doublons trouvés|Spotify donne parfois plusieurs identifiants au même enregistrement. Ces copies comptent maintenant comme des doublons. Si la première est illisible, une copie lisible reste.",
            logPeople:
                "Voir qui a ajouté un titre|Si c'est quelqu'un d'autre, vous voyez sa photo, son nom et la date. Vous pouvez aussi nettoyer ce qu'une personne a ajouté.",
            logMove:
                "Déplacer vers une playlist|Retirez un titre de ses playlists et mettez-le dans une autre en une seule étape.",
            logShared:
                "Playlists partagées protégées|Doublons et Comparer n'y touchent pas sans votre accord. Une note indique quand un retrait vaut pour tout le monde.",
            cleanShared: "Nettoyer mes playlists partagées",
            cleanJoined: "Nettoyer les playlists des autres",
            cleanGone: "Ce que vous retirez disparaît pour tout le monde.",
            logPlace:
                "Directement au bon endroit|Cliquez sur une pochette, et Spotify défile jusqu'au titre dans la playlist.",
            logHistory:
                "Un historique plus clair|Il indique quel nettoyage a retiré quoi, et vous pouvez réimporter un historique exporté.",
            logNews:
                "Les nouveautés, ici même|Après une mise à jour, vous voyez ce qui a changé depuis votre dernière version. La liste reste dans les réglages.",
            logFeedback:
                "Formulaire d'avis|Signalez un problème ou proposez une idée depuis les réglages.",
            logButton:
                "Bouton de mise à jour|Il apparaît dans le panneau quand une nouvelle version est sortie.",
            logSmall:
                "Petits panneaux|Les boutons et les textes tiennent mieux dans un petit panneau.",
            logVersion:
                "Version dans les réglages|Voyez quelle version vous avez et s'il en existe une plus récente.",
            logCheck:
                "Vérification quotidienne|Une fois par jour, GitHub est interrogé sur les nouvelles versions. Vous pouvez désactiver cela.",
            logBadge: "Nombre de playlists|Il ne recouvre plus les boutons d'autres extensions.",
            logRemove:
                "Retirer un titre partout|De toutes les playlists que vous pouvez modifier et des Titres likés, en une fois.",
            logUndo:
                "Annuler à tout moment|Tout de suite ou plus tard depuis l'historique. Les titres reprennent leur place.",
            logOrder:
                "Garder de l'ordre|Trouvez les doublons, verrouillez les playlists à ne pas toucher et consultez vos statistiques.",
            logLooks: "Votre style, votre langue|Cinq styles, douze couleurs et 11 langues.",
            byMe: "Ajoutés par moi",
            scopeTitle: "Playlists de qui",
            scopeMine: "Les miennes",
            scopeJoined: "D'une autre personne",
            joinedAsk: "Ces playlists appartiennent à quelqu'un d'autre. Ce que vous retirez disparaît pour tous ceux qui les utilisent.",
            joinedShow: "Les afficher",
            kindVersions: "Versions",
            kindUnplayable: "Indisponibles",
            kindForgotten: "Oubliés",
            kindCompare: "Comparer",
            versionsHint:
                "Ces titres semblent être la même chanson en plusieurs versions, comme un single et un remaster. Rien n'est coché d'avance.",
            versionsBadge: "Même chanson, {count} versions",
            versionsEmpty: "Aucune playlist ne contient deux versions d'une chanson.",
            unplayableHint:
                "Spotify ne peut pas les lire pour le moment. Certains peuvent revenir.",
            unplayableEmpty: "Tous les titres sont lisibles.",
            forgottenHint: "Ajoutés il y a longtemps. Un titre gardé n'est plus proposé.",
            forgottenEmpty: "Il ne reste rien d'aussi ancien.",
            forgottenKeep: "Garder",
            showMore: "Afficher plus",
            compareHint: "Titres présents dans les deux playlists. Ils sont retirés de la seconde.",
            comparePick: "Choisir une playlist",
            compareEmpty: "Ces playlists n'ont aucun titre en commun.",
            compareSwap: "Échanger les playlists",
            lockedLeftOut: "Les playlists verrouillées sont exclues.",
            tracksFound: "Titres : {count}",
            tracksRemoved: "Titres retirés : {count}",
            tracksAsk: "Retirer {count} titres ?",
            addedByName: "Ajouté par {name}, {date}",
            addedOn: "Ajouté : {date}",
            someone: "Quelqu'un d'autre",
            ticksMenu: "Ajouter à des playlists / retirer",
            ticksShort: "Ajouter",
            ticksHint:
                "Cochez une playlist pour ajouter, décochez-la pour retirer. Rien ne change avant l'enregistrement.",
            ticksHere: "Déjà dans",
            ticksRecent: "Utilisées récemment",
            ticksRest: "Autres playlists",
            ticksSome: "certains",
            ticksSave: "Enregistrer",
            ticksSaving: "Enregistrement...",
            ticksSaved: "Enregistré : {changes}",
            ticksFailed: "Échec : {list}",
            ticksUndone: "Modifications annulées.",
            ticksWillAdd: "Sera ajouté",
            ticksWillRemove: "Sera retiré",
            ticksHow: "Cochez pour ajouter, décochez pour retirer",
            emptyAdd: "Ajouter à une playlist",
            tracksMoved: "Titres déplacés vers {name} : {count}",
            tracksMoveAsk: "Déplacer {count} titres vers {name} ?",
            filterLabel: "Afficher",
            filterAll: "Tous les titres",
            sortLabel: "Trier par",
            sortOrder: "Ordre de la playlist",
            sortNewest: "Plus récents d'abord",
            sortOldest: "Plus anciens d'abord",
            sortTitle: "Titre",
            sortArtist: "Artiste",
            sortPerson: "Ajouté par",
            searchTracks: "Rechercher dans cette playlist",
            playlistHint:
                "Filtrez et triez les titres, puis cochez ceux à retirer, déplacer ou ajouter ailleurs.",
            shortcutAddLabel: "Raccourci pour ajouter",
            shortcutAddDesc: "Ouvre les playlists du titre en cours pour les cocher ou décocher",
            keyAdd: "Ajouter à des playlists",
            keyMove: "Déplacer vers une playlist",
            keyAll: "Tout cocher ou décocher",
            keyTabs: "Aller à une page du panneau",
            keySearch: "Rechercher",
            keySave: "Enregistrer les coches",
            powerLabel: "Raccourci de la barre de recherche",
            powerDesc:
                "Ouvre une barre de recherche au centre de la fenêtre, pour les titres, les playlists et tout ce que fait le panneau",
            powerPlaceholder: "Rechercher titres, playlists et actions",
            powerSong: "En cours de lecture",
            powerPages: "Aller à",
            powerTracks: "Titres dans vos playlists",
            powerUndo: "Annuler : {name}",
            powerAdd: "Ajouter le titre en cours",
            powerOpen: "Ouvrir",
            listSortName: "Nom",
            listSortOwn: "Votre propre ordre",
            listSortPlayed: "Dernière écoute",
            listSortSpotify: "Ordre dans Spotify",
            listSortAdded: "Dernier ajout",
            listSortSize: "Plus de titres",
            listReverse: "Inverser",
            playedAgo: "Écoutée : {when}",
            addedAgo: "Dernier ajout : {when}",
            neverPlayed: "Pas encore écoutée",
            onlyAll: "Toutes les playlists",
            onlyOwn: "Les vôtres seulement",
            onlyShared: "Partagées",
            onlyCopies: "Avec doublons",
            onlyStale: "Pas écoutées depuis six mois",
            onlyEmpty: "Vides",
            logListFacts:
                "Quand vous avez écouté une playlist|L'onglet Playlists montre quand chacune a été écoutée et quand un titre y a été ajouté. Triez par cela, par taille ou comme dans Spotify, inversez l'ordre, ou n'affichez que les partagées, les vides ou celles oubliées.",
            logLarge:
                "Pour les très grandes bibliothèques|Testé avec 909 playlists et 59 757 titres. La vérification régulière n'enregistre que ce qui a changé, et ouvrir les réglages ne fige plus Spotify.",
            listDragHint:
                "Faites glisser une playlist avec la souris pour créer votre propre ordre.",
            ticksKey: "Cocher",
            keyMoveRow: "Aller de ligne en ligne",
            logListOrder:
                "Votre ordre, liste ou grille|Faites glisser les playlists dans votre propre ordre, ou triez-les par nom ou par dernière écoute. Affichez les cases en liste ou en grille et repliez les playlists récentes. Dans la recherche : flèches, Espace pour cocher, Entrée pour enregistrer.",
            logTosses:
                "La corbeille partout|Ce que vous retirez tombe dans la corbeille dans tous les styles et sur toutes les pages, et en ressort quand vous annulez. Ce que vous ajoutez ou déplacez tombe dans la pochette de sa playlist.",
            logSongs:
                "Voir tous les titres choisis|Avec plusieurs titres sélectionnés, cliquez sur +3 à côté du nom pour tous les voir, quelle que soit la longueur de la liste.",
            newPlaylist: "Nouvelle playlist",
            newPlaylistNamed: "Nouvelle playlist : {name}",
            newPlaylistName: "Nom de la nouvelle playlist",
            newPlaylistAdd: "Utiliser",
            newPlaylistHint:
                "Elle est créée quand vous enregistrez ou déplacez. Annuler retire les titres, mais la playlist vide reste.",
            logNewList:
                "Nouvelles playlists|Ajoutez ou déplacez des titres vers une playlist qui n'existe pas encore. Tapez un nom là où vous choisissez une playlist.",
            logPower:
                "Barre de recherche|Ctrl+Espace ouvre une barre de recherche au centre de Spotify. Trouvez un titre ou une playlist, ajoutez-y le titre en cours, ou allez à n'importe quel nettoyage ou page. Les touches se changent dans les réglages.",
            logPlaylist:
                "Ouvrez une playlist|Cliquez sur une playlist dans l'onglet Playlists pour filtrer, rechercher et trier ses titres, ou voir qui les a ajoutés. Retirez, déplacez ou copiez ensuite ceux que vous cochez.",
            logMoveMany:
                "Déplacer en nettoyant|Les titres cochés dans Ménage peuvent aller dans une autre playlist au lieu d'être retirés.",
            logKeys:
                "Plus de raccourcis|Maj+T ajoute le titre en cours à des playlists. Dans le panneau, des touches ajoutent, déplacent, annulent et recherchent. La liste est dans les réglages.",
            addedTag: "Ajouté à {name}",
            logTicks:
                "Des cases pour vos playlists|Clic droit sur un titre pour voir toutes vos playlists. Cochez pour ajouter, décochez pour retirer, puis enregistrez tout d'un coup. La recherche répond aussitôt.",
            moveTo: "Déplacer vers une playlist",
            moveTitle: "Vers quelle playlist ?",
            movingTo: "Va dans {name}",
            moveStop: "Ne pas déplacer",
            slideMove: "Glisser pour déplacer",
            moveCount: "Déplacer ({count})",
            moveAsk: "Déplacer vers {name} ?",
            movedDone: '"{name}" a été déplacé vers {playlist}.',
            moveHas: "Déjà dedans",
            moveFailed: "Impossible de l'ajouter à {name}. Rien n'a été retiré.",
            movedTag: "Déplacé vers {name}",
            sharedMark: "Playlist partagée",
            sharedNote: "Partagée : retiré pour tous",
            sharedOffLabel: "Ne pas cocher d'avance les playlists partagées",
            sharedOffDesc: "Vous les cochez vous-même, car le retrait vaut pour tout le monde.",
            versionsLabel: "Trouver les autres versions",
            versionsDesc:
                "Affiche dans Ménage les singles, versions d'album et remasters d'une même chanson.",
            importJson: "Importer",
            importDone: "Entrées ajoutées : {count}",
            importError: "Ce fichier n'est pas un historique exporté.",
            copiesCount: "Copies en trop : {count}",
            copiesSummary: "Copies en trop : {count} • Playlists : {playlists}",
            copiesHint: "Chaque titre reste une fois dans la playlist.",
            copiesEmpty: "Aucune playlist ne contient deux fois le même titre.",
            copiesRemoved: "Copies en trop supprimées : {count}",
            copiesFailed: "Nettoyage impossible : {list}",
            controlsSection: "Commandes",
            shortcutLabel: "Raccourci clavier",
            shortcutDesc: "Ouvre et ferme le panneau du titre en cours",
            shortcutHint: "Appuyez sur la nouvelle touche. Retour arrière désactive, Échap annule.",
            shortcutOff: "Désactivé",
            skipLabel: "Passer après suppression",
            skipDesc: "Lance le titre suivant quand vous supprimez celui en cours",
            copyStays: "Reste",
            copyGoes: "Part",
            slideCopies: "Retirer les copies",
            copiesPick: "Ouvrez une playlist pour ne nettoyer que celle-ci.",
            copiesEmptyOne: "Cette playlist n'a pas de doublons.",
            copiesMenu: "Trouver les doublons",
            back: "Retour",
            guideText: "Retire un titre de toutes vos playlists d'un coup.",
            guideLater: "Retrouvez cette liste dans les paramètres.",
            guideStart: "Commencer",
            keysAll: "Tous les raccourcis",
            keySpace: "Espace",
            keyRightClick: "Clic droit",
            keyTick: "Coche ou décoche la ligne sous le pointeur",
            keyLock: "Verrouille ou déverrouille cette playlist",
            keyOpen: "Ouvre cette playlist dans Spotify",
            keyClose: "Ferme le panneau",
            keyMenu: "Sur des titres : les retirer. Sur une playlist : trouver les doublons.",
            tabPlaylists: "Playlists",
            playlistsSummary: "Playlists : {count} • Verrouillées : {locked}",
            playlistsSearch: "Rechercher une playlist",
            onlyLocked: "Verrouillées seulement",
            viewGrid: "Afficher en grille",
            viewList: "Afficher en liste",
            lockHint: "Cliquez sur une playlist pour l'ouvrir. Le cadenas la verrouille.",
            noLocked: "Aucune playlist verrouillée.",
            copiesLockedHint: "Cette playlist est verrouillée, rien n'y est retiré.",
            copiesEmptyOpen: "Seules les playlists verrouillées ont des doublons.",
            updateSection: "Version",
            versionRow: "Version {version}",
            updateNone: "À jour",
            updateOut: "La {version} est sortie",
            updateGet: "Vous avez la {version}. Téléchargez le nouveau fichier et réinstallez-le.",
            updateRestart: "Vous avez la {version}. Redémarrez Spotify pour obtenir la nouvelle.",
            updateSoon: "{version} arrive d'ici une heure",
            updateFailed: "Vérification impossible",
            updateLabel: "Rechercher les mises à jour",
            updateDesc: "Demande à GitHub une fois par jour s'il y a une nouvelle version.",
            aboutSection: "À propos",
            aboutDesc:
                "Retire un titre de toutes vos playlists d'un coup, et le remet si vous changez d'avis.",
            feedbackSection: "Commentaires",
            feedbackProblem: "Problème",
            feedbackIdea: "Idée",
            feedbackProblemHint: "Que s'est-il passé, et qu'attendiez-vous ?",
            feedbackIdeaHint: "Qu'est-ce qui serait mieux ?",
            feedbackAdds: "Ajouté à votre message : {info}",
            feedbackNote:
                "L'envoi se fait sur GitHub avec votre compte. Tout le monde peut le lire.",
            feedbackSend: "Continuer sur GitHub",
            feedbackOpened: "Ouvert dans votre navigateur. Envoyez-le de là.",
            projectsSection: "Autres projets",
            projectV0: "Statistiques Last.fm, collages et salons d'écoute en direct.",
            projectWaveform: "Une barre de lecture en forme d'onde pour Spotify Desktop.",
            projectObserver: "Voyez combien vous regardez, chaîne par chaîne.",
            copiesRestoring: "Remise en place : {done} sur {total}",
            restoreSafe: "Si Spotify se ferme, cela reprend au prochain démarrage.",
            restoreResumed: "Fin de l'annulation interrompue.",
            statPlaylists: "Playlists",
            statSongs: "Titres différents",
            statSize: "Sur disque, env.",
            indexChecked: "Vérifié : {time}",
            indexEmpty: "Vide. La prochaine analyse le remplira.",
            indexClear: "Vider",
            indexAsk:
                "Vider l'index ? Vos playlists, verrous et historique restent. La prochaine analyse sera plus longue.",
            indexCleared: "Index des playlists vidé.",
            tabStats: "Statistiques",
            statsSince: "Depuis le {date}",
            statsTotal: "emplacements nettoyés au total",
            statSongsRemoved: "Titres retirés",
            statCopies: "Copies en trop",
            statLists: "Playlists nettoyées",
            statsDays: "5 dernières semaines",
            statsTop: "Les plus nettoyées",
            statsEmpty: "Rien n'a encore été nettoyé. Votre premier nettoyage apparaîtra ici.",
            supportTitle: "Ça vous a aidé ?",
            supportPitch:
                "Je fais ça en solo, et c’est gratuit pour tout le monde. Si ça vous a fait gagner du temps, vous pouvez m’offrir un café.",
            supportLater: "Pas maintenant",
            indexClearRow: "Vider l'index",
            removeAsk: "Retirer de {count} emplacements ?",
            copiesAsk: "Retirer {count} copies en trop ?",
            statsInfo:
                "Ce que vous annulez ne compte pas. Les chiffres restent sur cet ordinateur.",
            lockMarkLabel: "Cadenas sur les playlists",
            lockMarkDesc:
                "Affiche un cadenas au-dessus du nom sur les pages des playlists que vous avez verrouillées. Rien ne s’affiche sur les autres.",
            lockMarkTooltip: "Who Added This?!: verrouillée. Cliquez pour gérer.",
            supportLike: "Ça vous plaît ? Soutenez le projet",
            dayForgotten: "Absent de l'historique : {count}",
            dayEmpty: "Rien n'a été retiré ce jour-là.",
            clearedText: "copies en trop supprimées",
            clearedFrom: "Playlists : {count}",
            clearedRest: "Afficher le reste ({count})",
            statsLastWeek: "emplacements nettoyés la semaine dernière",
            tabHistory: "Historique",
            tabSettings: "Paramètres",
            settingsTitle: "Paramètres",
            appearanceSection: "Apparence",
            indexSection: "Index des playlists",
            rescanNow: "Analyser maintenant",
            rescanDone: "Index mis à jour ({count} playlists).",
            languageSection: "Langue",
            languageAuto: "Comme Spotify",
            accentSection: "Couleur",
            accentNames:
                "Spotify Original|Spotify Original (Creusé)|Rouge|Orange|Ambre|Vert|Bleu canard|Bleu|Indigo|Violet|Rose|Graphite",
            badgeSection: "Compteurs",
            playEgg: "Lancer l’easter egg",
            includeLikedLabel: "Inclure les Titres likés",
            includeLikedDesc: "Ajouter +1 au compteur si le titre est liké",
            rowCountLabel: "Nombres dans les listes",
            rowCountDesc:
                "Affiche à côté du bouton d’ajout le nombre d’emplacements d’un titre, à partir de deux",
            rowCountTooltip: "Enregistré à {count} endroits. Cliquez pour faire le tri.",
            unknownTrack: "Titre inconnu",
            unknownArtist: "Artiste inconnu",
            untitledPlaylist: "Playlist sans titre",
        },
        ru: {
            appName: "Who Added This?!",
            contextRemove: "Удалить из всех плейлистов",
            unreadable:
                "Не удалось прочитать плейлисты: {count}. Повторите сканирование, чтобы проверить их.",
            restoreNote: "При возврате трек встаёт на прежнее место. Дата добавления будет новой.",
            playbarTooltipCount: "В {count} плейлистах • Нажмите, чтобы открыть",
            playbarTooltipOne: "В 1 плейлисте • Нажмите, чтобы открыть",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "Полосы: проведите, чтобы вырезать",
            slideRemove: "Проведите, чтобы удалить",
            protectedSection: "Закрытые плейлисты",
            protectedDesc:
                "Закрытый плейлист изначально не отмечен и спрашивает, прежде чем вы его отметите.",
            protect: "Закрыть",
            unprotect: "Открыть замок",
            lockedAsk: "Закрыт. Удалить и отсюда?",
            yes: "Да",
            no: "Нет",
            openPlaylist: "Открыть плейлист",
            openTrack: "Открыть трек",
            supportShort: "Угостить меня кофе",
            skinPiano: "Piano Black",
            skinPianoDesc: "Почти чёрный, высокий контраст",
            skinTactile: "Tactile",
            skinTactileDesc: "Тёмно-серый, выпуклые кнопки",
            skinGlass: "Glass",
            skinGlassDesc: "Полупрозрачный, размывает фон",
            skinNative: "Spotify Native",
            skinNativeDesc: "Плоский, в цветах вашей темы",
            scanning: "Поиск...",
            scanningProgress: "Поиск ({progress})...",
            scanningAlready: "Поиск уже выполняется...",
            invalidTrack: "Не выбран корректный трек.",
            noPlayingTrack: "Сейчас ничего не воспроизводится.",
            notFound: '"{name}" не найден в Любимых треках и плейлистах.',
            scanError: "Ошибка при поиске трека.",
            foundInMany: "Сохранено в",
            selectAll: "Выбрать все",
            deselectAll: "Снять выбор",
            likedSongs: "Любимые треки",
            likedBadge: "Любимые",
            cancel: "Отмена",
            removeCount: "Удалить ({count})",
            removing: "Удаление...",
            removedSuccessOne: '"{name}" удалён из 1 места.',
            removedSuccessMany: '"{name}" удалён из {count} мест.',
            removedPartial: "Удалено: {removed}, ошибок: {failed}.",
            historySummary: "{tracks} треков • {playlists} плейлистов",
            searchPlaceholder: "Поиск по треку, исполнителю или плейлисту...",
            historyEmpty: "История удалений пока пуста.",
            historyNoMatch: "Ничего не найдено.",
            undo: "Вернуть",
            undoTooltip: "Вернуть трек во все прежние места",
            restoredBadge: "Возвращено",
            restoredSuccess: '"{name}" возвращён в прежние плейлисты.',
            restoredPartial: "Не удалось вернуть в: {list}",
            deleteRecord: "Удалить запись",
            exportJson: "Экспорт JSON",
            exportSuccess: "История экспортирована в JSON.",
            exportError: "Ошибка экспорта.",
            clearHistory: "Очистить",
            confirmClear: "Подтвердить",
            historyCleared: "История очищена.",
            close: "Закрыть",
            refresh: "Пересканировать плейлисты",
            refreshing: "Обновление...",
            supportProject: "Поддержать проект",
            tabPurge: "Текущий трек",
            tabCopies: "Дубликаты",
            tabCleanup: "Уборка",
            kindOthers: "Чужие",
            othersHint: "Треки, которые в ваши плейлисты добавили другие.",
            othersEmpty: "Никто другой не добавлял треки.",
            periodOlder: "Старше: {years}",
            periodIn: "Добавлены в {year}",
            periodOlderTitle: "Добавлены раньше чем",
            periodInTitle: "Добавлены в году",
            periodOwn: "Своё число лет",
            yearsLess: "На год меньше",
            yearsMore: "На год больше",
            keptTracks: "Оставлено",
            keptEmpty: "Вы пока не оставили ни одного трека.",
            keptDone: "Оставлено: {name}",
            keptBack: "Спрашивать снова",
            byAnyone: "Добавлены кем угодно",
            byOthers: "Добавлены другими",
            byName: "Добавил(а) {name}",
            newsTitle: "Что нового",
            newsUpdated: "Обновлено с {from} до {version}",
            newsDesc: "Что изменилось в каждой версии",
            logCleanup:
                "Уборка в одном месте|Дубликаты, другие версии песни, недоступные и забытые треки собраны на вкладке уборки. Там же можно сравнить два плейлиста.",
            logCopies:
                "Находит больше дубликатов|Иногда Spotify даёт одной записи несколько ID. Теперь такие копии считаются дубликатами. Если первая не играет, останется та, что играет.",
            logPeople:
                "Видно, кто добавил трек|Если это был кто-то другой, вы увидите фото, имя и дату. Можно убрать то, что добавил один человек.",
            logMove: "Перенос в плейлист|Уберите трек из плейлистов и сразу положите в другой.",
            logShared:
                "Общие плейлисты в безопасности|Поиск дубликатов и сравнение не трогают их без вашего разрешения. Заметка подскажет, если трек удалится для всех.",
            cleanShared: "Убирать в моих общих плейлистах",
            cleanJoined: "Убирать в чужих плейлистах",
            cleanGone: "Удалённое исчезнет у всех.",
            logPlace:
                "Сразу к нужному месту|Нажмите на обложку, и Spotify прокрутит плейлист до этого трека.",
            logHistory:
                "Понятная история|В ней видно, какая уборка что удалила. Экспортированную историю можно загрузить обратно.",
            logNews:
                "Новости прямо здесь|После обновления видно, что изменилось с вашей прошлой версии. Список всегда есть в настройках.",
            logFeedback:
                "Форма обратной связи|Сообщите о проблеме или предложите идею из настроек.",
            logButton: "Кнопка обновления|Появляется в панели, когда выходит новая версия.",
            logSmall: "Маленькие панели|Кнопки и тексты лучше помещаются в маленькой панели.",
            logVersion: "Версия в настройках|Видно, какая версия у вас и есть ли новее.",
            logCheck:
                "Ежедневная проверка|Раз в день спрашивает у GitHub о новых версиях. Это можно отключить.",
            logBadge: "Число плейлистов|Больше не перекрывает кнопки других расширений.",
            logRemove:
                "Удалить песню отовсюду|Из всех плейлистов, которые вы можете менять, и из любимых треков за один раз.",
            logUndo:
                "Отмена в любой момент|Сразу или позже из истории. Треки вернутся на свои места.",
            logOrder:
                "Порядок в плейлистах|Находите дубликаты, закрывайте плейлисты от изменений и смотрите статистику.",
            logLooks: "Ваш вид, ваш язык|Пять видов, двенадцать цветов и 11 языков.",
            byMe: "Добавлены мной",
            scopeTitle: "Чьи плейлисты",
            scopeMine: "Мои",
            scopeJoined: "Чужие",
            joinedAsk: "Эти плейлисты принадлежат другим. То, что вы удалите, исчезнет у всех, кто ими пользуется.",
            joinedShow: "Показать",
            kindVersions: "Версии",
            kindUnplayable: "Недоступные",
            kindForgotten: "Забытые",
            kindCompare: "Сравнить",
            versionsHint:
                "Похоже на одну песню в разных версиях, например сингл и ремастер. Заранее ничего не отмечено.",
            versionsBadge: "Одна песня, версий: {count}",
            versionsEmpty: "Ни в одном плейлисте нет двух версий одной песни.",
            unplayableHint: "Spotify сейчас не может их воспроизвести. Некоторые могут вернуться.",
            unplayableEmpty: "Все треки доступны.",
            forgottenHint: "Добавлены давно. Об оставленном треке больше не спросим.",
            forgottenEmpty: "Таких старых треков не осталось.",
            forgottenKeep: "Оставить",
            showMore: "Показать ещё",
            compareHint: "Треки, которые есть в обоих плейлистах. Они удаляются из второго.",
            comparePick: "Выберите плейлист",
            compareEmpty: "У этих плейлистов нет общих треков.",
            compareSwap: "Поменять плейлисты местами",
            lockedLeftOut: "Закрытые плейлисты не учитываются.",
            tracksFound: "Треков: {count}",
            tracksRemoved: "Удалено треков: {count}",
            tracksAsk: "Удалить треки: {count}?",
            addedByName: "Добавил(а) {name}, {date}",
            addedOn: "Добавлено: {date}",
            someone: "Кто-то другой",
            ticksMenu: "Добавить в плейлисты / убрать",
            ticksShort: "Добавить",
            ticksHint:
                "Отметьте плейлист, чтобы добавить, снимите отметку, чтобы убрать. До сохранения ничего не меняется.",
            ticksHere: "Уже есть в",
            ticksRecent: "Недавние",
            ticksRest: "Другие плейлисты",
            ticksSome: "часть",
            ticksSave: "Сохранить",
            ticksSaving: "Сохранение...",
            ticksSaved: "Сохранено: {changes}",
            ticksFailed: "Не получилось: {list}",
            ticksUndone: "Изменения отменены.",
            ticksWillAdd: "Будет добавлен",
            ticksWillRemove: "Будет удалён",
            ticksHow: "Отметьте, чтобы добавить, снимите, чтобы удалить",
            emptyAdd: "Добавить в плейлист",
            tracksMoved: "Перемещено в {name}: {count}",
            tracksMoveAsk: "Переместить треки ({count}) в {name}?",
            filterLabel: "Показать",
            filterAll: "Все треки",
            sortLabel: "Сортировка",
            sortOrder: "Порядок плейлиста",
            sortNewest: "Сначала новые",
            sortOldest: "Сначала старые",
            sortTitle: "Название",
            sortArtist: "Исполнитель",
            sortPerson: "Кто добавил",
            searchTracks: "Поиск в этом плейлисте",
            playlistHint:
                "Отфильтруйте и отсортируйте треки, затем отметьте те, что нужно удалить, переместить или добавить в другой плейлист.",
            shortcutAddLabel: "Клавиша для добавления",
            shortcutAddDesc: "Открывает плейлисты текущего трека, чтобы отметить нужные",
            keyAdd: "Добавить в плейлисты",
            keyMove: "Переместить в плейлист",
            keyAll: "Отметить всё или снять отметки",
            keyTabs: "Перейти на страницу панели",
            keySearch: "Поиск",
            keySave: "Сохранить отметки",
            powerLabel: "Клавиши строки поиска",
            powerDesc:
                "Открывает в центре окна строку поиска по трекам, плейлистам и всем функциям панели",
            powerPlaceholder: "Поиск треков, плейлистов и действий",
            powerSong: "Сейчас играет",
            powerPages: "Перейти",
            powerTracks: "Треки в ваших плейлистах",
            powerUndo: "Отменить: {name}",
            powerAdd: "Добавить играющий трек",
            powerOpen: "Открыть",
            listSortName: "По названию",
            listSortOwn: "Свой порядок",
            listSortPlayed: "Недавно прослушанные",
            listSortSpotify: "Как в Spotify",
            listSortAdded: "Последнее добавление",
            listSortSize: "Больше треков",
            listReverse: "В обратном порядке",
            playedAgo: "Прослушан: {when}",
            addedAgo: "Последнее добавление: {when}",
            neverPlayed: "Ещё не прослушан",
            onlyAll: "Все плейлисты",
            onlyOwn: "Только свои",
            onlyShared: "Общие",
            onlyCopies: "С дубликатами",
            onlyStale: "Не слушали полгода",
            onlyEmpty: "Пустые",
            logListFacts:
                "Когда вы слушали плейлист|На вкладке плейлистов видно, когда каждый слушали и когда в него что-то добавили. Сортируйте по этому, по размеру или как в Spotify, меняйте порядок на обратный или показывайте только общие, пустые или давно не прослушанные.",
            logLarge:
                "Для очень больших медиатек|Проверено на 909 плейлистах и 59 757 треках. Регулярная проверка сохраняет только изменения, а открытие настроек больше не подвешивает Spotify.",
            listDragHint: "Перетаскивайте плейлисты мышью, чтобы задать свой порядок.",
            ticksKey: "Отметить",
            keyMoveRow: "Перейти к соседней строке",
            logListOrder:
                "Свой порядок, список или сетка|Перетаскивайте плейлисты в своём порядке или сортируйте по названию и последнему прослушиванию. Показывайте галочки списком или сеткой и сворачивайте недавние. В поиске: стрелки, пробел ставит галочку, Enter сохраняет.",
            logTosses:
                "Корзина везде|Удалённое падает в корзину в любом оформлении и на любой странице и возвращается при отмене. Добавленное или перемещённое падает в обложку плейлиста.",
            logSongs:
                "Все выбранные треки|Если выбрано несколько треков, нажмите +3 рядом с названием, чтобы увидеть их все, каким бы длинным ни был список.",
            newPlaylist: "Новый плейлист",
            newPlaylistNamed: "Новый плейлист: {name}",
            newPlaylistName: "Название нового плейлиста",
            newPlaylistAdd: "Выбрать",
            newPlaylistHint:
                "Он создаётся при сохранении или перемещении. Отмена уберёт треки, но пустой плейлист останется.",
            logNewList:
                "Новые плейлисты|Добавляйте и перемещайте треки в плейлист, которого ещё нет. Введите название там, где выбираете плейлист.",
            logPower:
                "Строка поиска|Ctrl+Пробел открывает строку поиска в центре Spotify. Найдите трек или плейлист, добавьте в него играющий трек или перейдите к любой уборке и странице. Клавиши можно изменить в настройках.",
            logPlaylist:
                "Откройте плейлист|Нажмите на плейлист на вкладке плейлистов, чтобы фильтровать, искать и сортировать треки или увидеть, кто их добавил. Отмеченные можно удалить, переместить или скопировать.",
            logMoveMany:
                "Перемещение при уборке|Отмеченные при уборке треки можно не удалять, а переместить в другой плейлист.",
            logKeys:
                "Больше клавиш|Shift+T добавляет текущий трек в плейлисты. В панели есть клавиши для добавления, перемещения, отмены и поиска. Весь список в настройках.",
            addedTag: "Добавлено в {name}",
            logTicks:
                "Флажки для плейлистов|Щёлкните по треку правой кнопкой и увидите все свои плейлисты. Отметьте, чтобы добавить, снимите, чтобы убрать, и сохраните всё сразу. Поиск отвечает мгновенно.",
            moveTo: "Переместить в плейлист",
            moveTitle: "В какой плейлист?",
            movingTo: "Переместится в {name}",
            moveStop: "Не перемещать",
            slideMove: "Сдвиньте для переноса",
            moveCount: "Переместить ({count})",
            moveAsk: "Переместить в {name}?",
            movedDone: '"{name}" теперь в {playlist}.',
            moveHas: "Уже там",
            moveFailed: "Не удалось добавить в {name}. Ничего не удалено.",
            movedTag: "Перемещено в {name}",
            sharedMark: "Общий плейлист",
            sharedNote: "Общий: удалится у всех",
            sharedOffLabel: "Не отмечать общие плейлисты заранее",
            sharedOffDesc: "Вы отмечаете их сами, потому что трек удаляется у всех.",
            versionsLabel: "Искать другие версии",
            versionsDesc:
                "Показывает в разделе «Уборка» синглы, альбомные версии и ремастеры одной песни.",
            importJson: "Импорт",
            importDone: "Добавлено записей: {count}",
            importError: "Этот файл не похож на экспорт истории.",
            copiesCount: "Лишних копий: {count}",
            copiesSummary: "Лишних копий: {count} • Плейлистов: {playlists}",
            copiesHint: "Каждый трек остаётся в плейлисте один раз.",
            copiesEmpty: "Ни в одном плейлисте нет повторов.",
            copiesRemoved: "Удалено лишних копий: {count}",
            copiesFailed: "Не удалось очистить: {list}",
            controlsSection: "Управление",
            shortcutLabel: "Сочетание клавиш",
            shortcutDesc: "Открывает и закрывает панель текущего трека",
            shortcutHint: "Нажмите новую клавишу. Backspace отключает, Esc отменяет.",
            shortcutOff: "Выкл.",
            skipLabel: "Переключать после удаления",
            skipDesc: "Включает следующий трек, если удалить играющий",
            copyStays: "Останется",
            copyGoes: "Удалится",
            slideCopies: "Удалить копии",
            copiesPick: "Откройте плейлист, чтобы очистить только его.",
            copiesEmptyOne: "В этом плейлисте нет дубликатов.",
            copiesMenu: "Найти дубликаты",
            back: "Назад",
            guideText: "Удаляет трек сразу из всех ваших плейлистов.",
            guideLater: "Этот список есть в настройках.",
            guideStart: "Начать",
            keysAll: "Все сочетания клавиш",
            keySpace: "Пробел",
            keyRightClick: "Правый клик",
            keyTick: "Отметить строку под указателем или снять отметку",
            keyLock: "Закрыть этот плейлист на замок или открыть",
            keyOpen: "Открыть этот плейлист в Spotify",
            keyClose: "Закрыть панель",
            keyMenu: "На треках: удалить. На плейлисте: найти дубликаты.",
            tabPlaylists: "Плейлисты",
            playlistsSummary: "Плейлистов: {count} • Закрыто: {locked}",
            playlistsSearch: "Поиск плейлистов",
            onlyLocked: "Только закрытые",
            viewGrid: "Показать сеткой",
            viewList: "Показать списком",
            lockHint: "Нажмите на плейлист, чтобы открыть его. Замок закрывает его от изменений.",
            noLocked: "Закрытых плейлистов пока нет.",
            copiesLockedHint: "Этот плейлист закрыт, из него ничего не удаляется.",
            copiesEmptyOpen: "Дубликаты есть только в закрытых плейлистах.",
            updateSection: "Версия",
            versionRow: "Версия {version}",
            updateNone: "Последняя версия",
            updateOut: "Вышла {version}",
            updateGet: "У вас {version}. Скачайте новый файл и установите его заново.",
            updateRestart: "У вас {version}. Перезапустите Spotify, чтобы получить новую.",
            updateSoon: "{version} появится в течение часа",
            updateFailed: "Не удалось проверить",
            updateLabel: "Проверять обновления",
            updateDesc: "Раз в день спрашивает у GitHub, есть ли новая версия.",
            aboutSection: "О расширении",
            aboutDesc:
                "Удаляет трек сразу из всех плейлистов и возвращает его, если вы передумали.",
            feedbackSection: "Обратная связь",
            feedbackProblem: "Проблема",
            feedbackIdea: "Идея",
            feedbackProblemHint: "Что произошло и чего вы ожидали?",
            feedbackIdeaHint: "Что стоит улучшить?",
            feedbackAdds: "Добавится к сообщению: {info}",
            feedbackNote: "Отправка идёт на GitHub с вашего аккаунта. Сообщение увидят все.",
            feedbackSend: "Продолжить на GitHub",
            feedbackOpened: "Открыто в браузере. Отправьте там.",
            projectsSection: "Другие проекты",
            projectV0: "Статистика Last.fm, коллажи и комнаты для совместного прослушивания.",
            projectWaveform: "Полоса перемотки в виде звуковой волны для Spotify на компьютере.",
            projectObserver: "Узнайте, сколько вы смотрите, по каждому каналу.",
            copiesRestoring: "Возвращено: {done} из {total}",
            restoreSafe: "Если Spotify закроется, возврат продолжится при следующем запуске.",
            restoreResumed: "Завершаем прерванный возврат.",
            statPlaylists: "Плейлисты",
            statSongs: "Разные треки",
            statSize: "На диске, около",
            indexChecked: "Проверено: {time}",
            indexEmpty: "Пусто. Следующее сканирование заполнит индекс.",
            indexClear: "Очистить",
            indexAsk:
                "Очистить индекс? Плейлисты, замки и история останутся. Следующее сканирование займёт больше времени.",
            indexCleared: "Индекс плейлистов очищен.",
            tabStats: "Статистика",
            statsSince: "С {date}",
            statsTotal: "мест очищено всего",
            statSongsRemoved: "Удалено треков",
            statCopies: "Лишние копии",
            statLists: "Очищено плейлистов",
            statsDays: "Последние 5 недель",
            statsTop: "Чаще всего очищались",
            statsEmpty: "Пока ничего не очищено. Первая очистка появится здесь.",
            supportTitle: "Пригодилось?",
            supportPitch: "Делаю один, бесплатно для всех. Если это сэкономило вам время, угостите меня кофе.",
            supportLater: "Не сейчас",
            indexClearRow: "Очистить индекс",
            removeAsk: "Удалить из мест: {count}?",
            copiesAsk: "Удалить лишние копии: {count}?",
            statsInfo: "Отменённые удаления не считаются. Цифры остаются на этом компьютере.",
            lockMarkLabel: "Замок на странице плейлиста",
            lockMarkDesc:
                "Показывает замок над названием на страницах закрытых вами плейлистов. На остальных ничего не появляется.",
            lockMarkTooltip: "Who Added This?!: закрыт. Нажмите, чтобы изменить.",
            supportLike: "Нравится? Поддержите проект",
            dayForgotten: "Уже нет в истории: {count}",
            dayEmpty: "В этот день ничего не удалялось.",
            clearedText: "лишних копий удалено",
            clearedFrom: "Плейлисты: {count}",
            clearedRest: "Показать остальные ({count})",
            statsLastWeek: "мест очищено за прошлую неделю",
            tabHistory: "История",
            tabSettings: "Настройки",
            settingsTitle: "Настройки",
            appearanceSection: "Оформление",
            indexSection: "Индекс плейлистов",
            rescanNow: "Обновить индекс",
            rescanDone: "Индекс обновлён ({count} плейлистов).",
            languageSection: "Язык",
            languageAuto: "Как в Spotify",
            accentSection: "Цвет",
            accentNames:
                "Spotify Original|Spotify Original (с углублениями)|Красный|Оранжевый|Янтарный|Зелёный|Бирюзовый|Синий|Индиго|Фиолетовый|Розовый|Графитовый",
            badgeSection: "Счётчики",
            playEgg: "Открыть пасхалку",
            includeLikedLabel: "Учитывать Любимые треки",
            includeLikedDesc: "Добавлять +1 к счётчику, если трек в Любимых",
            rowCountLabel: "Числа в списках треков",
            rowCountDesc:
                "Показывать рядом с кнопкой добавления, в скольких местах есть трек, начиная с двух",
            rowCountTooltip: "Сохранён в местах: {count}. Нажмите, чтобы убрать лишнее.",
            unknownTrack: "Неизвестный трек",
            unknownArtist: "Неизвестный исполнитель",
            untitledPlaylist: "Плейлист без названия",
        },
        ja: {
            appName: "Who Added This?!",
            contextRemove: "すべてのプレイリストから削除",
            unreadable:
                "{count} 件のプレイリストを読み込めませんでした。再スキャンして確認してください。",
            restoreNote: "元に戻すと、曲は元の位置に戻ります。追加日は新しくなります。",
            playbarTooltipCount: "{count}個のプレイリストに登録 • クリックして開く",
            playbarTooltipOne: "1個のプレイリストに登録 • クリックして開く",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "帯をスライドしてカット",
            slideRemove: "スライドして削除",
            protectedSection: "ロック中のプレイリスト",
            protectedDesc: "ロックしたプレイリストは最初から選択されず、選択する前に確認します。",
            protect: "ロック",
            unprotect: "ロック解除",
            lockedAsk: "ロック中です。ここからも削除しますか？",
            yes: "はい",
            no: "いいえ",
            openPlaylist: "プレイリストを開く",
            openTrack: "曲を開く",
            supportShort: "コーヒーをおごる",
            skinPiano: "Piano Black",
            skinPianoDesc: "ほぼ黒、最も高いコントラスト",
            skinTactile: "Tactile",
            skinTactileDesc: "濃いグレーと立体的なボタン",
            skinGlass: "Glass",
            skinGlassDesc: "半透明で背景をぼかす",
            skinNative: "Spotify Native",
            skinNativeDesc: "フラット、テーマの色を使用",
            scanning: "スキャン中...",
            scanningProgress: "スキャン中 ({progress})...",
            scanningAlready: "すでにスキャン中です...",
            invalidTrack: "有効な曲が選択されていません。",
            noPlayingTrack: "再生中の曲がありません。",
            notFound: "「{name}」はお気に入りやプレイリストに見つかりませんでした。",
            scanError: "スキャン中にエラーが発生しました。",
            foundInMany: "保存先",
            selectAll: "すべて選択",
            deselectAll: "選択解除",
            likedSongs: "お気に入りの曲",
            likedBadge: "お気に入り",
            cancel: "キャンセル",
            removeCount: "削除 ({count})",
            removing: "削除中...",
            removedSuccessOne: "「{name}」を1か所から削除しました。",
            removedSuccessMany: "「{name}」を{count}か所から削除しました。",
            removedPartial: "{removed}か所から削除、{failed}か所で失敗しました。",
            historySummary: "{tracks}曲 • {playlists}プレイリスト",
            searchPlaceholder: "曲名・アーティスト・プレイリストを検索...",
            historyEmpty: "削除履歴はまだありません。",
            historyNoMatch: "一致する履歴がありません。",
            undo: "元に戻す",
            undoTooltip: "削除したすべての場所に戻す",
            restoredBadge: "復元済み",
            restoredSuccess: "「{name}」を元の場所に戻しました。",
            restoredPartial: "復元できなかった場所: {list}",
            deleteRecord: "履歴を削除",
            exportJson: "JSON出力",
            exportSuccess: "履歴をJSONでエクスポートしました。",
            exportError: "エクスポートに失敗しました。",
            clearHistory: "クリア",
            confirmClear: "確認",
            historyCleared: "削除履歴をクリアしました。",
            close: "閉じる",
            refresh: "プレイリストを再スキャン",
            refreshing: "再スキャン中...",
            supportProject: "プロジェクトを支援",
            tabPurge: "現在の曲",
            tabCopies: "重複",
            tabCleanup: "整理",
            kindOthers: "ほかの人",
            othersHint: "ほかの人がプレイリストに追加した曲です。",
            othersEmpty: "ほかの人が追加した曲はありません。",
            periodOlder: "{years}以上前",
            periodIn: "{year}年に追加",
            periodOlderTitle: "追加からの年数",
            periodInTitle: "追加した年",
            periodOwn: "年数を指定",
            yearsLess: "1年減らす",
            yearsMore: "1年増やす",
            keptTracks: "残した曲",
            keptEmpty: "残した曲はまだありません。",
            keptDone: "残しました: {name}",
            keptBack: "もう一度聞く",
            byAnyone: "全員が追加した曲",
            byOthers: "ほかの人が追加した曲",
            byName: "{name} が追加した曲",
            newsTitle: "新機能",
            newsUpdated: "{from} から {version} に更新しました",
            newsDesc: "各バージョンの変更点",
            logCleanup: "整理を1か所で|重複、同じ曲の別バージョン、再生できない曲、忘れていた曲を整理タブにまとめました。2つのプレイリストの比較もできます。",
            logCopies:
                "重複をもっと見つける|Spotifyは同じ録音に複数のIDを付けることがあります。それも重複として扱います。最初の曲が再生できない場合は、再生できる方を残します。",
            logPeople: "誰が追加したかわかる|ほかの人が追加した曲には、写真、名前、日付が表示されます。その人が追加した曲だけを整理することもできます。",
            logMove: "プレイリストに移動|曲をプレイリストから外し、そのまま別のプレイリストに入れられます。",
            logShared: "共有プレイリストを保護|重複と比較では、許可するまで変更しません。全員のプレイリストから消える場合は、お知らせが出ます。",
            cleanShared: "自分の共有プレイリストも整理",
            cleanJoined: "ほかの人のプレイリストも整理",
            cleanGone: "削除した曲は全員のプレイリストから消えます。",
            logPlace: "曲の位置へすぐ移動|カバーをクリックすると、プレイリスト内の曲の位置までスクロールします。",
            logHistory: "わかりやすい履歴|どの整理で何を削除したかがわかります。書き出した履歴を読み込むこともできます。",
            logNews: "新機能をここで確認|更新後に、前のバージョンからの変更点が表示されます。一覧は設定でいつでも見られます。",
            logFeedback: "フィードバックフォーム|設定から問題の報告やアイデアの提案ができます。",
            logButton: "更新ボタン|新しいバージョンが出るとパネルに表示されます。",
            logSmall: "小さいパネル|パネルが小さいときも、ボタンや文字が収まりやすくなりました。",
            logVersion: "設定にバージョン表示|使っているバージョンと、新しいものがあるかを確認できます。",
            logCheck: "毎日の確認|1日1回、GitHubで新しいバージョンを確認します。オフにもできます。",
            logBadge: "プレイリスト数|ほかの拡張機能のボタンと重ならなくなりました。",
            logRemove: "曲をすべての場所から削除|編集できるすべてのプレイリストとお気に入りの曲から、一度に削除します。",
            logUndo: "いつでも元に戻せる|すぐにでも、後で履歴からでも。曲は元の位置に戻ります。",
            logOrder: "きれいに保つ|重複を見つけ、変えたくないプレイリストをロックし、統計を確認できます。",
            logLooks: "好みの見た目と言語|5つの見た目、12色、11言語。",
            byMe: "自分が追加した曲",
            scopeTitle: "誰のプレイリスト",
            scopeMine: "自分",
            scopeJoined: "ほかの人",
            joinedAsk: "これらはほかの人のプレイリストです。削除した曲は、使っている全員のプレイリストから消えます。",
            joinedShow: "表示する",
            kindVersions: "別バージョン",
            kindUnplayable: "再生不可",
            kindForgotten: "忘れた曲",
            kindCompare: "比較",
            versionsHint: "シングルとリマスターなど、同じ曲の別バージョンのようです。最初は何も選択されていません。",
            versionsBadge: "同じ曲の別バージョン: {count}",
            versionsEmpty: "同じ曲の別バージョンがあるプレイリストはありません。",
            unplayableHint: "現在 Spotify で再生できない曲です。後で戻ることもあります。",
            unplayableEmpty: "すべての曲を再生できます。",
            forgottenHint: "ずっと前に追加した曲です。残した曲は二度と聞かれません。",
            forgottenEmpty: "これほど古い曲はもうありません。",
            forgottenKeep: "残す",
            showMore: "もっと見る",
            compareHint: "両方のプレイリストにある曲です。2つ目から削除されます。",
            comparePick: "プレイリストを選択",
            compareEmpty: "共通の曲はありません。",
            compareSwap: "プレイリストを入れ替える",
            lockedLeftOut: "ロック中のプレイリストは含まれません。",
            tracksFound: "曲数: {count}",
            tracksRemoved: "削除した曲: {count}",
            tracksAsk: "{count} 曲を削除しますか?",
            addedByName: "{name} が追加、{date}",
            addedOn: "追加日: {date}",
            someone: "ほかの人",
            ticksMenu: "プレイリストに追加 / 削除",
            ticksShort: "追加",
            ticksHint: "チェックを入れると追加、外すと削除します。保存するまで何も変わりません。",
            ticksHere: "追加済み",
            ticksRecent: "最近使用",
            ticksRest: "その他のプレイリスト",
            ticksSome: "一部",
            ticksSave: "保存",
            ticksSaving: "保存中...",
            ticksSaved: "保存しました: {changes}",
            ticksFailed: "失敗: {list}",
            ticksUndone: "変更を元に戻しました。",
            ticksWillAdd: "追加されます",
            ticksWillRemove: "削除されます",
            ticksHow: "チェックで追加、外すと削除",
            emptyAdd: "プレイリストに追加",
            tracksMoved: "{name}へ移動した曲：{count}",
            tracksMoveAsk: "{count}曲を{name}へ移動しますか？",
            filterLabel: "表示",
            filterAll: "すべての曲",
            sortLabel: "並べ替え",
            sortOrder: "プレイリスト順",
            sortNewest: "新しい順",
            sortOldest: "古い順",
            sortTitle: "タイトル",
            sortArtist: "アーティスト",
            sortPerson: "追加した人",
            searchTracks: "このプレイリスト内を検索",
            playlistHint: "曲を絞り込んで並べ替え、削除・移動・別の場所へ追加したい曲にチェックを入れます。",
            shortcutAddLabel: "追加用のショートカット",
            shortcutAddDesc: "再生中の曲のプレイリストを開き、チェックを付け外しします",
            keyAdd: "プレイリストに追加",
            keyMove: "プレイリストへ移動",
            keyAll: "すべてチェックまたは解除",
            keyTabs: "パネルのページへ移動",
            keySearch: "検索",
            keySave: "チェックを保存",
            powerLabel: "検索バーのショートカット",
            powerDesc: "曲、プレイリスト、パネルのすべての機能を探せる検索バーをウィンドウ中央に開きます",
            powerPlaceholder: "曲・プレイリスト・操作を検索",
            powerSong: "再生中",
            powerPages: "移動",
            powerTracks: "プレイリスト内の曲",
            powerUndo: "元に戻す：{name}",
            powerAdd: "再生中の曲を追加",
            powerOpen: "開く",
            listSortName: "名前順",
            listSortOwn: "自分の順番",
            listSortPlayed: "最近再生した順",
            listSortSpotify: "Spotifyの順番",
            listSortAdded: "最後に追加した順",
            listSortSize: "曲が多い順",
            listReverse: "逆順",
            playedAgo: "再生：{when}",
            addedAgo: "最後の追加：{when}",
            neverPlayed: "まだ再生していません",
            onlyAll: "すべてのプレイリスト",
            onlyOwn: "自分のものだけ",
            onlyShared: "共有中",
            onlyCopies: "重複あり",
            onlyStale: "半年再生していない",
            onlyEmpty: "空",
            logListFacts:
                "プレイリストを再生した日|プレイリストタブに、最後に再生した時と曲を追加した時が表示されます。それらや曲数、Spotifyの順番で並べ替えたり、逆順にしたり、共有中・空・長く再生していないものだけを表示したりできます。",
            logLarge:
                "とても大きなライブラリに対応|909個のプレイリストと59,757曲でテスト済みです。定期チェックは変わった分だけを保存し、設定を開いてもSpotifyが止まらなくなりました。",
            listDragHint: "マウスでプレイリストをドラッグすると、自分の順番に並べられます。",
            ticksKey: "チェック",
            keyMoveRow: "行を移動",
            logListOrder:
                "自分の順番、リストとグリッド|プレイリストをドラッグして自分の順番に並べたり、名前順や最近再生した順にしたりできます。チェック画面はリストかグリッドで表示でき、最近使ったものは折りたためます。検索では矢印キーで移動、スペースでチェック、Enterで保存します。",
            logTosses: "どこでもゴミ箱|削除した曲はどのデザインやページでもゴミ箱に落ち、元に戻すと出てきます。追加や移動をした曲はプレイリストのカバーに入ります。",
            logSongs:
                "選んだ曲をすべて表示|複数の曲を選んでいるとき、名前の横の+3をクリックすると、どんなに長いリストでもすべて見られます。",
            newPlaylist: "新しいプレイリスト",
            newPlaylistNamed: "新しいプレイリスト：{name}",
            newPlaylistName: "新しいプレイリストの名前",
            newPlaylistAdd: "使う",
            newPlaylistHint: "保存または移動したときに作成されます。元に戻すと曲は消えますが、空のプレイリストは残ります。",
            logNewList: "新しいプレイリスト|まだないプレイリストに曲を追加・移動できます。プレイリストを選ぶ画面で名前を入力してください。",
            logPower:
                "検索バー|Ctrl+SpaceでSpotifyの中央に検索バーが開きます。曲やプレイリストを探す、再生中の曲を追加する、整理や各ページへ移動することができます。キーは設定で変更できます。",
            logPlaylist:
                "プレイリストを開く|プレイリストタブでプレイリストをクリックすると、曲の絞り込み・検索・並べ替えや、追加した人の確認ができます。チェックした曲は削除・移動・コピーできます。",
            logMoveMany: "整理しながら移動|整理タブでチェックした曲を、削除せずに別のプレイリストへ移動できます。",
            logKeys:
                "ショートカットを追加|Shift+Tで再生中の曲をプレイリストに追加できます。パネル内では追加・移動・元に戻す・検索をキーで操作できます。一覧は設定にあります。",
            addedTag: "{name} に追加",
            logTicks:
                "プレイリストのチェックボックス|曲を右クリックすると、すべてのプレイリストが表示されます。チェックで追加、外して削除し、まとめて保存できます。検索はすぐに結果が出ます。",
            moveTo: "プレイリストへ移動",
            moveTitle: "どのプレイリストへ移動しますか?",
            movingTo: "移動先: {name}",
            moveStop: "移動しない",
            slideMove: "スライドして移動",
            moveCount: "移動 ({count})",
            moveAsk: "{name} へ移動しますか?",
            movedDone: "「{name}」を {playlist} へ移動しました。",
            moveHas: "追加済み",
            moveFailed: "{name} に追加できませんでした。何も削除していません。",
            movedTag: "{name} へ移動",
            sharedMark: "共有プレイリスト",
            sharedNote: "共有: 全員から削除されます",
            sharedOffLabel: "共有プレイリストは最初に選択しない",
            sharedOffDesc: "削除は全員に影響するため、自分で選択します。",
            versionsLabel: "別バージョンを探す",
            versionsDesc: "同じ曲のシングル、アルバム版、リマスターを「整理」に表示します。",
            importJson: "インポート",
            importDone: "追加した記録: {count}",
            importError: "書き出した履歴ファイルではありません。",
            copiesCount: "余分なコピー: {count}",
            copiesSummary: "余分なコピー: {count} • プレイリスト: {playlists}",
            copiesHint: "どの曲もプレイリストに1つは残ります。",
            copiesEmpty: "同じ曲が2回入っているプレイリストはありません。",
            copiesRemoved: "削除した余分なコピー: {count}",
            copiesFailed: "整理できませんでした: {list}",
            controlsSection: "操作",
            shortcutLabel: "キーボードショートカット",
            shortcutDesc: "再生中の曲のパネルを開閉します",
            shortcutHint: "新しいキーを押してください。Backspaceでオフ、Escでキャンセル。",
            shortcutOff: "オフ",
            skipLabel: "削除後にスキップ",
            skipDesc: "再生中の曲を削除すると次の曲へ進みます",
            copyStays: "残す",
            copyGoes: "削除",
            slideCopies: "余分を削除",
            copiesPick: "1つだけ整理するには、プレイリストを開いてください。",
            copiesEmptyOne: "このプレイリストに重複はありません。",
            copiesMenu: "重複を探す",
            back: "戻る",
            guideText: "1曲をすべてのプレイリストから一度に削除します。",
            guideLater: "この一覧は設定から確認できます。",
            guideStart: "はじめる",
            keysAll: "すべてのショートカット",
            keySpace: "スペース",
            keyRightClick: "右クリック",
            keyTick: "ポインターの下の行を選択・解除",
            keyLock: "そのプレイリストをロック・解除",
            keyOpen: "そのプレイリストをSpotifyで開く",
            keyClose: "パネルを閉じる",
            keyMenu: "曲では削除、プレイリストでは重複を検索",
            tabPlaylists: "プレイリスト",
            playlistsSummary: "プレイリスト: {count} • ロック中: {locked}",
            playlistsSearch: "プレイリストを検索",
            onlyLocked: "ロック中のみ",
            viewGrid: "グリッド表示",
            viewList: "リスト表示",
            lockHint: "プレイリストをクリックすると開きます。南京錠でロックできます。",
            noLocked: "ロック中のプレイリストはまだありません。",
            copiesLockedHint: "このプレイリストはロック中のため、何も削除されません。",
            copiesEmptyOpen: "重複があるのはロック中のプレイリストだけです。",
            updateSection: "バージョン",
            versionRow: "バージョン {version}",
            updateNone: "最新です",
            updateOut: "{version} が出ました",
            updateGet: "現在は {version} です。新しいファイルをダウンロードして、もう一度インストールしてください。",
            updateRestart: "現在は {version} です。Spotifyを再起動すると新しくなります。",
            updateSoon: "{version} は1時間以内に届きます",
            updateFailed: "確認できませんでした",
            updateLabel: "アップデートを確認",
            updateDesc: "新しいバージョンがあるか、1日1回GitHubに問い合わせます。",
            aboutSection: "このアプリについて",
            aboutDesc: "曲をすべてのプレイリストから一度に削除し、気が変わったら元に戻せます。",
            feedbackSection: "フィードバック",
            feedbackProblem: "問題",
            feedbackIdea: "アイデア",
            feedbackProblemHint: "何が起きましたか？本来はどうなるはずでしたか？",
            feedbackIdeaHint: "どうすればもっと良くなりますか？",
            feedbackAdds: "メッセージに追加される情報: {info}",
            feedbackNote: "GitHubのアカウントで送信します。内容は誰でも読めます。",
            feedbackSend: "GitHubで続ける",
            feedbackOpened: "ブラウザで開きました。そこから送信してください。",
            projectsSection: "その他のプロジェクト",
            projectV0: "Last.fmの統計、コラージュ、ライブリスニングルーム。",
            projectWaveform: "Spotifyデスクトップ版の波形シークバー。",
            projectObserver: "視聴時間をチャンネルごとに確認できます。",
            copiesRestoring: "元に戻しています: {done} / {total}",
            restoreSafe: "Spotifyが終了しても、次回起動時に続きから再開します。",
            restoreResumed: "中断された復元を完了しています。",
            statPlaylists: "プレイリスト",
            statSongs: "曲の種類",
            statSize: "ディスク使用量(約)",
            indexChecked: "最終確認: {time}",
            indexEmpty: "空です。次のスキャンで再作成されます。",
            indexClear: "消去",
            indexAsk:
                "インデックスを消去しますか?プレイリスト、ロック、履歴は残ります。次のスキャンは時間がかかります。",
            indexCleared: "プレイリストのインデックスを消去しました。",
            tabStats: "統計",
            statsSince: "{date}から",
            statsTotal: "か所を整理しました",
            statSongsRemoved: "削除した曲",
            statCopies: "余分なコピー",
            statLists: "整理したプレイリスト",
            statsDays: "過去5週間",
            statsTop: "最も整理した場所",
            statsEmpty: "まだ何も整理していません。最初の整理がここに表示されます。",
            supportTitle: "お役に立ちましたか？",
            supportPitch: "ひとりで作っていて、誰でも無料で使えます。少しでも手間が省けたら、コーヒーを一杯おごってください。",
            supportLater: "今はしない",
            indexClearRow: "インデックスを消去",
            removeAsk: "{count}か所から削除しますか?",
            copiesAsk: "余分なコピー{count}件を削除しますか?",
            statsInfo: "元に戻した分は含まれません。数値はこのパソコンにのみ保存されます。",
            lockMarkLabel: "プレイリストページの鍵",
            lockMarkDesc: "ロックしたプレイリストのページで、名前の上に鍵を表示します。ほかのプレイリストには表示されません。",
            lockMarkTooltip: "Who Added This?!: ロック中。クリックして管理します。",
            supportLike: "気に入ったらプロジェクトを支援",
            dayForgotten: "履歴に残っていない分: {count}",
            dayEmpty: "この日は何も削除していません。",
            clearedText: "件の余分なコピーを削除",
            clearedFrom: "プレイリスト: {count}",
            clearedRest: "残りを表示 ({count})",
            statsLastWeek: "か所を先週整理しました",
            tabHistory: "履歴",
            tabSettings: "設定",
            settingsTitle: "設定",
            appearanceSection: "外観（テーマ）",
            indexSection: "プレイリストインデックス",
            rescanNow: "今すぐ再スキャン",
            rescanDone: "インデックスを更新しました（{count}個）。",
            languageSection: "言語",
            languageAuto: "Spotifyと同じ",
            accentSection: "カラー",
            accentNames:
                "Spotify Original|Spotify Original (くぼみ)|レッド|オレンジ|アンバー|グリーン|ティール|ブルー|インディゴ|パープル|ピンク|グラファイト",
            badgeSection: "カウント",
            playEgg: "イースターエッグを見る",
            includeLikedLabel: "お気に入りの曲をカウントに含める",
            includeLikedDesc: "お気に入り登録時にカウントを+1する",
            rowCountLabel: "曲リストの数字",
            rowCountDesc: "2か所以上にある曲の保存先の数を追加ボタンの横に表示します",
            rowCountTooltip: "{count}か所に保存されています。クリックして整理します。",
            unknownTrack: "不明な曲",
            unknownArtist: "不明なアーティスト",
            untitledPlaylist: "無題のプレイリスト",
        },
        ko: {
            appName: "Who Added This?!",
            contextRemove: "모든 플레이리스트에서 제거",
            unreadable: "플레이리스트 {count}개를 읽지 못했습니다. 다시 스캔하여 확인하세요.",
            restoreNote: "되돌리면 곡이 원래 위치로 돌아갑니다. 추가한 날짜는 새로 바뀝니다.",
            playbarTooltipCount: "{count}개 플레이리스트에 있음 • 클릭하여 열기",
            playbarTooltipOne: "1개 플레이리스트에 있음 • 클릭하여 열기",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "띠를 밀어서 잘라내기",
            slideRemove: "밀어서 제거",
            protectedSection: "잠긴 플레이리스트",
            protectedDesc:
                "잠긴 플레이리스트는 선택 해제된 상태로 시작하며 선택하기 전에 확인합니다.",
            protect: "잠그기",
            unprotect: "잠금 해제",
            lockedAsk: "잠겨 있습니다. 여기서도 제거할까요?",
            yes: "예",
            no: "아니요",
            openPlaylist: "플레이리스트 열기",
            openTrack: "곡 열기",
            supportShort: "커피 한 잔 사주기",
            skinPiano: "Piano Black",
            skinPianoDesc: "거의 검정, 가장 강한 대비",
            skinTactile: "Tactile",
            skinTactileDesc: "짙은 회색과 입체 버튼",
            skinGlass: "Glass",
            skinGlassDesc: "반투명, 배경을 흐리게 표시",
            skinNative: "Spotify Native",
            skinNativeDesc: "플랫, 테마 색상 사용",
            scanning: "검색 중...",
            scanningProgress: "검색 중 ({progress})...",
            scanningAlready: "이미 검색이 진행 중입니다...",
            invalidTrack: "유효한 곡이 선택되지 않았습니다.",
            noPlayingTrack: "현재 재생 중인 곡이 없습니다.",
            notFound: '"{name}" 곡을 좋아요 표시한 곡이나 플레이리스트에서 찾지 못했습니다.',
            scanError: "검색 중 오류가 발생했습니다.",
            foundInMany: "저장된 위치",
            selectAll: "모두 선택",
            deselectAll: "선택 해제",
            likedSongs: "좋아요 표시한 곡",
            likedBadge: "좋아요",
            cancel: "취소",
            removeCount: "제거 ({count})",
            removing: "제거 중...",
            removedSuccessOne: '"{name}" 곡을 1곳에서 제거했습니다.',
            removedSuccessMany: '"{name}" 곡을 {count}곳에서 제거했습니다.',
            removedPartial: "{removed}곳에서 제거됨, {failed}곳 실패.",
            historySummary: "{tracks}곡 • {playlists}개 플레이리스트",
            searchPlaceholder: "곡, 아티스트 또는 플레이리스트 검색...",
            historyEmpty: "아직 제거된 곡 기록이 없습니다.",
            historyNoMatch: "일치하는 기록이 없습니다.",
            undo: "되돌리기",
            undoTooltip: "제거된 모든 위치로 곡 복원",
            restoredBadge: "복원됨",
            restoredSuccess: '"{name}" 곡을 이전 위치로 복원했습니다.',
            restoredPartial: "복원하지 못한 위치: {list}",
            deleteRecord: "기록 삭제",
            exportJson: "JSON 내보내기",
            exportSuccess: "기록을 JSON으로 내보냈습니다.",
            exportError: "내보내기에 실패했습니다.",
            clearHistory: "지우기",
            confirmClear: "확인",
            historyCleared: "제거 기록이 지워졌습니다.",
            close: "닫기",
            refresh: "플레이리스트 다시 스캔",
            refreshing: "다시 스캔 중...",
            supportProject: "프로젝트 후원하기",
            tabPurge: "현재 곡",
            tabCopies: "중복",
            tabCleanup: "정리",
            kindOthers: "다른 사람",
            othersHint: "다른 사람이 내 플레이리스트에 추가한 곡입니다.",
            othersEmpty: "다른 사람이 추가한 곡이 없습니다.",
            periodOlder: "{years} 이상 지남",
            periodIn: "{year}년에 추가",
            periodOlderTitle: "추가한 지 지난 기간",
            periodInTitle: "추가한 연도",
            periodOwn: "직접 입력",
            yearsLess: "1년 줄이기",
            yearsMore: "1년 늘리기",
            keptTracks: "남긴 곡",
            keptEmpty: "아직 남긴 곡이 없습니다.",
            keptDone: "남김: {name}",
            keptBack: "다시 묻기",
            byAnyone: "모두가 추가한 곡",
            byOthers: "다른 사람이 추가한 곡",
            byName: "{name} 님이 추가한 곡",
            newsTitle: "새로운 기능",
            newsUpdated: "{from}에서 {version}(으)로 업데이트됨",
            newsDesc: "버전별 변경 사항",
            logCleanup:
                "한곳에서 정리|중복, 같은 곡의 다른 버전, 재생할 수 없는 곡, 잊고 있던 곡을 정리 탭에 모았습니다. 두 플레이리스트를 비교할 수도 있습니다.",
            logCopies:
                "더 많은 중복을 찾음|Spotify는 같은 녹음에 여러 ID를 주기도 합니다. 이제 이런 곡도 중복으로 봅니다. 첫 번째 곡을 재생할 수 없으면 재생되는 곡을 남깁니다.",
            logPeople: "누가 추가했는지 확인|다른 사람이 추가했다면 사진, 이름, 날짜가 보입니다. 한 사람이 추가한 곡만 정리할 수도 있습니다.",
            logMove: "플레이리스트로 이동|곡을 플레이리스트에서 빼서 한 번에 다른 플레이리스트에 넣습니다.",
            logShared: "공유 플레이리스트 보호|중복과 비교는 허용하기 전까지 건드리지 않습니다. 모든 사람에게서 삭제되는 경우 알려 줍니다.",
            cleanShared: "내 공유 플레이리스트도 정리",
            cleanJoined: "다른 사람의 플레이리스트도 정리",
            cleanGone: "삭제한 곡은 모든 사람에게서 사라집니다.",
            logPlace: "곡의 위치로 바로 이동|커버를 클릭하면 플레이리스트에서 그 곡의 위치로 스크롤합니다.",
            logHistory: "더 알기 쉬운 기록|어떤 정리로 무엇을 삭제했는지 보여 줍니다. 내보낸 기록을 다시 가져올 수도 있습니다.",
            logNews: "새로운 기능을 여기서|업데이트 후 이전 버전에서 달라진 점을 보여 줍니다. 목록은 설정에 항상 있습니다.",
            logFeedback: "의견 보내기|설정에서 문제를 신고하거나 아이디어를 제안하세요.",
            logButton: "업데이트 버튼|새 버전이 나오면 패널에 나타납니다.",
            logSmall: "작은 패널|패널이 작아도 버튼과 글자가 더 잘 맞습니다.",
            logVersion: "설정에서 버전 확인|사용 중인 버전과 새 버전이 있는지 볼 수 있습니다.",
            logCheck: "매일 확인|하루에 한 번 GitHub에서 새 버전을 확인합니다. 끌 수 있습니다.",
            logBadge: "플레이리스트 수|다른 확장 프로그램의 버튼과 더 이상 겹치지 않습니다.",
            logRemove: "모든 곳에서 곡 삭제|편집할 수 있는 모든 플레이리스트와 좋아요 표시한 곡에서 한 번에 삭제합니다.",
            logUndo: "언제든 실행 취소|바로 또는 나중에 기록에서. 곡은 원래 자리로 돌아갑니다.",
            logOrder: "깔끔하게 유지|중복을 찾고, 그대로 둘 플레이리스트를 잠그고, 통계를 확인하세요.",
            logLooks: "원하는 모습과 언어|다섯 가지 디자인, 열두 가지 색, 11개 언어.",
            byMe: "내가 추가한 곡",
            scopeTitle: "누구의 플레이리스트",
            scopeMine: "내 것",
            scopeJoined: "다른 사람 것",
            joinedAsk: "다른 사람의 플레이리스트입니다. 여기서 삭제한 곡은 사용하는 모든 사람에게서 사라집니다.",
            joinedShow: "표시",
            kindVersions: "다른 버전",
            kindUnplayable: "재생 불가",
            kindForgotten: "잊힌 곡",
            kindCompare: "비교",
            versionsHint: "싱글과 리마스터처럼 같은 노래의 다른 버전으로 보입니다. 미리 선택된 항목은 없습니다.",
            versionsBadge: "같은 노래, 버전 {count}개",
            versionsEmpty: "같은 노래의 두 버전이 있는 플레이리스트가 없습니다.",
            unplayableHint: "지금 Spotify에서 재생할 수 없는 곡입니다. 나중에 돌아올 수도 있습니다.",
            unplayableEmpty: "모든 곡을 재생할 수 있습니다.",
            forgottenHint: "오래전에 추가한 곡입니다. 남긴 곡은 다시 묻지 않습니다.",
            forgottenEmpty: "이렇게 오래된 곡은 더 없습니다.",
            forgottenKeep: "남기기",
            showMore: "더 보기",
            compareHint: "두 플레이리스트에 모두 있는 곡입니다. 두 번째에서 삭제됩니다.",
            comparePick: "플레이리스트 선택",
            compareEmpty: "공통된 곡이 없습니다.",
            compareSwap: "플레이리스트 맞바꾸기",
            lockedLeftOut: "잠긴 플레이리스트는 제외됩니다.",
            tracksFound: "곡: {count}",
            tracksRemoved: "삭제한 곡: {count}",
            tracksAsk: "{count}곡을 삭제할까요?",
            addedByName: "{name} 님이 추가, {date}",
            addedOn: "추가: {date}",
            someone: "다른 사람",
            ticksMenu: "플레이리스트에 추가 / 제거",
            ticksShort: "추가",
            ticksHint: "체크하면 추가되고, 체크를 풀면 제거됩니다. 저장하기 전에는 아무것도 바뀌지 않습니다.",
            ticksHere: "이미 있는 곳",
            ticksRecent: "최근 사용",
            ticksRest: "다른 플레이리스트",
            ticksSome: "일부",
            ticksSave: "저장",
            ticksSaving: "저장 중...",
            ticksSaved: "저장됨: {changes}",
            ticksFailed: "실패: {list}",
            ticksUndone: "변경을 취소했습니다.",
            ticksWillAdd: "추가됩니다",
            ticksWillRemove: "삭제됩니다",
            ticksHow: "체크하면 추가, 해제하면 삭제",
            emptyAdd: "플레이리스트에 추가",
            tracksMoved: "{name}(으)로 이동한 곡: {count}",
            tracksMoveAsk: "{count}곡을 {name}(으)로 이동할까요?",
            filterLabel: "보기",
            filterAll: "모든 곡",
            sortLabel: "정렬",
            sortOrder: "플레이리스트 순서",
            sortNewest: "최신순",
            sortOldest: "오래된순",
            sortTitle: "제목",
            sortArtist: "아티스트",
            sortPerson: "추가한 사람",
            searchTracks: "이 플레이리스트에서 검색",
            playlistHint: "곡을 필터링하고 정렬한 다음 삭제하거나 이동하거나 다른 곳에 추가할 곡을 체크하세요.",
            shortcutAddLabel: "추가 단축키",
            shortcutAddDesc: "현재 곡의 플레이리스트를 열어 체크하거나 해제합니다",
            keyAdd: "플레이리스트에 추가",
            keyMove: "플레이리스트로 이동",
            keyAll: "모두 체크 또는 해제",
            keyTabs: "패널의 페이지로 이동",
            keySearch: "검색",
            keySave: "체크 저장",
            powerLabel: "검색창 단축키",
            powerDesc: "곡, 플레이리스트, 패널의 모든 기능을 찾는 검색창을 창 가운데에 엽니다",
            powerPlaceholder: "곡, 플레이리스트, 작업 검색",
            powerSong: "재생 중",
            powerPages: "이동",
            powerTracks: "내 플레이리스트의 곡",
            powerUndo: "실행 취소: {name}",
            powerAdd: "재생 중인 곡 추가",
            powerOpen: "열기",
            listSortName: "이름순",
            listSortOwn: "내 순서",
            listSortPlayed: "최근 재생순",
            listSortSpotify: "Spotify 순서",
            listSortAdded: "최근 추가순",
            listSortSize: "곡 많은 순",
            listReverse: "역순",
            playedAgo: "재생: {when}",
            addedAgo: "마지막 추가: {when}",
            neverPlayed: "아직 재생 안 함",
            onlyAll: "모든 플레이리스트",
            onlyOwn: "내 것만",
            onlyShared: "공유됨",
            onlyCopies: "중복 있음",
            onlyStale: "반년간 재생 안 함",
            onlyEmpty: "비어 있음",
            logListFacts:
                "플레이리스트를 재생한 때|플레이리스트 탭에서 각각 언제 재생했고 언제 곡이 추가되었는지 볼 수 있습니다. 이를 기준으로, 또는 곡 수나 Spotify 순서로 정렬하고, 순서를 뒤집거나, 공유됨, 비어 있음, 오래 재생하지 않은 것만 볼 수 있습니다.",
            logLarge:
                "아주 큰 라이브러리도 문제없이|플레이리스트 909개와 59,757곡으로 테스트했습니다. 정기 확인은 바뀐 것만 저장하고, 설정을 열어도 Spotify가 멈추지 않습니다.",
            listDragHint: "마우스로 플레이리스트를 끌어 나만의 순서로 정리하세요.",
            ticksKey: "체크",
            keyMoveRow: "행 사이 이동",
            logListOrder:
                "내 순서, 목록 또는 그리드|플레이리스트를 끌어 나만의 순서로 정리하거나 이름순, 최근 재생순으로 정렬하세요. 체크 화면을 목록이나 그리드로 보고 최근 사용 항목은 접을 수 있습니다. 검색에서는 화살표 키로 이동, 스페이스로 체크, Enter로 저장합니다.",
            logTosses:
                "어디서나 휴지통|삭제한 곡은 모든 디자인과 페이지에서 휴지통으로 떨어지고, 실행 취소하면 다시 나옵니다. 추가하거나 이동한 곡은 플레이리스트 커버 안으로 들어갑니다.",
            logSongs:
                "선택한 곡 모두 보기|여러 곡을 선택했을 때 이름 옆의 +3을 클릭하면 목록이 아무리 길어도 모두 볼 수 있습니다.",
            newPlaylist: "새 플레이리스트",
            newPlaylistNamed: "새 플레이리스트: {name}",
            newPlaylistName: "새 플레이리스트 이름",
            newPlaylistAdd: "사용",
            newPlaylistHint: "저장하거나 이동할 때 만들어집니다. 실행 취소하면 곡은 빠지지만 빈 플레이리스트는 남습니다.",
            logNewList: "새 플레이리스트|아직 없는 플레이리스트에 곡을 추가하거나 이동하세요. 플레이리스트를 고르는 곳에서 이름을 입력하면 됩니다.",
            logPower:
                "검색창|Ctrl+Space로 Spotify 가운데에 검색창을 엽니다. 곡이나 플레이리스트를 찾고, 재생 중인 곡을 추가하고, 원하는 정리나 페이지로 이동하세요. 키는 설정에서 바꿀 수 있습니다.",
            logPlaylist:
                "플레이리스트 열기|플레이리스트 탭에서 플레이리스트를 클릭하면 곡을 필터링, 검색, 정렬하고 누가 추가했는지 볼 수 있습니다. 체크한 곡은 삭제, 이동, 복사할 수 있습니다.",
            logMoveMany: "정리하면서 이동|정리에서 체크한 곡을 삭제하는 대신 다른 플레이리스트로 옮길 수 있습니다.",
            logKeys:
                "더 많은 단축키|Shift+T로 현재 곡을 플레이리스트에 추가합니다. 패널에서는 키로 추가, 이동, 실행 취소, 검색을 할 수 있습니다. 전체 목록은 설정에 있습니다.",
            addedTag: "{name}에 추가됨",
            logTicks:
                "플레이리스트 체크박스|곡을 우클릭하면 모든 플레이리스트가 보입니다. 체크해서 추가하고, 풀어서 제거하고, 한 번에 저장하세요. 검색 결과가 바로 나옵니다.",
            moveTo: "플레이리스트로 이동",
            moveTitle: "어느 플레이리스트로 옮길까요?",
            movingTo: "{name}(으)로 이동",
            moveStop: "이동 안 함",
            slideMove: "밀어서 이동",
            moveCount: "이동 ({count})",
            moveAsk: "{name}(으)로 옮길까요?",
            movedDone: '"{name}"을(를) {playlist}(으)로 옮겼습니다.',
            moveHas: "이미 있음",
            moveFailed: "{name}에 추가하지 못했습니다. 삭제된 것은 없습니다.",
            movedTag: "{name}(으)로 이동함",
            sharedMark: "공유 플레이리스트",
            sharedNote: "공유: 모두에게서 삭제됨",
            sharedOffLabel: "공유 플레이리스트는 선택 해제로 시작",
            sharedOffDesc: "삭제하면 모두에게 적용되므로 직접 선택합니다.",
            versionsLabel: "다른 버전 찾기",
            versionsDesc: "같은 노래의 싱글, 앨범 버전, 리마스터를 정리에 표시합니다.",
            importJson: "가져오기",
            importDone: "추가된 기록: {count}",
            importError: "내보낸 기록 파일이 아닙니다.",
            copiesCount: "남는 사본: {count}",
            copiesSummary: "남는 사본: {count} • 플레이리스트: {playlists}",
            copiesHint: "모든 곡은 플레이리스트에 하나씩 남습니다.",
            copiesEmpty: "같은 곡이 두 번 들어 있는 플레이리스트가 없습니다.",
            copiesRemoved: "삭제한 사본: {count}",
            copiesFailed: "정리하지 못함: {list}",
            controlsSection: "조작",
            shortcutLabel: "키보드 단축키",
            shortcutDesc: "현재 곡의 패널을 열고 닫습니다",
            shortcutHint: "새 키를 누르세요. Backspace는 끄기, Esc는 취소입니다.",
            shortcutOff: "꺼짐",
            skipLabel: "삭제 후 건너뛰기",
            skipDesc: "재생 중인 곡을 삭제하면 다음 곡을 재생합니다",
            copyStays: "유지",
            copyGoes: "삭제",
            slideCopies: "사본 삭제",
            copiesPick: "하나만 정리하려면 플레이리스트를 여세요.",
            copiesEmptyOne: "이 플레이리스트에는 중복이 없습니다.",
            copiesMenu: "중복 찾기",
            back: "뒤로",
            guideText: "한 곡을 모든 플레이리스트에서 한 번에 삭제합니다.",
            guideLater: "이 목록은 설정에서 볼 수 있습니다.",
            guideStart: "시작하기",
            keysAll: "모든 단축키",
            keySpace: "스페이스",
            keyRightClick: "우클릭",
            keyTick: "포인터 아래 행을 선택하거나 해제",
            keyLock: "해당 플레이리스트를 잠그거나 잠금 해제",
            keyOpen: "해당 플레이리스트를 Spotify에서 열기",
            keyClose: "패널 닫기",
            keyMenu: "곡에서는 삭제, 플레이리스트에서는 중복 찾기",
            tabPlaylists: "플레이리스트",
            playlistsSummary: "플레이리스트: {count} • 잠김: {locked}",
            playlistsSearch: "플레이리스트 검색",
            onlyLocked: "잠긴 항목만",
            viewGrid: "격자로 보기",
            viewList: "목록으로 보기",
            lockHint: "플레이리스트를 클릭하면 열립니다. 자물쇠로 잠급니다.",
            noLocked: "아직 잠긴 플레이리스트가 없습니다.",
            copiesLockedHint: "이 플레이리스트는 잠겨 있어 아무것도 삭제되지 않습니다.",
            copiesEmptyOpen: "잠긴 플레이리스트에만 중복이 있습니다.",
            updateSection: "버전",
            versionRow: "버전 {version}",
            updateNone: "최신 버전",
            updateOut: "{version} 출시됨",
            updateGet: "현재 {version}입니다. 새 파일을 내려받아 다시 설치하세요.",
            updateRestart: "현재 {version}입니다. Spotify를 다시 시작하면 업데이트됩니다.",
            updateSoon: "{version}이(가) 한 시간 안에 도착합니다",
            updateFailed: "확인하지 못했습니다",
            updateLabel: "업데이트 확인",
            updateDesc: "새 버전이 있는지 하루에 한 번 GitHub에 물어봅니다.",
            aboutSection: "정보",
            aboutDesc: "모든 플레이리스트에서 곡을 한 번에 삭제하고, 마음이 바뀌면 되돌립니다.",
            feedbackSection: "피드백",
            feedbackProblem: "문제",
            feedbackIdea: "아이디어",
            feedbackProblemHint: "무슨 일이 있었고, 무엇을 기대했나요?",
            feedbackIdeaHint: "무엇이 더 나아지면 좋을까요?",
            feedbackAdds: "메시지에 추가되는 정보: {info}",
            feedbackNote: "GitHub 계정으로 보냅니다. 누구나 읽을 수 있습니다.",
            feedbackSend: "GitHub에서 계속",
            feedbackOpened: "브라우저에서 열렸습니다. 거기서 보내세요.",
            projectsSection: "다른 프로젝트",
            projectV0: "Last.fm 통계, 콜라주, 실시간 청취방.",
            projectWaveform: "Spotify 데스크톱용 파형 재생 바.",
            projectObserver: "채널별로 얼마나 시청하는지 확인하세요.",
            copiesRestoring: "되돌리는 중: {done} / {total}",
            restoreSafe: "Spotify가 종료되면 다음 실행 때 이어서 진행합니다.",
            restoreResumed: "중단된 되돌리기를 마무리하는 중입니다.",
            statPlaylists: "플레이리스트",
            statSongs: "서로 다른 곡",
            statSize: "디스크 사용량(약)",
            indexChecked: "마지막 확인: {time}",
            indexEmpty: "비어 있습니다. 다음 스캔에서 다시 채워집니다.",
            indexClear: "비우기",
            indexAsk:
                "색인을 비울까요? 플레이리스트, 잠금, 기록은 유지됩니다. 다음 스캔은 더 오래 걸립니다.",
            indexCleared: "플레이리스트 색인을 비웠습니다.",
            tabStats: "통계",
            statsSince: "{date}부터",
            statsTotal: "곳을 정리했습니다",
            statSongsRemoved: "삭제한 곡",
            statCopies: "중복 사본",
            statLists: "정리한 플레이리스트",
            statsDays: "지난 5주",
            statsTop: "가장 많이 정리한 곳",
            statsEmpty: "아직 정리한 것이 없습니다. 첫 정리가 여기에 표시됩니다.",
            supportTitle: "도움이 됐나요?",
            supportPitch: "혼자 만들고 있고, 누구나 무료로 쓸 수 있어요. 시간을 아껴 드렸다면 커피 한 잔 사주세요.",
            supportLater: "나중에",
            indexClearRow: "색인 비우기",
            removeAsk: "{count}곳에서 삭제할까요?",
            copiesAsk: "중복 사본 {count}개를 삭제할까요?",
            statsInfo: "되돌린 항목은 세지 않습니다. 수치는 이 컴퓨터에만 저장됩니다.",
            lockMarkLabel: "플레이리스트 페이지의 자물쇠",
            lockMarkDesc: "잠근 플레이리스트 페이지에서 이름 위에 자물쇠를 표시합니다. 다른 플레이리스트에는 표시되지 않습니다.",
            lockMarkTooltip: "Who Added This?!: 잠김. 관리하려면 클릭하세요.",
            supportLike: "마음에 드셨다면 프로젝트를 후원해 주세요",
            dayForgotten: "기록에 더 이상 없음: {count}",
            dayEmpty: "이 날은 정리한 항목이 없습니다.",
            clearedText: "개의 중복 사본 삭제됨",
            clearedFrom: "플레이리스트: {count}",
            clearedRest: "나머지 보기 ({count})",
            statsLastWeek: "곳을 지난주에 정리했습니다",
            tabHistory: "기록",
            tabSettings: "설정",
            settingsTitle: "설정",
            appearanceSection: "테마",
            indexSection: "플레이리스트 인덱스",
            rescanNow: "지금 다시 스캔",
            rescanDone: "인덱스가 업데이트되었습니다 ({count}개).",
            languageSection: "언어",
            languageAuto: "Spotify와 동일",
            accentSection: "색상",
            accentNames:
                "Spotify Original|Spotify Original (오목)|빨강|주황|호박색|초록|청록|파랑|남색|보라|분홍|흑연색",
            badgeSection: "카운트",
            playEgg: "이스터 에그 보기",
            includeLikedLabel: "좋아요 표시한 곡 포함",
            includeLikedDesc: "좋아요 표시된 곡이면 배지 숫자에 +1",
            rowCountLabel: "곡 목록의 숫자",
            rowCountDesc: "두 곳 이상에 있는 곡의 저장 위치 수를 추가 버튼 옆에 표시합니다",
            rowCountTooltip: "{count}곳에 저장됨. 정리하려면 클릭하세요.",
            unknownTrack: "알 수 없는 곡",
            unknownArtist: "알 수 없는 아티스트",
            untitledPlaylist: "제목 없는 플레이리스트",
        },
        zh: {
            appName: "Who Added This?!",
            contextRemove: "从所有歌单中移除",
            unreadable: "有 {count} 个歌单无法读取。请重新扫描以检查它们。",
            restoreNote: "撤销后，歌曲会回到原来的位置，添加日期会更新。",
            playbarTooltipCount: "位于 {count} 个歌单中 • 点击打开",
            playbarTooltipOne: "位于 1 个歌单中 • 点击打开",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "条带样式，滑动切除",
            slideRemove: "滑动移除",
            protectedSection: "已锁定的播放列表",
            protectedDesc: "锁定的播放列表默认不勾选，勾选前会先询问。",
            protect: "锁定",
            unprotect: "解锁",
            lockedAsk: "已锁定。也从这里移除吗？",
            yes: "是",
            no: "否",
            openPlaylist: "打开播放列表",
            openTrack: "打开歌曲",
            supportShort: "请我喝杯咖啡",
            skinPiano: "Piano Black",
            skinPianoDesc: "近乎纯黑，对比最强",
            skinTactile: "Tactile",
            skinTactileDesc: "深灰色，立体按钮",
            skinGlass: "Glass",
            skinGlassDesc: "半透明，模糊背景",
            skinNative: "Spotify Native",
            skinNativeDesc: "扁平，使用主题颜色",
            scanning: "扫描中...",
            scanningProgress: "扫描中 ({progress})...",
            scanningAlready: "正在扫描中...",
            invalidTrack: "未选择有效的歌曲。",
            noPlayingTrack: "当前没有正在播放的歌曲。",
            notFound: "在已点赞歌曲和你的歌单中未找到“{name}”。",
            scanError: "扫描时发生错误。",
            foundInMany: "已保存于",
            selectAll: "全选",
            deselectAll: "取消全选",
            likedSongs: "已点赞的歌曲",
            likedBadge: "已点赞",
            cancel: "取消",
            removeCount: "移除 ({count})",
            removing: "正在移除...",
            removedSuccessOne: "已将“{name}”从 1 处移除。",
            removedSuccessMany: "已将“{name}”从 {count} 处移除。",
            removedPartial: "已从 {removed} 处移除，{failed} 处失败。",
            historySummary: "{tracks} 首歌曲 • {playlists} 次歌单移除",
            searchPlaceholder: "搜索歌曲、艺人或歌单...",
            historyEmpty: "暂无移除记录。",
            historyNoMatch: "未找到匹配的记录。",
            undo: "撤销",
            undoTooltip: "将歌曲恢复到之前移除的所有位置",
            restoredBadge: "已恢复",
            restoredSuccess: "已将“{name}”恢复到之前的位置。",
            restoredPartial: "未能恢复到：{list}",
            deleteRecord: "删除记录",
            exportJson: "导出 JSON",
            exportSuccess: "历史记录已导出为 JSON。",
            exportError: "导出失败。",
            clearHistory: "清空",
            confirmClear: "确认清空",
            historyCleared: "已清空移除历史。",
            close: "关闭",
            refresh: "重新扫描歌单",
            refreshing: "重新扫描中...",
            supportProject: "支持此项目",
            tabPurge: "当前歌曲",
            tabCopies: "重复歌曲",
            tabCleanup: "清理",
            kindOthers: "他人添加",
            othersHint: "其他人添加到你歌单中的歌曲。",
            othersEmpty: "没有其他人添加过歌曲。",
            periodOlder: "{years}以前",
            periodIn: "{year} 年添加",
            periodOlderTitle: "添加时间早于",
            periodInTitle: "添加年份",
            periodOwn: "自定义年数",
            yearsLess: "减少一年",
            yearsMore: "增加一年",
            keptTracks: "已保留",
            keptEmpty: "你还没有保留任何歌曲。",
            keptDone: "已保留：{name}",
            keptBack: "重新询问",
            byAnyone: "任何人添加",
            byOthers: "他人添加的歌曲",
            byName: "{name} 添加的歌曲",
            newsTitle: "新功能",
            newsUpdated: "已从 {from} 更新到 {version}",
            newsDesc: "每个版本的变化",
            logCleanup: "一处完成清理|重复歌曲、同一首歌的其他版本、无法播放和被遗忘的歌曲，都在清理标签页中。你还可以比较两个歌单。",
            logCopies: "找到更多重复|Spotify 有时会给同一录音多个 ID。这些现在也算重复。如果第一首无法播放，会保留能播放的那首。",
            logPeople: "查看是谁添加的|如果是其他人添加的，会显示头像、名字和日期。你也可以只清理某个人添加的歌曲。",
            logMove: "移动到歌单|把歌曲从原来的歌单移出，一步放进另一个歌单。",
            logShared: "共享歌单受到保护|在你允许之前，重复和比较不会改动它们。如果歌曲会对所有人移除，会有提示。",
            cleanShared: "清理我的共享歌单",
            cleanJoined: "清理他人的歌单",
            cleanGone: "移除的歌曲会对所有人消失。",
            logPlace: "直接到达位置|点击封面，Spotify 会滚动到歌曲在歌单中的位置。",
            logHistory: "更清楚的历史|显示哪次清理移除了什么，还可以重新导入导出的历史。",
            logNews: "新功能就在这里|更新后会显示自上个版本以来的变化。列表始终在设置中。",
            logFeedback: "反馈表单|在设置中报告问题或提出想法。",
            logButton: "更新按钮|有新版本时会出现在面板中。",
            logSmall: "小面板|面板较小时，按钮和文字显示得更好。",
            logVersion: "设置中的版本号|查看当前版本以及是否有新版本。",
            logCheck: "每日检查|每天向 GitHub 查询一次新版本。你可以关闭它。",
            logBadge: "歌单数量|不再与其他扩展的按钮重叠。",
            logRemove: "从所有地方移除歌曲|一次从所有可编辑的歌单和已点赞的歌曲中移除。",
            logUndo: "随时撤销|可以立即撤销，也可以稍后在历史中撤销。歌曲会回到原来的位置。",
            logOrder: "保持整洁|查找重复，锁定不想改动的歌单，查看统计。",
            logLooks: "你的外观，你的语言|五种外观、十二种颜色和 11 种语言。",
            byMe: "我添加的歌曲",
            scopeTitle: "谁的歌单",
            scopeMine: "我的",
            scopeJoined: "他人的",
            joinedAsk: "这些歌单属于其他人。你移除的歌曲会对所有使用者消失。",
            joinedShow: "仍要显示",
            kindVersions: "不同版本",
            kindUnplayable: "无法播放",
            kindForgotten: "遗忘的歌",
            kindCompare: "比较",
            versionsHint: "这些看起来是同一首歌的不同版本，例如单曲版和重制版。不会预先勾选。",
            versionsBadge: "同一首歌，{count} 个版本",
            versionsEmpty: "没有歌单包含同一首歌的两个版本。",
            unplayableHint: "Spotify 目前无法播放这些歌曲，有些以后可能恢复。",
            unplayableEmpty: "所有歌曲都可以播放。",
            forgottenHint: "很久以前添加的歌曲。选择保留后不会再询问。",
            forgottenEmpty: "没有这么久以前的歌曲了。",
            forgottenKeep: "保留",
            showMore: "显示更多",
            compareHint: "两个歌单都有的歌曲，会从第二个歌单中移除。",
            comparePick: "选择歌单",
            compareEmpty: "这两个歌单没有相同的歌曲。",
            compareSwap: "交换歌单",
            lockedLeftOut: "不包含已锁定的歌单。",
            tracksFound: "歌曲：{count}",
            tracksRemoved: "已移除歌曲：{count}",
            tracksAsk: "移除 {count} 首歌曲？",
            addedByName: "{name} 添加于 {date}",
            addedOn: "添加于 {date}",
            someone: "其他人",
            ticksMenu: "添加到歌单 / 移除",
            ticksShort: "添加",
            ticksHint: "勾选即添加，取消勾选即移除。保存之前不会有任何更改。",
            ticksHere: "已在其中",
            ticksRecent: "最近使用",
            ticksRest: "其他歌单",
            ticksSome: "部分",
            ticksSave: "保存",
            ticksSaving: "正在保存...",
            ticksSaved: "已保存：{changes}",
            ticksFailed: "未成功：{list}",
            ticksUndone: "已撤销更改。",
            ticksWillAdd: "将添加",
            ticksWillRemove: "将移除",
            ticksHow: "勾选即添加，取消勾选即移除",
            emptyAdd: "添加到歌单",
            tracksMoved: "已移动到{name}的歌曲：{count}",
            tracksMoveAsk: "将 {count} 首歌曲移动到{name}？",
            filterLabel: "显示",
            filterAll: "全部歌曲",
            sortLabel: "排序",
            sortOrder: "歌单顺序",
            sortNewest: "最新优先",
            sortOldest: "最早优先",
            sortTitle: "标题",
            sortArtist: "艺人",
            sortPerson: "添加者",
            searchTracks: "在此歌单中搜索",
            playlistHint: "筛选并排序歌曲，然后勾选要移除、移动或添加到别处的歌曲。",
            shortcutAddLabel: "添加快捷键",
            shortcutAddDesc: "打开当前歌曲的歌单列表，以便勾选或取消",
            keyAdd: "添加到歌单",
            keyMove: "移动到歌单",
            keyAll: "全部勾选或取消",
            keyTabs: "前往面板的某一页",
            keySearch: "搜索",
            keySave: "保存勾选",
            powerLabel: "搜索栏快捷键",
            powerDesc: "在窗口中央打开搜索栏，可搜索歌曲、歌单和面板的所有功能",
            powerPlaceholder: "搜索歌曲、歌单和操作",
            powerSong: "正在播放",
            powerPages: "前往",
            powerTracks: "你歌单中的歌曲",
            powerUndo: "撤销：{name}",
            powerAdd: "添加正在播放的歌曲",
            powerOpen: "打开",
            listSortName: "按名称",
            listSortOwn: "自定义顺序",
            listSortPlayed: "最近播放",
            listSortSpotify: "Spotify 中的顺序",
            listSortAdded: "最近添加",
            listSortSize: "歌曲最多",
            listReverse: "反向",
            playedAgo: "播放：{when}",
            addedAgo: "最近添加：{when}",
            neverPlayed: "尚未播放",
            onlyAll: "所有歌单",
            onlyOwn: "仅自己的",
            onlyShared: "共享的",
            onlyCopies: "有重复的",
            onlyStale: "半年未播放",
            onlyEmpty: "空的",
            logListFacts:
                "上次播放歌单的时间|歌单页会显示每个歌单上次播放和上次添加歌曲的时间。可以据此、按大小或按 Spotify 中的顺序排序，也可以反向排列，或只看共享的、空的或很久没播放的。",
            logLarge:
                "适合超大的音乐库|已用 909 个歌单和 59,757 首歌曲测试。定期检查只保存有变化的内容，打开设置也不再让 Spotify 卡住。",
            listDragHint: "用鼠标拖动歌单，排成你自己的顺序。",
            ticksKey: "勾选",
            keyMoveRow: "在各行之间移动",
            logListOrder:
                "自定义顺序，列表或网格|拖动歌单排成自己的顺序，或按名称、最近播放排序。勾选界面可用列表或网格显示，最近使用的部分可以折叠。在搜索框中用方向键移动，空格勾选，Enter 保存。",
            logTosses: "处处都有垃圾桶|在每种外观和每个页面，移除的歌曲都会落入垃圾桶，撤销时再出来。添加或移动的歌曲会落入歌单的封面。",
            logSongs:
                "查看选中的所有歌曲|选中多首歌曲时，点击名称旁的 +3 即可查看全部，无论列表多长。",
            newPlaylist: "新建歌单",
            newPlaylistNamed: "新建歌单：{name}",
            newPlaylistName: "新歌单的名称",
            newPlaylistAdd: "使用",
            newPlaylistHint: "保存或移动时才会创建。撤销会移出歌曲，但空歌单会保留。",
            logNewList: "新建歌单|可以把歌曲添加或移动到尚不存在的歌单。在选择歌单的地方输入名称即可。",
            logPower: "搜索栏|Ctrl+空格 可在 Spotify 中央打开搜索栏。查找歌曲或歌单，把正在播放的歌曲添加进去，或前往任意清理和页面。按键可在设置中更改。",
            logPlaylist: "打开歌单|在歌单标签页点击一个歌单，即可筛选、搜索、排序其中的歌曲，或查看是谁添加的。勾选的歌曲可以移除、移动或复制。",
            logMoveMany: "清理时移动|在清理中勾选的歌曲可以移动到其他歌单，而不是移除。",
            logKeys: "更多快捷键|Shift+T 可将当前歌曲添加到歌单。在面板中可用按键添加、移动、撤销和搜索。完整列表在设置中。",
            addedTag: "已添加到 {name}",
            logTicks: "歌单复选框|右键点击歌曲即可查看所有歌单。勾选添加，取消勾选移除，然后一次保存。搜索立即出结果。",
            moveTo: "移动到歌单",
            moveTitle: "移动到哪个歌单？",
            movingTo: "移动到 {name}",
            moveStop: "不移动",
            slideMove: "滑动以移动",
            moveCount: "移动 ({count})",
            moveAsk: "移动到 {name}？",
            movedDone: "“{name}”已移动到 {playlist}。",
            moveHas: "已在其中",
            moveFailed: "无法添加到 {name}。没有移除任何内容。",
            movedTag: "已移动到 {name}",
            sharedMark: "共享歌单",
            sharedNote: "共享：对所有人移除",
            sharedOffLabel: "共享歌单默认不勾选",
            sharedOffDesc: "移除会影响所有人，因此由你自己勾选。",
            versionsLabel: "查找其他版本",
            versionsDesc: "在“清理”中显示同一首歌的单曲版、专辑版和重制版。",
            importJson: "导入",
            importDone: "已添加记录：{count}",
            importError: "此文件不是导出的历史记录。",
            copiesCount: "多余副本：{count}",
            copiesSummary: "多余副本：{count} • 歌单：{playlists}",
            copiesHint: "每首歌都会在歌单中保留一份。",
            copiesEmpty: "没有歌单包含重复的歌曲。",
            copiesRemoved: "已移除多余副本：{count}",
            copiesFailed: "无法清理：{list}",
            controlsSection: "操作",
            shortcutLabel: "键盘快捷键",
            shortcutDesc: "打开或关闭当前歌曲的面板",
            shortcutHint: "请按新按键。Backspace 关闭，Esc 取消。",
            shortcutOff: "关闭",
            skipLabel: "移除后跳过",
            skipDesc: "移除正在播放的歌曲后播放下一首",
            copyStays: "保留",
            copyGoes: "移除",
            slideCopies: "移除副本",
            copiesPick: "打开某个歌单即可只清理它。",
            copiesEmptyOne: "此歌单没有重复歌曲。",
            copiesMenu: "查找重复歌曲",
            back: "返回",
            guideText: "一次从所有歌单中移除一首歌曲。",
            guideLater: "可在设置中查看此列表。",
            guideStart: "开始使用",
            keysAll: "所有快捷键",
            keySpace: "空格",
            keyRightClick: "右键",
            keyTick: "勾选或取消指针下的行",
            keyLock: "锁定或解锁该歌单",
            keyOpen: "在 Spotify 中打开该歌单",
            keyClose: "关闭面板",
            keyMenu: "歌曲上：移除；歌单上：查找重复",
            tabPlaylists: "歌单",
            playlistsSummary: "歌单：{count} • 已锁定：{locked}",
            playlistsSearch: "搜索歌单",
            onlyLocked: "仅看已锁定",
            viewGrid: "网格显示",
            viewList: "列表显示",
            lockHint: "点击歌单即可打开。点击挂锁可锁定。",
            noLocked: "还没有锁定的歌单。",
            copiesLockedHint: "此歌单已锁定，不会移除任何内容。",
            copiesEmptyOpen: "只有已锁定的歌单有重复歌曲。",
            updateSection: "版本",
            versionRow: "版本 {version}",
            updateNone: "已是最新",
            updateOut: "{version} 已发布",
            updateGet: "当前为 {version}。请下载新文件并重新安装。",
            updateRestart: "当前为 {version}。重启 Spotify 即可更新。",
            updateSoon: "{version} 将在一小时内到达",
            updateFailed: "无法检查",
            updateLabel: "检查更新",
            updateDesc: "每天向 GitHub 查询一次是否有新版本。",
            aboutSection: "关于",
            aboutDesc: "一次从所有歌单中移除一首歌，改变主意时还能恢复。",
            feedbackSection: "反馈",
            feedbackProblem: "问题",
            feedbackIdea: "建议",
            feedbackProblemHint: "发生了什么？你原本期望怎样？",
            feedbackIdeaHint: "怎样会更好？",
            feedbackAdds: "会附加到消息中：{info}",
            feedbackNote: "使用你的 GitHub 账号在 GitHub 上发送，所有人都能看到。",
            feedbackSend: "前往 GitHub 继续",
            feedbackOpened: "已在浏览器中打开，请在那里发送。",
            projectsSection: "其他项目",
            projectV0: "Last.fm 统计、拼贴图和实时听歌房。",
            projectWaveform: "适用于 Spotify 桌面版的波形进度条。",
            projectObserver: "按频道查看你的观看时长。",
            copiesRestoring: "正在恢复：{done} / {total}",
            restoreSafe: "如果 Spotify 关闭，下次启动时会继续。",
            restoreResumed: "正在完成上次中断的恢复。",
            statPlaylists: "歌单",
            statSongs: "不同歌曲",
            statSize: "磁盘占用（约）",
            indexChecked: "上次检查：{time}",
            indexEmpty: "为空。下次扫描会重新建立。",
            indexClear: "清除",
            indexAsk: "要清除索引吗？歌单、锁定和历史记录都会保留。下次扫描会更久。",
            indexCleared: "歌单索引已清除。",
            tabStats: "统计",
            statsSince: "自 {date} 起",
            statsTotal: "处已清理",
            statSongsRemoved: "移除的歌曲",
            statCopies: "多余副本",
            statLists: "清理过的歌单",
            statsDays: "最近 5 周",
            statsTop: "清理最多",
            statsEmpty: "还没有清理过。第一次清理会显示在这里。",
            supportTitle: "帮到你了吗？",
            supportPitch: "这是我一个人做的，对所有人免费。如果它帮你省了些时间，可以请我喝杯咖啡。",
            supportLater: "以后再说",
            indexClearRow: "清除索引",
            removeAsk: "从 {count} 处移除？",
            copiesAsk: "移除 {count} 个多余副本？",
            statsInfo: "已撤销的移除不计入。数据只保存在这台电脑上。",
            lockMarkLabel: "歌单页面上的锁",
            lockMarkDesc: "在你锁定的歌单页面上，于名称上方显示锁。其他歌单不会显示。",
            lockMarkTooltip: "Who Added This?!: 已锁定。点击管理。",
            supportLike: "喜欢吗？支持此项目",
            dayForgotten: "历史记录中已没有：{count}",
            dayEmpty: "这一天没有清理任何内容。",
            clearedText: "个多余副本已清理",
            clearedFrom: "歌单：{count}",
            clearedRest: "显示其余 ({count})",
            statsLastWeek: "处已在上周清理",
            tabHistory: "历史记录",
            tabSettings: "设置",
            settingsTitle: "设置",
            appearanceSection: "外观主题",
            indexSection: "歌单索引",
            rescanNow: "立即扫描",
            rescanDone: "歌单索引已更新（{count} 个）。",
            languageSection: "语言",
            languageAuto: "与 Spotify 相同",
            accentSection: "颜色",
            accentNames:
                "Spotify Original|Spotify Original (凹陷)|红色|橙色|琥珀色|绿色|青色|蓝色|靛蓝色|紫色|粉色|石墨色",
            badgeSection: "计数",
            playEgg: "打开彩蛋",
            includeLikedLabel: "将已点赞歌曲计入总数",
            includeLikedDesc: "若歌曲已点赞，计数徽章 +1",
            rowCountLabel: "歌曲列表中的数字",
            rowCountDesc: "歌曲存在于两处或更多位置时，在添加按钮旁显示数量",
            rowCountTooltip: "已保存在 {count} 处。点击即可清理。",
            unknownTrack: "未知歌曲",
            unknownArtist: "未知艺人",
            untitledPlaylist: "未命名歌单",
        },
        it: {
            appName: "Who Added This?!",
            contextRemove: "Rimuovi da tutte le playlist",
            unreadable:
                "Impossibile leggere {count} playlist. Ripeti la scansione per controllarle.",
            restoreNote: "Annullando, il brano torna al suo posto. La data di aggiunta sarà nuova.",
            playbarTooltipCount: "In {count} playlist • Fai clic per aprire",
            playbarTooltipOne: "In 1 playlist • Fai clic per aprire",
            profileMenu: "Who Added This?!",
            skinSlice: "Slice",
            skinSliceDesc: "Strisce, scorri per tagliare",
            slideRemove: "Scorri per rimuovere",
            protectedSection: "Playlist bloccate",
            protectedDesc:
                "Una playlist bloccata parte deselezionata e chiede conferma prima di essere selezionata.",
            protect: "Blocca",
            unprotect: "Sblocca",
            lockedAsk: "Bloccata. Rimuovere anche da qui?",
            yes: "Sì",
            no: "No",
            openPlaylist: "Apri playlist",
            openTrack: "Apri brano",
            supportShort: "Offrimi un caffè",
            skinPiano: "Piano Black",
            skinPianoDesc: "Quasi nero, massimo contrasto",
            skinTactile: "Tactile",
            skinTactileDesc: "Grigio scuro, pulsanti in rilievo",
            skinGlass: "Glass",
            skinGlassDesc: "Traslucido, sfoca lo sfondo",
            skinNative: "Spotify Native",
            skinNativeDesc: "Piatto, usa i colori del tuo tema",
            scanning: "Scansione...",
            scanningProgress: "Scansione ({progress})...",
            scanningAlready: "Scansione già in corso...",
            invalidTrack: "Nessun brano valido selezionato.",
            noPlayingTrack: "Nessun brano in riproduzione.",
            notFound: '"{name}" non trovato nei Brani che ti piacciono o nelle tue playlist.',
            scanError: "Si è verificato un errore durante la scansione.",
            foundInMany: "Salvato in",
            selectAll: "Seleziona tutto",
            deselectAll: "Deseleziona tutto",
            likedSongs: "Brani che ti piacciono",
            likedBadge: "Mi piace",
            cancel: "Annulla",
            removeCount: "Rimuovi ({count})",
            removing: "Rimozione...",
            removedSuccessOne: '"{name}" rimosso da 1 posizione.',
            removedSuccessMany: '"{name}" rimosso da {count} posizioni.',
            removedPartial: "Rimosso da {removed}, errore in {failed}.",
            historySummary: "{tracks} brani • {playlists} playlist",
            searchPlaceholder: "Cerca brano, artista o playlist...",
            historyEmpty: "Nessun brano rimosso finora.",
            historyNoMatch: "Nessun risultato trovato.",
            undo: "Annulla",
            undoTooltip: "Ripristina il brano in tutte le posizioni precedenti",
            restoredBadge: "Ripristinato",
            restoredSuccess: '"{name}" ripristinato nelle posizioni precedenti.',
            restoredPartial: "Impossibile ripristinare in: {list}",
            deleteRecord: "Elimina voce",
            exportJson: "Esporta JSON",
            exportSuccess: "Cronologia esportata in JSON.",
            exportError: "Esportazione fallita.",
            clearHistory: "Cancella",
            confirmClear: "Conferma",
            historyCleared: "Cronologia cancellata.",
            close: "Chiudi",
            refresh: "Riscansiona playlist",
            refreshing: "Riscansione...",
            supportProject: "Supporta il progetto",
            tabPurge: "Brano attuale",
            tabCopies: "Duplicati",
            tabCleanup: "Pulizia",
            kindOthers: "Di altri",
            othersHint: "Brani che qualcun altro ha aggiunto alle tue playlist.",
            othersEmpty: "Nessun altro ha aggiunto brani.",
            periodOlder: "Oltre {years} fa",
            periodIn: "Aggiunti nel {year}",
            periodOlderTitle: "Aggiunti da più di",
            periodInTitle: "Aggiunti nell'anno",
            periodOwn: "Altro numero di anni",
            yearsLess: "Un anno in meno",
            yearsMore: "Un anno in più",
            keptTracks: "Tenuti",
            keptEmpty: "Non hai ancora tenuto nessun brano.",
            keptDone: "Tenuto: {name}",
            keptBack: "Chiedi di nuovo",
            byAnyone: "Aggiunti da chiunque",
            byOthers: "Aggiunti da altri",
            byName: "Aggiunti da {name}",
            newsTitle: "Novità",
            newsUpdated: "Aggiornato da {from} a {version}",
            newsDesc: "Cosa è cambiato in ogni versione",
            logCleanup:
                "Pulizia in un unico posto|Duplicati, altre versioni di un brano, brani non riproducibili e dimenticati, tutto nella scheda Pulizia. Lì puoi anche confrontare due playlist.",
            logCopies:
                "Trova più duplicati|A volte Spotify dà più ID alla stessa registrazione. Ora queste copie contano come duplicati. Se la prima non si può riprodurre, ne resta una che funziona.",
            logPeople:
                "Scopri chi ha aggiunto un brano|Se è stato qualcun altro, vedi foto, nome e data. Puoi anche ripulire ciò che ha aggiunto una persona.",
            logMove:
                "Sposta in una playlist|Togli un brano dalle sue playlist e mettilo in un'altra in un solo passaggio.",
            logShared:
                "Playlist condivise al sicuro|Duplicati e Confronta non le toccano finché non lo permetti. Una nota ti avvisa quando una rimozione vale per tutti.",
            cleanShared: "Pulisci le mie playlist condivise",
            cleanJoined: "Pulisci le playlist di altri",
            cleanGone: "Ciò che rimuovi sparisce per tutti.",
            logPlace:
                "Dritto al punto giusto|Clicca su una copertina e Spotify scorre fino al brano nella playlist.",
            logHistory:
                "Cronologia più chiara|Dice quale pulizia ha rimosso cosa, e puoi importare di nuovo una cronologia esportata.",
            logNews:
                "Le novità, proprio qui|Dopo un aggiornamento vedi cosa è cambiato dalla tua ultima versione. L'elenco è sempre nelle impostazioni.",
            logFeedback:
                "Modulo per i commenti|Segnala un problema o proponi un'idea dalle impostazioni.",
            logButton:
                "Pulsante di aggiornamento|Appare nel pannello quando esce una nuova versione.",
            logSmall:
                "Pannelli piccoli|Pulsanti e testi si adattano meglio quando il pannello è piccolo.",
            logVersion:
                "Versione nelle impostazioni|Vedi quale versione hai e se ce n'è una più recente.",
            logCheck:
                "Controllo quotidiano|Una volta al giorno chiede a GitHub se ci sono nuove versioni. Puoi disattivarlo.",
            logBadge: "Numero di playlist|Non si sovrappone più ai pulsanti di altre estensioni.",
            logRemove:
                "Rimuovi un brano ovunque|Da tutte le playlist che puoi modificare e dai Brani che ti piacciono, in una volta sola.",
            logUndo:
                "Annulla quando vuoi|Subito o più tardi dalla cronologia. I brani tornano al loro posto.",
            logOrder:
                "Tieni in ordine|Trova i duplicati, blocca le playlist da non toccare e guarda le tue statistiche.",
            logLooks: "Il tuo stile, la tua lingua|Cinque stili, dodici colori e 11 lingue.",
            byMe: "Aggiunti da me",
            scopeTitle: "Playlist di chi",
            scopeMine: "Mie",
            scopeJoined: "Di altri",
            joinedAsk: "Queste playlist sono di qualcun altro. Ciò che rimuovi sparisce per tutti quelli che le usano.",
            joinedShow: "Mostrale",
            kindVersions: "Versioni",
            kindUnplayable: "Non riproducibili",
            kindForgotten: "Dimenticati",
            kindCompare: "Confronta",
            versionsHint:
                "Sembrano la stessa canzone in versioni diverse, come un singolo e una rimasterizzazione. Nulla è già selezionato.",
            versionsBadge: "Stessa canzone, {count} versioni",
            versionsEmpty: "Nessuna playlist ha due versioni di una canzone.",
            unplayableHint: "Spotify non può riprodurli ora. Alcuni potrebbero tornare.",
            unplayableEmpty: "Tutti i brani si possono riprodurre.",
            forgottenHint: "Aggiunti molto tempo fa. Se tieni un brano, non viene più chiesto.",
            forgottenEmpty: "Non è rimasto nulla di così vecchio.",
            forgottenKeep: "Tieni",
            showMore: "Mostra altri",
            compareHint: "Brani presenti in entrambe le playlist. Vengono rimossi dalla seconda.",
            comparePick: "Scegli una playlist",
            compareEmpty: "Queste playlist non hanno brani in comune.",
            compareSwap: "Scambia le playlist",
            lockedLeftOut: "Le playlist bloccate sono escluse.",
            tracksFound: "Brani: {count}",
            tracksRemoved: "Brani rimossi: {count}",
            tracksAsk: "Rimuovere {count} brani?",
            addedByName: "Aggiunto da {name}, {date}",
            addedOn: "Aggiunto: {date}",
            someone: "Un'altra persona",
            ticksMenu: "Aggiungi a playlist / rimuovi",
            ticksShort: "Aggiungi",
            ticksHint:
                "Spunta una playlist per aggiungere, togli la spunta per rimuovere. Nulla cambia finché non salvi.",
            ticksHere: "Già in",
            ticksRecent: "Usate di recente",
            ticksRest: "Altre playlist",
            ticksSome: "alcuni",
            ticksSave: "Salva",
            ticksSaving: "Salvataggio...",
            ticksSaved: "Salvato: {changes}",
            ticksFailed: "Non riuscito: {list}",
            ticksUndone: "Modifiche annullate.",
            ticksWillAdd: "Verrà aggiunto",
            ticksWillRemove: "Verrà rimosso",
            ticksHow: "Spunta per aggiungere, togli la spunta per rimuovere",
            emptyAdd: "Aggiungi a una playlist",
            tracksMoved: "Brani spostati in {name}: {count}",
            tracksMoveAsk: "Spostare {count} brani in {name}?",
            filterLabel: "Mostra",
            filterAll: "Tutti i brani",
            sortLabel: "Ordina per",
            sortOrder: "Ordine della playlist",
            sortNewest: "Prima i più recenti",
            sortOldest: "Prima i più vecchi",
            sortTitle: "Titolo",
            sortArtist: "Artista",
            sortPerson: "Chi l'ha aggiunto",
            searchTracks: "Cerca in questa playlist",
            playlistHint:
                "Filtra e ordina i brani, poi spunta quelli da rimuovere, spostare o aggiungere altrove.",
            shortcutAddLabel: "Scorciatoia per aggiungere",
            shortcutAddDesc: "Apre le playlist del brano attuale, da spuntare o togliere",
            keyAdd: "Aggiungi alle playlist",
            keyMove: "Sposta in una playlist",
            keyAll: "Spunta o togli tutto",
            keyTabs: "Vai a una pagina del pannello",
            keySearch: "Cerca",
            keySave: "Salva le spunte",
            powerLabel: "Scorciatoia della barra di ricerca",
            powerDesc:
                "Apre una barra di ricerca al centro della finestra, per brani, playlist e tutto ciò che fa il pannello",
            powerPlaceholder: "Cerca brani, playlist e azioni",
            powerSong: "In riproduzione",
            powerPages: "Vai a",
            powerTracks: "Brani nelle tue playlist",
            powerUndo: "Annulla: {name}",
            powerAdd: "Aggiungi il brano in riproduzione",
            powerOpen: "Apri",
            listSortName: "Nome",
            listSortOwn: "Il tuo ordine",
            listSortPlayed: "Ascoltate di recente",
            listSortSpotify: "Ordine in Spotify",
            listSortAdded: "Ultima aggiunta",
            listSortSize: "Più brani",
            listReverse: "Inverti",
            playedAgo: "Ascoltata: {when}",
            addedAgo: "Ultima aggiunta: {when}",
            neverPlayed: "Non ancora ascoltata",
            onlyAll: "Tutte le playlist",
            onlyOwn: "Solo le tue",
            onlyShared: "Condivise",
            onlyCopies: "Con duplicati",
            onlyStale: "Non ascoltate da sei mesi",
            onlyEmpty: "Vuote",
            logListFacts:
                "Quando hai ascoltato una playlist|La scheda Playlist mostra quando ognuna è stata ascoltata e quando è stato aggiunto qualcosa. Ordina per questo, per dimensione o come in Spotify, inverti l'ordine, o mostra solo quelle condivise, vuote o non ascoltate da tempo.",
            logLarge:
                "Per librerie molto grandi|Testato con 909 playlist e 59.757 brani. Il controllo regolare salva solo ciò che è cambiato, e aprire le impostazioni non blocca più Spotify.",
            listDragHint: "Trascina una playlist con il mouse per creare il tuo ordine.",
            ticksKey: "Spunta",
            keyMoveRow: "Passa da una riga all'altra",
            logListOrder:
                "Il tuo ordine, elenco o griglia|Trascina le playlist nel tuo ordine, oppure ordinale per nome o per ultimo ascolto. Mostra le caselle come elenco o griglia e chiudi quelle usate di recente. Nella ricerca usa le frecce, Spazio per spuntare e Invio per salvare.",
            logTosses:
                "Il cestino ovunque|Ciò che rimuovi cade nel cestino in ogni stile e in ogni pagina, e ne esce quando annulli. Ciò che aggiungi o sposti cade nella copertina della sua playlist.",
            logSongs:
                "Vedi tutti i brani scelti|Con più brani selezionati, fai clic su +3 accanto al nome per vederli tutti, per quanto lungo sia l'elenco.",
            newPlaylist: "Nuova playlist",
            newPlaylistNamed: "Nuova playlist: {name}",
            newPlaylistName: "Nome della nuova playlist",
            newPlaylistAdd: "Usa",
            newPlaylistHint:
                "Viene creata quando salvi o sposti. Annullando, i brani escono ma la playlist vuota resta.",
            logNewList:
                "Nuove playlist|Aggiungi o sposta brani in una playlist che non esiste ancora. Scrivi un nome dove scegli una playlist.",
            logPower:
                "Barra di ricerca|Ctrl+Spazio apre una barra di ricerca al centro di Spotify. Trova un brano o una playlist, aggiungici il brano in riproduzione o vai a qualsiasi pulizia o pagina. Puoi cambiare i tasti nelle impostazioni.",
            logPlaylist:
                "Apri una playlist|Fai clic su una playlist nella scheda Playlist per filtrare, cercare e ordinare i brani o vedere chi li ha aggiunti. Poi rimuovi, sposta o copia quelli spuntati.",
            logMoveMany:
                "Sposta mentre pulisci|I brani che spunti in Pulizia possono andare in un'altra playlist invece di essere rimossi.",
            logKeys:
                "Più scorciatoie|Shift+T aggiunge il brano attuale alle playlist. Nel pannello ci sono tasti per aggiungere, spostare, annullare e cercare. L'elenco è nelle impostazioni.",
            addedTag: "Aggiunto a {name}",
            logTicks:
                "Caselle per le playlist|Fai clic destro su un brano per vedere tutte le tue playlist. Spunta per aggiungere, togli la spunta per rimuovere e salva tutto insieme. La ricerca risponde subito.",
            moveTo: "Sposta in una playlist",
            moveTitle: "In quale playlist?",
            movingTo: "Va in {name}",
            moveStop: "Non spostare",
            slideMove: "Scorri per spostare",
            moveCount: "Sposta ({count})",
            moveAsk: "Spostare in {name}?",
            movedDone: '"{name}" spostato in {playlist}.',
            moveHas: "Già presente",
            moveFailed: "Impossibile aggiungerlo a {name}. Nulla è stato rimosso.",
            movedTag: "Spostato in {name}",
            sharedMark: "Playlist condivisa",
            sharedNote: "Condivisa: rimosso per tutti",
            sharedOffLabel: "Non selezionare subito le playlist condivise",
            sharedOffDesc: "Le selezioni tu, perché la rimozione vale per tutti.",
            versionsLabel: "Trova altre versioni",
            versionsDesc:
                "Mostra in Pulizia singoli, versioni album e rimasterizzazioni della stessa canzone.",
            importJson: "Importa",
            importDone: "Voci aggiunte: {count}",
            importError: "Questo file non è una cronologia esportata.",
            copiesCount: "Copie in più: {count}",
            copiesSummary: "Copie in più: {count} • Playlist: {playlists}",
            copiesHint: "Ogni brano resta una volta nella playlist.",
            copiesEmpty: "Nessuna playlist contiene due volte lo stesso brano.",
            copiesRemoved: "Copie in più rimosse: {count}",
            copiesFailed: "Impossibile ripulire: {list}",
            controlsSection: "Controlli",
            shortcutLabel: "Scorciatoia da tastiera",
            shortcutDesc: "Apre e chiude il pannello del brano attuale",
            shortcutHint: "Premi il nuovo tasto. Backspace disattiva, Esc annulla.",
            shortcutOff: "Disattivata",
            skipLabel: "Salta dopo la rimozione",
            skipDesc: "Passa al brano successivo quando rimuovi quello in riproduzione",
            copyStays: "Resta",
            copyGoes: "Via",
            slideCopies: "Rimuovi le copie",
            copiesPick: "Apri una playlist per ripulire solo quella.",
            copiesEmptyOne: "Questa playlist non ha duplicati.",
            copiesMenu: "Trova duplicati",
            back: "Indietro",
            guideText: "Rimuove un brano da tutte le tue playlist in una volta.",
            guideLater: "Trovi questo elenco nelle impostazioni.",
            guideStart: "Inizia",
            keysAll: "Tutte le scorciatoie",
            keySpace: "Spazio",
            keyRightClick: "Clic destro",
            keyTick: "Seleziona o deseleziona la riga sotto il puntatore",
            keyLock: "Blocca o sblocca quella playlist",
            keyOpen: "Apre quella playlist in Spotify",
            keyClose: "Chiude il pannello",
            keyMenu: "Sui brani: rimuoverli. Su una playlist: trovare i duplicati.",
            tabPlaylists: "Playlist",
            playlistsSummary: "Playlist: {count} • Bloccate: {locked}",
            playlistsSearch: "Cerca playlist",
            onlyLocked: "Solo bloccate",
            viewGrid: "Mostra a griglia",
            viewList: "Mostra a elenco",
            lockHint: "Fai clic su una playlist per aprirla. Il lucchetto la blocca.",
            noLocked: "Nessuna playlist bloccata.",
            copiesLockedHint: "Questa playlist è bloccata, qui non si rimuove nulla.",
            copiesEmptyOpen: "Solo le playlist bloccate hanno duplicati.",
            updateSection: "Versione",
            versionRow: "Versione {version}",
            updateNone: "Aggiornata",
            updateOut: "È uscita la {version}",
            updateGet: "Hai la {version}. Scarica il nuovo file e installalo di nuovo.",
            updateRestart: "Hai la {version}. Riavvia Spotify per avere la nuova.",
            updateSoon: "{version} arriva entro un'ora",
            updateFailed: "Controllo non riuscito",
            updateLabel: "Controlla gli aggiornamenti",
            updateDesc: "Chiede a GitHub una volta al giorno se c'è una nuova versione.",
            aboutSection: "Informazioni",
            aboutDesc:
                "Rimuove un brano da tutte le playlist in una volta e lo rimette se cambi idea.",
            feedbackSection: "Feedback",
            feedbackProblem: "Problema",
            feedbackIdea: "Idea",
            feedbackProblemHint: "Cos'è successo e cosa ti aspettavi?",
            feedbackIdeaHint: "Cosa lo renderebbe migliore?",
            feedbackAdds: "Aggiunto al messaggio: {info}",
            feedbackNote: "Lo invii su GitHub con il tuo account. Tutti possono leggerlo.",
            feedbackSend: "Continua su GitHub",
            feedbackOpened: "Aperto nel browser. Invialo da lì.",
            projectsSection: "Altri progetti",
            projectV0: "Statistiche Last.fm, collage e stanze d'ascolto dal vivo.",
            projectWaveform: "Una barra di avanzamento a forma d'onda per Spotify Desktop.",
            projectObserver: "Scopri quanto guardi, canale per canale.",
            copiesRestoring: "Ripristino: {done} di {total}",
            restoreSafe: "Se Spotify si chiude, riprende al prossimo avvio.",
            restoreResumed: "Completamento del ripristino interrotto.",
            statPlaylists: "Playlist",
            statSongs: "Brani diversi",
            statSize: "Su disco, circa",
            indexChecked: "Controllato: {time}",
            indexEmpty: "Vuoto. La prossima scansione lo riempie.",
            indexClear: "Svuota",
            indexAsk:
                "Svuotare l'indice? Playlist, blocchi e cronologia restano. La prossima scansione richiede più tempo.",
            indexCleared: "Indice delle playlist svuotato.",
            tabStats: "Statistiche",
            statsSince: "Dal {date}",
            statsTotal: "posti ripuliti in totale",
            statSongsRemoved: "Brani rimossi",
            statCopies: "Copie in più",
            statLists: "Playlist ripulite",
            statsDays: "Ultime 5 settimane",
            statsTop: "Le più ripulite",
            statsEmpty: "Ancora niente da mostrare. La tua prima pulizia apparirà qui.",
            supportTitle: "Ti è stato utile?",
            supportPitch:
                "È un progetto che porto avanti per conto mio, gratis per tutti. Se ti ha fatto risparmiare tempo, puoi offrirmi un caffè.",
            supportLater: "Non ora",
            indexClearRow: "Svuota l'indice",
            removeAsk: "Rimuovere da {count} posti?",
            copiesAsk: "Rimuovere {count} copie in più?",
            statsInfo: "Ciò che annulli non viene contato. I numeri restano su questo computer.",
            lockMarkLabel: "Lucchetto sulle playlist",
            lockMarkDesc:
                "Mostra un lucchetto sopra il nome nelle pagine delle playlist che hai bloccato. Nelle altre non compare nulla.",
            lockMarkTooltip: "Who Added This?!: bloccata. Fai clic per gestirla.",
            supportLike: "Ti piace? Sostieni il progetto",
            dayForgotten: "Non più nella cronologia: {count}",
            dayEmpty: "In questo giorno non è stato rimosso nulla.",
            clearedText: "copie in più rimosse",
            clearedFrom: "Playlist: {count}",
            clearedRest: "Mostra il resto ({count})",
            statsLastWeek: "posti ripuliti la settimana scorsa",
            tabHistory: "Cronologia",
            tabSettings: "Impostazioni",
            settingsTitle: "Impostazioni",
            appearanceSection: "Aspetto",
            indexSection: "Indice playlist",
            rescanNow: "Scansiona ora",
            rescanDone: "Indice aggiornato ({count} playlist).",
            languageSection: "Lingua",
            languageAuto: "Come Spotify",
            accentSection: "Colore",
            accentNames:
                "Spotify Original|Spotify Original (Incavato)|Rosso|Arancione|Ambra|Verde|Verde petrolio|Blu|Indaco|Viola|Rosa|Grafite",
            badgeSection: "Contatori",
            playEgg: "Apri l’easter egg",
            includeLikedLabel: "Includi Brani che ti piacciono",
            includeLikedDesc: "Aggiungi +1 al contatore se il brano è tra i preferiti",
            rowCountLabel: "Numeri negli elenchi",
            rowCountDesc:
                "Mostra accanto al pulsante di aggiunta in quanti posti si trova un brano, da due in su",
            rowCountTooltip: "Salvato in {count} posti. Fai clic per fare pulizia.",
            unknownTrack: "Brano sconosciuto",
            unknownArtist: "Artista sconosciuto",
            untitledPlaylist: "Playlist senza titolo",
        },
    };

    let activeLocaleTag = "en";
    let activeLang = "en";

    const LANGUAGE_NAMES = {
        en: "English",
        tr: "Türkçe",
        es: "Español",
        pt: "Português",
        de: "Deutsch",
        fr: "Français",
        ru: "Русский",
        ja: "日本語",
        ko: "한국어",
        zh: "中文",
        it: "Italiano",
    };

    // The language from the settings, or else Spotify's.
    function detectLocale() {
        const raw =
            userPrefs.language ||
            (Spicetify.Locale && typeof Spicetify.Locale.getLocale === "function"
                ? Spicetify.Locale.getLocale()
                : null) ||
            Spicetify.Platform?.Session?.locale ||
            document.documentElement?.lang ||
            navigator.language ||
            "en";

        activeLocaleTag = String(raw || "en").replace("_", "-");
        const normalized = activeLocaleTag.toLowerCase();
        const base = normalized.split("-")[0];

        if (TRANSLATIONS[normalized]) {
            activeLang = normalized;
        } else if (TRANSLATIONS[base]) {
            activeLang = base;
        } else {
            activeLang = "en";
        }
    }

    function t(key, vars = null) {
        const dict = TRANSLATIONS[activeLang] || TRANSLATIONS.en;
        let str = dict[key] ?? TRANSLATIONS.en[key] ?? key;
        if (vars) {
            for (const [k, v] of Object.entries(vars)) {
                str = str.replaceAll(`{${k}}`, String(v));
            }
        }
        return str;
    }

    // -------------------------------------------------------------------------
    // Skin Management
    // -------------------------------------------------------------------------
    const SKIN_OPTIONS = [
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

    let activeSkin = loadSkin();
    const skinListeners = new Set();

    function setSkin(nextSkin) {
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

    function getNextSkinOption(current = activeSkin) {
        const idx = SKIN_OPTIONS.findIndex((s) => s.id === current);
        return SKIN_OPTIONS[(idx + 1) % SKIN_OPTIONS.length];
    }

    function cycleSkin() {
        setSkin(getNextSkinOption(activeSkin).id);
    }

    // -------------------------------------------------------------------------
    // User Preferences
    // -------------------------------------------------------------------------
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

    // -------------------------------------------------------------------------
    // Styles. Skins only set tokens; components read them.
    // The accent (--tp-cut) always means "leaving", --tp-keep "coming back".
    // -------------------------------------------------------------------------
    // Most share one lightness, so the cream text reads equally well on each. `tokens`
    // replaces the defaults that do not suit a color. A green remove button also needs an
    // undo button (`keep`) that is not green.
    // The names are in TRANSLATIONS.accentNames, in this order.
    const ACCENTS = [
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
    const DEFAULT_ACCENT = "spotify";

    const LIST_SORTS = ["name", "own", "spotify", "played", "added", "size"];

    const clampYears = (count) => Math.max(1, Math.min(MAX_YEARS, Math.round(count) || 1));

    function loadPrefs() {
        let saved = null;
        try {
            saved = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY));
        } catch {
            // Fall back to the defaults
        }
        const guards = saved?.protectedPlaylists;
        return {
            includeLikedInCount: saved?.includeLikedInCount !== false,
            showRowCounts: saved?.showRowCounts !== false,
            showLockMark: saved?.showLockMark !== false,
            checkUpdates: saved?.checkUpdates !== false,
            playlistView: saved?.playlistView === "list" ? "list" : "grid",
            ticksView: saved?.ticksView === "grid" ? "grid" : "list",
            ticksRecent: saved?.ticksRecent !== false, // is "Recently used" open
            listSort: LIST_SORTS.includes(saved?.listSort) ? saved.listSort : "name",
            listReverse: saved?.listReverse === true,
            // The order you dragged the playlists into: uris (or LIKED_KEY)
            listOrder: Array.isArray(saved?.listOrder)
                ? saved.listOrder.filter((key) => typeof key === "string")
                : [],
            skipAfterRemove: saved?.skipAfterRemove === true,
            findVersions: saved?.findVersions !== false,
            sharedOff: saved?.sharedOff === true,
            // May Duplicates and Compare remove tracks there?
            cleanShared: saved?.cleanShared === true, // your own that others are in
            cleanJoined: saved?.cleanJoined === true, // the ones of someone else
            forgottenYears: clampYears(saved?.forgottenYears ?? 3),
            // A calendar year instead, like 2024. null: go by the number of years.
            forgottenIn: Number.isInteger(saved?.forgottenIn) ? saved.forgottenIn : null,
            shortcut: typeof saved?.shortcut === "string" ? saved.shortcut : "t", // "": off
            shortcutPower:
                typeof saved?.shortcutPower === "string" ? saved.shortcutPower : "ctrl+space",
            shortcutAdd: typeof saved?.shortcutAdd === "string" ? saved.shortcutAdd : "shift+t",
            accent: ACCENTS.some(({ id }) => id === saved?.accent) ? saved.accent : DEFAULT_ACCENT,
            language: Object.hasOwn(LANGUAGE_NAMES, saved?.language) ? saved.language : "", // "": like Spotify
            // uri (or LIKED_KEY) -> { name, imageUrl }: never ticked on their own
            protectedPlaylists:
                guards && typeof guards === "object" && !Array.isArray(guards) ? guards : {},
        };
    }

    let userPrefs = loadPrefs();
    const prefsListeners = new Set();

    function updatePrefs(patch) {
        userPrefs = { ...userPrefs, ...patch };
        try {
            localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(userPrefs));
        } catch {
            // ignore
        }
        if (patch.accent) applyAccent();
        if ("language" in patch) {
            detectLocale();
            registerMenus();
            for (const el of document.querySelectorAll(".tp-row-count")) el.remove();
        }
        for (const fn of prefsListeners) {
            try {
                fn(userPrefs);
            } catch {
                // ignore
            }
        }
        updateNowPlayingButton();
    }

    function isProtected(key) {
        return Object.hasOwn(userPrefs.protectedPlaylists, key);
    }

    function setProtected(key, info) {
        const next = { ...userPrefs.protectedPlaylists };
        if (info) next[key] = { name: info.name, imageUrl: info.imageUrl || "" };
        else delete next[key];
        updatePrefs({ protectedPlaylists: next });
    }

    const dayKey = (time) => {
        const date = new Date(time);
        const two = (n) => String(n).padStart(2, "0");
        return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
    };

    // The Monday that starts the week, or one some weeks earlier or later.
    const weekStart = (time, weeks = 0) => {
        const date = new Date(time);
        date.setHours(12, 0, 0, 0);
        date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + weeks * 7);
        return date.getTime();
    };

    // What was cleared so far. Kept apart from the history, which can be emptied.
    // Never leaves this computer.
    const stats = {
        load() {
            let saved = null;
            try {
                saved = JSON.parse(localStorage.getItem(STATS_STORAGE_KEY));
            } catch {
                // Start over
            }
            const state = {
                since: Date.now(),
                actions: 0,
                total: 0,
                songs: 0,
                copies: 0,
                playlists: {}, // uri or LIKED_KEY: { name, count }
                days: {}, // "2026-01-31": count, for ten weeks
                activeDays: 0,
                lastUndo: 0,
                ...(saved && typeof saved === "object" ? saved : null),
            };
            state.activeDays = Math.max(state.activeDays, Object.keys(state.days).length);
            return state;
        },

        save(state) {
            try {
                localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(state));
            } catch {
                // Storage is full: the numbers stay as they were
            }
        },

        // The first start takes over what is in the history.
        init() {
            try {
                if (localStorage.getItem(STATS_STORAGE_KEY)) return;
            } catch {
                return;
            }
            this.save(this.load());
            const history = loadHistory();
            for (const entry of history) if (!entry.restored) this.record(entry);
            if (history.length > 0) saveHistory(history);
        },

        // Marks what it counts, so an undo takes back exactly that.
        record(entry) {
            const state = this.load();
            const isCopies = !entry.track?.uri && !entry.track?.uris;
            let count = 0;
            const add = (key, name, n) => {
                count += n;
                state.playlists[key] = { name, count: (state.playlists[key]?.count || 0) + n };
            };
            if (entry.removedFromLiked && !entry.likedRestored) {
                entry.likedCounted = entry.likedUris?.length || 1;
                add(LIKED_KEY, "", entry.likedCounted);
            }
            for (const pl of entry.removedFromPlaylists || []) {
                if (pl.pending || pl.restored) continue;
                pl.counted = pl.count || 1;
                add(pl.uri, pl.name, pl.counted);
            }
            if (count === 0) return 0;

            if (isCopies) state.copies += count;
            else state.songs += entry.songsCounted = urisOf(entry.track).length;
            state.total += count;
            state.actions += 1;
            state.since = Math.min(state.since, entry.timestamp);
            const day = dayKey(entry.timestamp);
            if (!(day in state.days)) state.activeDays += 1;
            state.days[day] = (state.days[day] || 0) + count;
            const oldest = dayKey(Date.now() - 70 * DAY_MS);
            for (const key of Object.keys(state.days)) if (key < oldest) delete state.days[key];
            this.save(state);
            return count;
        },

        // One place is back.
        undo(entry, key, count) {
            if (!count) return;
            const state = this.load();
            const less = (from) => Math.max(0, (from || 0) - count);
            state.total = less(state.total);
            if (!entry.songsCounted) state.copies = less(state.copies);
            const place = state.playlists[key];
            if (place) place.count = less(place.count);
            if (!place?.count) delete state.playlists[key];
            const day = dayKey(entry.timestamp);
            if (state.days[day]) state.days[day] = less(state.days[day]);
            state.lastUndo = Date.now();
            this.save(state);
        },

        // The whole entry is back.
        undoSongs(entry) {
            if (!entry.songsCounted) return;
            const state = this.load();
            state.songs = Math.max(0, state.songs - entry.songsCounted);
            this.save(state);
        },
    };

    const countOfEntry = (entry) =>
        (entry.likedCounted || 0) +
        entry.removedFromPlaylists.reduce((sum, pl) => sum + (pl.counted || 0), 0);

    // The support screen opens by itself only when the extension has just been useful:
    // after a large cleanup or a round number, to someone who has used it on more than
    // one day, when nothing failed and nothing was undone lately. At least two weeks lie
    // in between, a month or more after "Not now", and after three of those it stays away.
    // Besides that it leads into the statistics once in every calendar week, with the
    // numbers of the week before. (week: the last one it did, recapAt: not before)
    const supportNote = {
        milestones: [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000],

        load() {
            try {
                const saved = JSON.parse(localStorage.getItem(SUPPORT_STORAGE_KEY));
                if (saved && typeof saved === "object") return saved;
            } catch {
                // Start over
            }
            return { quietUntil: 0, closed: 0, over: false };
        },

        save(state) {
            try {
                localStorage.setItem(SUPPORT_STORAGE_KEY, JSON.stringify(state));
            } catch {
                // Storage is full
            }
        },

        isQuiet() {
            const { over, quietUntil } = this.load();
            return over || Date.now() < quietUntil;
        },

        // count: what the last cleanup removed
        isGoodMoment(count) {
            const { total, actions, activeDays, lastUndo } = stats.load();
            const reached = this.milestones.some((at) => total >= at && total - count < at);
            return (
                !this.isQuiet() &&
                (count >= 10 || reached) &&
                total >= 15 &&
                actions >= 3 &&
                activeDays >= 2 &&
                Date.now() - lastUndo > DAY_MS
            );
        },

        opened() {
            const now = Date.now();
            this.save({
                ...this.load(),
                quietUntil: now + 14 * DAY_MS,
                recapAt: now + 2 * DAY_MS,
            });
        },

        // On the way to the statistics. Says yes once a week, and never to a supporter.
        takeWeekly() {
            const state = this.load();
            const now = Date.now();
            const week = dayKey(weekStart(now));
            if (state.over || state.week === week || now < (state.recapAt || 0)) return false;
            if (stats.load().total === 0) return false;
            // Not twice on one day either.
            const quietUntil = Math.max(state.quietUntil, now + DAY_MS);
            this.save({ ...state, quietUntil, week });
            return true;
        },

        close() {
            const state = this.load();
            state.closed += 1;
            state.over = state.over || state.closed >= 3;
            state.quietUntil = Date.now() + state.closed * 30 * DAY_MS;
            this.save(state);
        },
    };

    // -------------------------------------------------------------------------
    // Updates. A manual copy stays as it is until someone replaces it, and Marketplace only
    // loads the new one at the next start.
    // -------------------------------------------------------------------------
    // What each version brought, the newest first: [icon, text]. The texts are in
    // TRANSLATIONS, with the title before the bar.
    const CHANGELOG = [
        {
            version: "1.4.0",
            date: "2026-12-26",
            items: [
                ["search", "logPower"],
                ["plus", "logTicks"],
                ["library", "logPlaylist"],
                ["playlist", "logNewList"],
                ["grip", "logListOrder"],
                ["history", "logListFacts"],
                ["trash", "logTosses"],
                ["library", "logLarge"],
                ["track", "logSongs"],
                ["move", "logMoveMany"],
                ["settings", "logKeys"],
            ],
        },
        {
            version: "1.3.0",
            date: "2026-12-26",
            items: [
                ["broom", "logCleanup"],
                ["copies", "logCopies"],
                ["people", "logPeople"],
                ["move", "logMove"],
                ["shield", "logShared"],
                ["open", "logPlace"],
                ["history", "logHistory"],
                ["news", "logNews"],
            ],
        },
        {
            version: "1.2.0",
            date: "2026-12-25",
            items: [
                ["note", "logFeedback"],
                ["download", "logButton"],
                ["swap", "logSmall"],
            ],
        },
        {
            version: "1.1.0",
            date: "2026-12-25",
            items: [
                ["settings", "logVersion"],
                ["clock", "logCheck"],
            ],
        },
        { version: "1.0.1", date: "2026-12-25", items: [["library", "logBadge"]] },
        {
            version: "1.0.0",
            date: "2026-12-22",
            items: [
                ["trash", "logRemove"],
                ["undo", "logUndo"],
                ["lockClosed", "logOrder"],
                ["heart", "logLooks"],
            ],
        },
    ];

    // The version that ran here before. Up to 1.2.0 it was not written down, but each of
    // them left something behind: the update check came with 1.1.0. null: a first start.
    function lastVersion() {
        try {
            const has = (key) => localStorage.getItem(key) !== null;
            const saved = localStorage.getItem(VERSION_STORAGE_KEY);
            if (saved) return { version: saved, exact: true };
            if (has(UPDATE_STORAGE_KEY)) return { version: "1.1.0", exact: false };
            if (has(GUIDE_STORAGE_KEY) || has(STORAGE_KEY)) {
                return { version: "1.0.0", exact: false };
            }
        } catch {
            // Storage cannot be read
        }
        return null;
    }

    const changesSince = (version) =>
        CHANGELOG.filter((entry) => updates.isNewer(entry.version, version));

    const updates = {
        listeners: new Set(),
        running: null, // the promise of a check that is under way

        load() {
            try {
                const saved = JSON.parse(localStorage.getItem(UPDATE_STORAGE_KEY));
                if (saved && typeof saved === "object") return saved;
            } catch {
                // Ask again
            }
            return {};
        },

        save(state) {
            try {
                localStorage.setItem(UPDATE_STORAGE_KEY, JSON.stringify(state));
            } catch {
                // Storage is full
            }
        },

        isNewer(version, than = VERSION) {
            const parts = (text) => /^(\d+)\.(\d+)\.(\d+)$/.exec(text)?.slice(1).map(Number);
            const theirs = parts(version);
            const ours = parts(than);
            const at = theirs && ours ? theirs.findIndex((n, i) => n !== ours[i]) : -1;
            return at !== -1 && theirs[at] > ours[at];
        },

        // null, or the newer version. ready: installing or restarting brings it now.
        available() {
            const { version, publishedAt } = this.load();
            if (!this.isNewer(version)) return null;
            const ready = !FROM_MARKETPLACE || Date.now() - publishedAt > CDN_DELAY_MS;
            return { version, ready };
        },

        notify() {
            for (const fn of this.listeners) fn();
        },

        // Says if GitHub answered. Without force it asks once a day, or an hour after a failure.
        async check({ force = false } = {}) {
            const { checkedAt = 0, triedAt = 0 } = this.load();
            const within = (time, span) => Math.abs(Date.now() - time) < span;
            if (this.running) return this.running;
            if (!force) {
                if (!userPrefs.checkUpdates) return false;
                if (within(checkedAt, DAY_MS) || within(triedAt, UPDATE_RETRY_MS)) return false;
            }
            this.running = this.ask();
            const answered = await this.running;
            this.running = null;
            this.notify();
            return answered;
        },

        async ask() {
            this.save({ ...this.load(), triedAt: Date.now() });
            try {
                const res = await fetch(RELEASE_API, {
                    credentials: "omit",
                    signal: AbortSignal.timeout(10000),
                });
                if (!res.ok) return false;
                const release = await res.json();
                const version = String(release.tag_name).replace(/^v/, "");
                const publishedAt = Date.parse(release.published_at);
                if (!/^\d+\.\d+\.\d+$/.test(version) || !publishedAt) return false;
                const now = Date.now();
                this.save({ version, publishedAt, checkedAt: now, triedAt: now });
                return true;
            } catch {
                return false; // Offline, or GitHub is not reachable from here.
            }
        },
    };

    // -------------------------------------------------------------------------
    // Feedback. The form fills in a GitHub issue, and the person sends it there.
    // -------------------------------------------------------------------------
    const FEEDBACK_MAX = 700; // Longer, and GitHub refuses the address in some languages.
    // Kept while Spotify runs, so closing the panel does not lose the text.
    let feedbackDraft = { kind: "problem", text: "" };

    function describeSetup() {
        const { version: spotify, PlatformData } = Spicetify.Platform;
        return [
            `Who Added This?! ${VERSION}`,
            spotify && `Spotify ${spotify}`,
            Spicetify.Config?.version && `Spicetify ${Spicetify.Config.version}`,
            PlatformData?.os_name,
            activeLocaleTag,
        ]
            .filter(Boolean)
            .join(", ");
    }

    function feedbackUrl({ kind, text }) {
        const message = text.trim();
        const [line] = message.split("\n");
        const letters = Array.from(line);
        const title = letters.length > 70 ? `${letters.slice(0, 69).join("")}…` : line;
        const query = new URLSearchParams({
            title: `${kind === "idea" ? "Idea" : "Problem"}: ${title}`,
            body: `${message}\n\n---\n${describeSetup()}`,
        });
        return `${REPO_URL}/issues/new?${query}`;
    }

    // Opens the page of a playlist, Liked Songs or a track inside Spotify. at is a track
    // in that playlist: its address, or one entry of it ({ uri, uid, index }).
    let openedLast = 0;
    async function openInSpotify(key, at) {
        const turn = ++openedLast;
        const { History } = Spicetify.Platform;
        const [, type, id] = String(key).split(":");
        const path = key === LIKED_KEY ? "/collection/tracks" : `/${type}/${id}`;
        if (!at) return History.push(path);
        const entry = typeof at === "string" ? { uri: at } : at;
        // highlight colors the row, uid is what Spotify scrolls to.
        const uid = await findUid(key, entry);
        if (turn !== openedLast) return; // Something else was opened in the meantime.
        const query = `?highlight=${entry.uri}`;
        if (!uid) return History.push(path + query);
        const search = `${query}&uid=${encodeURIComponent(uid)}&uri=${entry.uri}`;
        // It only scrolls when the address changes.
        if (History.location?.pathname === path && History.location.search === search) {
            History.replace(path);
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
        History.push(path + search);
    }

    // The ID of an entry as Spotify knows it now. The IDs can change between two starts.
    async function findUid(playlistUri, { uri, uid, index }) {
        const pl = playlistIndex.playlists.get(playlistUri);
        if (!pl) return null;
        const known = playlistIndex
            .findOccurrences(playlistUri, [getIdFromUri(uri)])
            .sort((a, b) => a.index - b.index);
        const wanted =
            known.find((occ) => uid && occ.uid === uid) ||
            known.find((occ) => occ.index === index) ||
            known[0];
        if (!wanted) return null;
        if (wanted.uid && pl.fetchedAt >= STARTED_AT) return wanted.uid;
        const items = await Promise.race([
            getPlaylistItems(playlistUri).catch(() => []),
            new Promise((resolve) => setTimeout(resolve, 3000, [])),
        ]);
        const same = items.filter((item) => item?.uri === wanted.uri);
        const item =
            same.find((one) => one.uid && one.uid === wanted.uid) ||
            same.find((one) => one === items[wanted.index]) ||
            same[0];
        return item?.uid || null;
    }

    function openPage(url) {
        window.open(url, "_blank", "noopener,noreferrer");
    }

    // They know the page now, so leave them alone for a while.
    function openSupportPage() {
        const state = supportNote.load();
        const later = Date.now() + 60 * DAY_MS;
        const quietUntil = Math.max(state.quietUntil, later);
        supportNote.save({ ...state, quietUntil, recapAt: later });
        openPage(SUPPORT_URL);
    }

    // -------------------------------------------------------------------------
    // Icons. The mark is three playlists with the same track cut out of each.
    // -------------------------------------------------------------------------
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
    const V0_PATH =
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
    const V0_CARDS = [
        { id: "overtone", name: "Overtone", number: "01", rarity: "Mythic", print: "Holo" },
        { id: "ghost-note", name: "Ghost Note", number: "11", rarity: "Rare", print: "Live" },
        { id: "red-crown", name: "Red Crown", number: "24", rarity: "Common", print: "Foil" },
        { id: "black-hole", name: "Black Hole", number: "07", rarity: "Epic", print: "Live" },
        { id: "moonwake", name: "Moonwake", number: "22", rarity: "Uncommon", print: "Live" },
        { id: "petal-waltz", name: "Petal Waltz", number: "15", rarity: "Rare", print: "Holo" },
    ];

    const ICONS = {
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
        note: lineIcon(16, '<path d="M2.5 3h11v8H7.2L4.5 13.4V11h-2z"/><path d="M5.3 6h5.4M5.3 8.3h3.4"/>'),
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
        open: lineIcon(16, `<path d="M6 3.5H3.5v9h9V10M9 2.5h4.5V7M13.5 2.5 7.5 8.5"/>`),
        v0: `<svg width="34" height="34" viewBox="0 0 256 256" fill="currentColor" role="img" aria-label="V0 Visualizer"><path d="${V0_PATH}"/></svg>`,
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
        support: lineIcon(
            16,
            `<path d="M2.5 6h9v4a3.5 3.5 0 0 1-3.5 3.5H6A3.5 3.5 0 0 1 2.5 10z"/><path d="M11.5 7h.75a1.75 1.75 0 0 1 0 3.5h-.8"/><path d="M5.5 1.75v1.5M8.5 1.75v1.5"/>`
        ),
    };

    // -------------------------------------------------------------------------
    // Wait for Spicetify APIs
    // -------------------------------------------------------------------------
    function waitForSpicetify() {
        if (
            !window.Spicetify ||
            !Spicetify.Platform ||
            !Spicetify.Platform.LibraryAPI ||
            !Spicetify.Platform.PlaylistAPI ||
            !Spicetify.Platform.RootlistAPI ||
            !Spicetify.ContextMenu ||
            !Spicetify.Menu ||
            !Spicetify.Player ||
            !Spicetify.URI ||
            !Spicetify.CosmosAsync ||
            !Spicetify.React ||
            !Spicetify.ReactDOM
        ) {
            setTimeout(waitForSpicetify, 200);
            return;
        }
        // A Marketplace install next to a manual copy: two of them undo each other's changes.
        if (window.__whoAddedThis) {
            console.warn(`[WhoAddedThis] v${window.__whoAddedThis} is already running.`);
            return;
        }
        window.__whoAddedThis = VERSION;
        init();
    }

    // Everything else is mixed from these three, see the --tp-* tokens.
    function applyAccent() {
        const accent = ACCENTS.find(({ id }) => id === userPrefs.accent);
        let style = document.getElementById("tp-accent");
        if (!style) {
            style = document.createElement("style");
            style.id = "tp-accent";
            document.head.appendChild(style);
        }
        const { bg, deep, bright, tokens } = accent;
        style.textContent = `:root { ${Object.entries({ bg, deep, bright, ...tokens })
            .map(([name, value]) => `--tpa-${name}: ${value};`)
            .join(" ")} }`;
    }

    function injectStyles() {
        applyAccent();
        for (const old of document.querySelectorAll('style[id^="who-added-this-styles"]')) {
            old.remove();
        }

        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = `
            @keyframes tp-spin { to { transform: rotate(360deg); } }
            @keyframes tp-enter {
                from { opacity: 0; transform: translateY(8px) scale(0.98); }
            }
            @keyframes tp-pop {
                from { opacity: 0; transform: scale(0.7); }
            }
            .tp-spin { animation: tp-spin 0.72s linear infinite; }

            /* Now Playing trigger */
            .tp-np-btn {
                --tp-np-ink: var(--spice-text, #ffffff);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                height: 26px;
                padding: 0 7px;
                margin-inline-start: 8px;
                border: 0;
                border-radius: 8px;
                background: transparent;
                color: var(--spice-subtext, #b3b3b3);
                font-family: var(--font-family, CircularSp, system-ui, sans-serif);
                font-size: 12px;
                font-weight: 700;
                font-variant-numeric: tabular-nums;
                line-height: 1;
                cursor: pointer;
                flex-shrink: 0;
                position: relative;
                vertical-align: middle;
                transition: color 0.14s ease, background 0.14s ease, transform 0.1s ease;
            }
            .tp-np-btn:hover {
                color: var(--tp-np-ink);
                background: color-mix(in srgb, var(--tp-np-ink) 14%, transparent);
            }
            .tp-np-btn:active { transform: scale(0.95); }
            .tp-np-btn.tp-np-has-count {
                padding: 0 9px 0 8px;
                color: var(--tpa-on, #ffefd9);
                background: var(--tpa-bright);
            }
            .tp-np-btn.tp-np-has-count:hover {
                color: #ffffff;
                background: color-mix(in srgb, var(--tpa-bright) 86%, #ffffff);
            }
            .tp-np-btn.tp-np-active,
            .tp-np-btn.tp-np-active:hover {
                color: var(--tpa-on-active, var(--tpa-bg));
                background: var(--tpa-active, #ffefd9);
            }
            .tp-np-btn.tp-np-active:hover { background: #ffffff; }
            .tp-np-text:empty { display: none; }

            /* The number of places, in Spotify's own track lists */
            .tp-row-count {
                flex-shrink: 0;
                min-width: 22px;
                height: 22px;
                padding: 0 5px;
                border: 0;
                border-radius: 6px;
                background: transparent;
                color: var(--spice-subtext, #b3b3b3);
                font-family: inherit;
                font-size: 12px;
                font-weight: 600;
                font-variant-numeric: tabular-nums;
                line-height: 22px;
                text-align: center;
                opacity: 0.7;
                cursor: pointer;
                transition: opacity 0.12s ease, background 0.12s ease;
            }
            /* Spotify spaces every item of this cell by 12px. */
            .tp-row-count.tp-row-count.tp-row-count { margin-inline: -20px 4px; }
            /* Between the add button and a button of another extension. The number comes after the
               add button in the page, so it is moved back over it. The margins cancel the width. */
            .tp-row-count.tp-row-count-between {
                position: relative;
                inset-inline-start: -35px;
                min-width: 0;
                width: 20px;
                margin-inline: -20px 0 !important;
                padding: 0;
            }
            /* The other button makes room. Its wrapper has no box, so the button itself moves. */
            :has(+ * + .tp-row-count-between):not(.queueControl-wrapper, .likeControl-wrapper),
            :is(.queueControl-wrapper, .likeControl-wrapper):has(+ * + .tp-row-count-between) > button {
                position: relative;
                inset-inline-start: -22px;
            }
            /* The column before ends earlier, in every row, so that the columns stay lined up. */
            .tp-row-counts [role="gridcell"]:has(+ .main-trackList-rowSectionEnd > :is(.queueControl-wrapper, .likeControl-wrapper)) {
                box-sizing: border-box;
                padding-inline-end: 12px;
            }
            /* With both extensions there is less room, so the two buttons also move closer together. */
            .queueControl-wrapper + .likeControl-wrapper:has(+ * + .tp-row-count-between) > button,
            .likeControl-wrapper + .queueControl-wrapper:has(+ * + .tp-row-count-between) > button { inset-inline-start: -20px; }
            :is(.queueControl-wrapper, .likeControl-wrapper):has(+ :is(.queueControl-wrapper, .likeControl-wrapper) + * + .tp-row-count-between) > button {
                position: relative;
                inset-inline-start: -14px;
            }
            .tp-row-count:hover, .tp-row-count:focus-visible { opacity: 1; background: var(--tpa-bright); color: var(--tpa-on, #ffefd9); }
            .tp-lock-mark { display: inline-flex; vertical-align: -3px; margin-inline-start: 7px; padding: 2px; border: 0; border-radius: 5px; background: none; color: inherit; cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }
            .tp-lock-mark svg { width: 14px; height: 14px; }
            .tp-lock-mark:hover, .tp-lock-mark:focus-visible { background: var(--tpa-bright); color: var(--tpa-on, #ffefd9); }
            .tp-np-btn[data-mode="loading"] .tp-np-text { font-size: 11px; font-weight: 600; }

            /* Skin tokens */
            .tp-skin-piano, .tp-skin-tactile, .tp-skin-glass, .tp-skin-native {
                --tp-on-cut: var(--tpa-on, #ffffff);
                --tp-lit: var(--tp-ink);
                --tp-switch: var(--tp-cut);
                --tp-on-keep: #07170c;
                --tp-cut: var(--tpa-bright);
                --tp-cut-hover: color-mix(in srgb, var(--tpa-bright) 86%, #ffffff);
                --tp-cut-soft: color-mix(in srgb, var(--tpa-bright) 55%, #ffffff);
                --tp-keep: var(--tpa-keep, var(--spice-button, #1ed760));
                --tp-ink: #f6f4f2;
                --tp-dim: #a3a1a6;
                --tp-line: color-mix(in srgb, var(--tp-ink) 8%, transparent);
                --tp-hover: color-mix(in srgb, var(--tp-ink) 9%, transparent);
                --tp-btn-shadow: none;
                --tp-btn-radius: 9px;
            }
            .tp-skin-piano {
                --tp-bg: #0a0a0b;
                --tp-rail: #050506;
                --tp-foot: #060607;
                --tp-row: #131315;
                --tp-row-hover: #1b1b1e;
                --tp-row-line: rgba(255, 255, 255, 0.05);
                --tp-field: #040405;
                --tp-edge: rgba(255, 255, 255, 0.1);
                --tp-radius: 14px;
                --tp-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 24px 60px rgba(0, 0, 0, 0.8);
            }
            .tp-skin-tactile {
                --tp-bg: linear-gradient(180deg, #2b2b2d 0%, #1a1a1b 100%);
                --tp-rail: rgba(0, 0, 0, 0.26);
                --tp-foot: rgba(0, 0, 0, 0.18);
                --tp-row: linear-gradient(180deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.025));
                --tp-row-hover: linear-gradient(180deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05));
                --tp-row-line: rgba(255, 255, 255, 0.06);
                --tp-field: rgba(0, 0, 0, 0.38);
                --tp-edge: rgba(255, 255, 255, 0.1);
                --tp-radius: 14px;
                --tp-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.11), 0 22px 54px rgba(0, 0, 0, 0.7);
                --tp-btn-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 2px 6px rgba(0, 0, 0, 0.4);
            }
            .tp-skin-glass {
                --tp-dim: #c3c2c9;
                --tp-bg: linear-gradient(155deg, rgba(34, 35, 42, 0.62), rgba(16, 17, 21, 0.76));
                --tp-rail: rgba(255, 255, 255, 0.035);
                --tp-foot: rgba(255, 255, 255, 0.03);
                --tp-row: rgba(255, 255, 255, 0.055);
                --tp-row-hover: rgba(255, 255, 255, 0.11);
                --tp-row-line: rgba(255, 255, 255, 0.08);
                --tp-field: rgba(255, 255, 255, 0.08);
                --tp-edge: rgba(255, 255, 255, 0.17);
                --tp-radius: 16px;
                --tp-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 24px 64px rgba(0, 0, 0, 0.6);
            }
            .tp-skin-native {
                --tp-ink: var(--spice-text, #ffffff);
                --tp-dim: var(--spice-subtext, #b3b3b3);
                --tp-bg: var(--spice-card, #282828);
                --tp-rail: color-mix(in srgb, var(--tp-ink) 4%, transparent);
                --tp-foot: transparent;
                --tp-row: transparent;
                --tp-row-hover: color-mix(in srgb, var(--tp-ink) 9%, transparent);
                --tp-row-line: transparent;
                --tp-field: color-mix(in srgb, var(--tp-ink) 10%, transparent);
                --tp-edge: color-mix(in srgb, var(--tp-ink) 9%, transparent);
                --tp-radius: 10px;
                --tp-btn-radius: 99px;
                --tp-shadow: 0 16px 36px rgba(0, 0, 0, 0.5);
                --tp-cut-soft: color-mix(in srgb, var(--tpa-bright) 60%, var(--tp-ink));
            }

            /* Panel */
            .tp-panel, .tp-panel * { box-sizing: border-box; }
            /* Spotify's own color would turn off the thin scrollbars below. */
            .tp-panel { scrollbar-color: auto; }
            .tp-panel {
                position: fixed;
                z-index: 99999;
                display: flex;
                font-family: var(--font-family, CircularSp, "Helvetica Neue", Helvetica, Arial, sans-serif);
                color: var(--tp-ink);
                background: var(--tp-bg);
                border: 1px solid var(--tp-edge);
                border-radius: var(--tp-radius);
                box-shadow: var(--tp-shadow);
                outline: none;
                animation: tp-enter 0.18s cubic-bezier(0.16, 1, 0.3, 1);
            }
            .tp-panel.tp-skin-glass {
                backdrop-filter: blur(32px) saturate(180%);
            }
            .tp-panel.tp-interacting { user-select: none; }
            .tp-panel button { font-family: inherit; }
            .tp-panel :focus-visible, .tp-np-btn:focus-visible {
                outline: 2px solid var(--tp-ink, #ffffff);
                outline-offset: 1px;
            }
            .tp-panel .tp-search-input:focus-visible { outline: none; }

            /* Rail */
            .tp-sidebar {
                width: 46px;
                flex-shrink: 0;
                display: flex;
                flex-direction: column;
                align-items: center;
                padding: 9px 0;
                gap: 4px;
                user-select: none;
                background: var(--tp-rail);
                border-inline-end: 1px solid var(--tp-line);
                border-start-start-radius: inherit;
                border-end-start-radius: inherit;
            }
            .tp-brand {
                width: 28px;
                height: 28px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 8px;
                margin-bottom: 8px;
                padding: 0;
                border: 0;
                background: var(--tpa-bright);
                color: var(--tpa-on, #ffefd9);
            }
            .tp-header:active { cursor: grabbing; }
            .tp-sidebar-spacer { flex: 1; min-height: 4px; }
            .tp-side-btn {
                position: relative;
                width: 30px;
                height: 28px;
                padding: 0;
                border-radius: 8px;
                border: 0;
                background: transparent;
                color: var(--tp-dim);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                cursor: pointer;
                transition: background 0.12s ease, color 0.12s ease;
            }
            .tp-side-btn:hover:not(:disabled) { background: var(--tp-hover); color: var(--tp-ink); }
            .tp-side-btn:disabled { opacity: 0.5; cursor: default; }
            .tp-side-btn-active, .tp-side-btn-active:hover:not(:disabled) {
                color: var(--tp-ink);
                background: color-mix(in srgb, var(--tp-ink) 14%, transparent);
            }
            .tp-side-btn[data-tooltip]::after {
                content: attr(data-tooltip);
                position: absolute;
                inset-inline-start: calc(100% + 10px);
                top: 50%;
                transform: translateY(-50%);
                padding: 6px 9px;
                border-radius: 7px;
                background: #f6f4f2;
                color: #161415;
                box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
                font-size: 11.5px;
                font-weight: 600;
                line-height: 1.2;
                white-space: nowrap;
                pointer-events: none;
                opacity: 0;
                z-index: 2;
                transition: opacity 0.1s ease;
            }
            .tp-side-btn[data-tooltip]:hover::after,
            .tp-side-btn[data-tooltip]:focus-visible::after { opacity: 1; }

            /* An update is waiting */
            .tp-icon-btn.tp-has-update { position: relative; }
            .tp-has-update::before {
                content: "";
                position: absolute;
                top: 3px;
                inset-inline-end: 4px;
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: var(--tp-switch);
            }

            .tp-update-btn, .tp-side-btn.tp-update-btn:hover:not(:disabled) { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-update-btn:hover { filter: brightness(1.12); }
            .tp-update-btn svg { width: 15px; height: 15px; }
            .tps-bar .tp-update-btn { width: 30px; height: 28px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; margin-inline-start: 6px; padding: 0; border: 0; border-radius: 8px; cursor: pointer; }
            /* Room for one more button in the smallest panel */
            .tps-bar:has(.tp-update-btn) .tp-icon-btn { flex-shrink: 1; min-width: 0; padding-inline: 0; }
            .tps-bar:has(.tp-update-btn) .tps-support-slot { margin-inline-start: 8px; padding-inline-end: 6px; }
            .tp-sidebar:has(.tp-update-btn) .tp-side-btn { flex-shrink: 1; }

            /* Content */
            .tp-main {
                flex: 1;
                min-width: 0;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                border-start-end-radius: inherit;
                border-end-end-radius: inherit;
            }
            .tp-header {
                display: flex;
                align-items: center;
                gap: 11px;
                height: 62px;
                padding: 10px 10px 10px 14px;
                flex-shrink: 0;
                cursor: grab;
                user-select: none;
                border-bottom: 1px solid var(--tp-line);
            }
            .tp-cover {
                width: 40px;
                height: 40px;
                border-radius: 6px;
                object-fit: cover;
                flex-shrink: 0;
                background: var(--tp-hover);
            }
            .tp-cover-sm { width: 34px; height: 34px; border-radius: 5px; }
            .tp-title-wrap {
                flex: 1;
                min-width: 0;
                display: flex;
                flex-direction: column;
                gap: 3px;
            }
            .tp-title {
                font-size: 14.5px;
                font-weight: 700;
                line-height: 1.25;
                letter-spacing: -0.01em;
            }
            .tp-title-sm { font-size: 13px; }
            .tp-subtitle { font-size: 12px; line-height: 1.25; color: var(--tp-dim); }
            .tp-title, .tp-subtitle, .tp-row-label {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .tp-icon-btn {
                width: 28px;
                height: 28px;
                padding: 0;
                border-radius: 8px;
                border: 0;
                background: transparent;
                color: var(--tp-dim);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                cursor: pointer;
                transition: background 0.12s ease, color 0.12s ease;
            }
            .tp-icon-btn-sm { width: 24px; height: 24px; }
            .tp-icon-btn:hover:not(:disabled) { background: var(--tp-hover); color: var(--tp-ink); }

            .tp-subbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                min-height: 36px;
                padding: 8px 8px 2px 14px;
                flex-shrink: 0;
                font-size: 12px;
                font-weight: 600;
                color: var(--tp-dim);
            }
            .tp-subbar b { color: var(--tp-ink); font-variant-numeric: tabular-nums; margin-inline-start: 5px; }
            .tp-text-btn {
                background: none;
                border: 0;
                padding: 4px 8px;
                font-size: 12px;
                font-weight: 600;
                color: var(--tp-dim);
                cursor: pointer;
                border-radius: 6px;
            }
            .tp-text-btn:hover:not(:disabled) { color: var(--tp-ink); background: var(--tp-hover); }

            .tp-scroll, .tp-settings-body {
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                flex: 1;
                min-height: 0;
            }
            .tp-scroll { padding: 6px 8px 8px; gap: 4px; }
            .tp-panel ::-webkit-scrollbar { width: 6px; height: 6px; }
            .tp-panel ::-webkit-scrollbar-button { display: none; }
            .tp-panel ::-webkit-scrollbar-thumb {
                background: color-mix(in srgb, var(--tp-ink) 20%, transparent);
                border-radius: 99px;
            }

            .tp-row {
                display: flex;
                align-items: center;
                gap: 10px;
                min-height: 46px;
                padding: 6px 12px 6px 7px;
                border-radius: 9px;
                border: 1px solid var(--tp-row-line);
                background: var(--tp-row);
                flex-shrink: 0;
                cursor: pointer;
                user-select: none;
                transition: opacity 0.24s ease, transform 0.24s cubic-bezier(0.5, 0, 0.75, 0);
            }
            .tp-row:hover { background: var(--tp-row-hover); }
            .tp-row[aria-checked="false"] .tp-row-art,
            .tp-row[aria-checked="false"] .tp-row-label { opacity: 0.55; }
            .tp-row[aria-disabled="true"] { cursor: default; }
            .tp-row-art {
                width: 32px;
                height: 32px;
                border-radius: 5px;
                object-fit: cover;
                flex-shrink: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                background: var(--tp-hover);
                color: var(--tp-dim);
            }
            .tp-row-art-liked { background: linear-gradient(135deg, #4b12ff, #8e8ee5); color: #ffffff; }
            .tp-row-label { flex: 1; min-width: 0; font-size: 13.5px; font-weight: 600; line-height: 1.3; }
            .tp-check {
                width: 18px;
                height: 18px;
                border-radius: 5px;
                border: 1.5px solid color-mix(in srgb, var(--tp-ink) 34%, transparent);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                color: var(--tp-on-cut);
                transition: background 0.12s ease, border-color 0.12s ease;
            }
            .tp-check-on { background: var(--tp-cut); border-color: var(--tp-cut); }
            .tp-check-busy { border-color: transparent; color: var(--tp-ink); }

            .tp-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                max-width: 100%;
                padding: 3px 7px;
                border: 0;
                border-radius: 5px;
                font-size: 11px;
                font-weight: 600;
                line-height: 1.2;
                background: var(--tp-hover);
                color: var(--tp-dim);
                overflow-wrap: anywhere;
            }
            button.tp-pill { cursor: pointer; color: var(--tp-ink); }
            .tp-pill svg { width: 10px; height: 10px; }
            .tp-pill-restored {
                flex-shrink: 0;
                background: color-mix(in srgb, var(--tp-keep) 16%, transparent);
                color: var(--tp-keep);
            }

            .tp-warning {
                margin: 8px 8px 0;
                padding: 8px 10px;
                border-radius: 8px;
                background: color-mix(in srgb, var(--tp-cut) 20%, transparent);
                color: var(--tp-ink);
                font-size: 12px;
                line-height: 1.35;
                flex-shrink: 0;
            }

            .tp-result {
                flex: 1;
                min-height: 0;
                overflow-y: auto;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: safe center;
                gap: 12px;
                padding: 16px 24px;
                text-align: center;
            }
            .tp-result-mark {
                width: 52px;
                height: 52px;
                flex-shrink: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 14px;
                background: var(--tpa-bright);
                color: var(--tpa-on, #ffefd9);
                animation: tp-pop 0.26s cubic-bezier(0.2, 1.3, 0.4, 1);
            }
            .tp-result-mark-keep { background: var(--tp-keep); color: #07170c; }
            .tp-result-text { font-size: 14px; font-weight: 700; line-height: 1.4; max-width: 42ch; text-wrap: balance; overflow-wrap: anywhere; }
            .tp-result-note { font-size: 12px; line-height: 1.4; color: var(--tp-dim); max-width: 38ch; text-wrap: balance; overflow-wrap: anywhere; }

            .tp-select { position: relative; }
            .tp-select-button {
                width: 100%;
                height: 40px;
                padding: 0 12px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                border: 0;
                border-radius: 10px;
                background: var(--tp-row);
                color: var(--tp-ink);
                font: inherit;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
            }
            .tp-select-button:hover, .tp-select-open .tp-select-button { background: var(--tp-row-hover); }
            .tp-select-button svg { transition: rotate 0.22s cubic-bezier(0.2, 1, 0.3, 1); }
            .tp-select-open .tp-select-button svg { rotate: 180deg; }
            .tp-select-list {
                position: absolute;
                z-index: 4;
                top: calc(100% + 5px);
                inset-inline: 0;
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 2px;
                padding: 5px;
                border-radius: 13px;
                /* Solid in every look, or the settings below would show through. */
                background: linear-gradient(var(--tp-pop, #232325), var(--tp-pop, #232325)), #232325;
                box-shadow: 0 0 0 1px color-mix(in srgb, var(--tp-ink) 14%, transparent), 0 14px 34px rgba(0, 0, 0, 0.5);
                transform-origin: 50% 0;
                animation: tp-drop 0.18s cubic-bezier(0.2, 1, 0.3, 1);
            }
            @keyframes tp-drop { from { opacity: 0; transform: translateY(-6px) scale(0.98); } }
            .tp-select-list button {
                height: 34px;
                padding: 0 10px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                border: 0;
                border-radius: 9px;
                background: none;
                color: var(--tp-ink);
                font: inherit;
                font-size: 13px;
                font-weight: 500;
                text-align: start;
                cursor: pointer;
            }
            .tp-select-list button:first-child { grid-column: 1 / -1; }
            .tp-select-list button:hover, .tp-select-list button:focus-visible { background: color-mix(in srgb, var(--tp-ink) 13%, transparent); outline: none; }
            .tp-select-list button[aria-selected="true"] { background: var(--tp-cut); color: var(--tp-on-cut); font-weight: 700; }
            .tp-select-list button[aria-selected="true"]:focus-visible { box-shadow: 0 0 0 2px var(--tp-ink); }

            /* The shortcut in the settings */
            .tp-keys { display: inline-flex; gap: 4px; flex-shrink: 0; }
            .tp-keys kbd {
                min-width: 28px;
                height: 26px;
                box-sizing: border-box;
                padding: 0 8px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 7px;
                background: color-mix(in srgb, var(--tp-ink) 13%, transparent);
                box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.28);
                color: var(--tp-ink);
                font: inherit;
                font-size: 12.5px;
                font-weight: 700;
            }
            .tp-keys-wait kbd { background: var(--tp-cut); color: var(--tp-on-cut); animation: tp-wait 0.9s ease-in-out infinite alternate; }
            @keyframes tp-wait { to { opacity: 0.45; } }

            .tp-setting-link svg { rotate: -90deg; opacity: 0.7; }

            .tp-settings-body .tp-tiles { margin-bottom: 4px; }
            .tp-index-state { flex: 1; text-align: end; font-size: 12px; color: var(--tp-dim); }
            .tp-index .tp-setting:disabled { cursor: default; opacity: 0.6; }
            .tp-feedback { display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 10px; background: var(--tp-row); color: var(--tp-ink); }
            .tp-feedback-kinds { display: flex; gap: 6px; }
            .tp-feedback-kinds .tp-btn { flex: 1; justify-content: center; background: var(--tp-row-hover); color: var(--tp-ink); }
            .tp-feedback-kinds .tp-btn[aria-checked="true"] { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-feedback textarea {
                box-sizing: border-box;
                width: 100%;
                height: 92px;
                resize: none;
                padding: 9px 11px;
                border: 1px solid color-mix(in srgb, var(--tp-ink) 16%, transparent);
                border-radius: 8px;
                background: color-mix(in srgb, #000000 22%, transparent);
                color: var(--tp-ink);
                font: inherit;
                font-size: 13px;
                line-height: 1.4;
                user-select: text;
            }
            .tp-feedback textarea::placeholder { color: var(--tp-dim); opacity: 1; }
            .tp-panel .tp-feedback textarea:focus-visible { outline: none; border-color: color-mix(in srgb, var(--tp-ink) 45%, transparent); }
            .tp-feedback p { margin: 0 2px; font-size: 11.5px; line-height: 1.4; color: var(--tp-dim); overflow-wrap: anywhere; }
            .tp-feedback-end { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
            .tp-feedback-end .tp-btn { flex-shrink: 0; margin-inline-start: auto; }

            .tp-version .tp-setting svg { flex-shrink: 0; width: 15px; height: 15px; opacity: 0.8; }
            .tp-index .tp-setting svg { width: 15px; height: 15px; opacity: 0.8; }
            .tp-index-ask { gap: 6px; }
            .tp-index-ask > span { flex: 1; font-size: 12px; line-height: 1.4; }

            .tp-title-line { display: flex; align-items: center; gap: 5px; min-width: 0; }
            .tp-title-line > .tp-title { min-width: 0; }
            .tp-songs-more { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; height: 21px; padding: 0 7px; border: 0; border-radius: 7px; background: color-mix(in srgb, var(--tp-ink) 15%, transparent); color: var(--tp-ink); font: inherit; font-size: 12px; font-weight: 700; line-height: 1; letter-spacing: 0; vertical-align: middle; cursor: pointer; }
            .tp-songs-more:hover, .tp-songs-more[aria-expanded="true"] { background: color-mix(in srgb, var(--tp-ink) 26%, transparent); }
            .tp-songs-more svg:last-child { width: 9px; height: 9px; transform: rotate(-90deg); }
            .tps-title .tp-songs-more { margin-inline-start: 7px; }
            .tp-songs { position: absolute; z-index: 8; box-sizing: border-box; overflow-y: auto; padding: 0 6px 6px; border-radius: 13px; background: linear-gradient(var(--tp-pop, #232325), var(--tp-pop, #232325)), #232325; color: var(--tp-ink); box-shadow: 0 12px 34px rgba(0, 0, 0, 0.55), inset 0 0 0 1px color-mix(in srgb, var(--tp-ink) 12%, transparent); outline: 0; animation: tp-info-in 0.16s ease; }
            .tp-songs-count { position: sticky; top: 0; z-index: 1; padding: 10px 8px 7px; background: inherit; font-size: 12px; font-weight: 700; }
            .tp-songs ol { margin: 0; padding: 0; list-style: none; }
            .tp-songs li { display: flex; align-items: center; gap: 9px; padding: 4px 8px; border-radius: 8px; content-visibility: auto; contain-intrinsic-size: auto 42px; }
            .tp-songs li:hover { background: color-mix(in srgb, var(--tp-ink) 9%, transparent); }
            .tp-songs-at { min-width: 18px; flex-shrink: 0; font-size: 11.5px; font-variant-numeric: tabular-nums; text-align: end; opacity: 0.6; }
            .tp-songs :is(img, .tp-songs-art) { width: 34px; height: 34px; flex-shrink: 0; border-radius: 5px; object-fit: cover; }
            .tp-songs-art { display: inline-flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--tp-ink) 12%, transparent); }
            .tp-songs-name { min-width: 0; display: flex; flex-direction: column; }
            .tp-songs-name > * { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-songs-name b { font-size: 13px; font-weight: 600; }
            .tp-songs-name small { font-size: 11.5px; opacity: 0.7; }
            .tp-info { display: inline-flex; flex-shrink: 0; margin: -4px 0; padding: 5px; border: 0; border-radius: 50%; background: none; color: inherit; opacity: 0.5; cursor: help; vertical-align: middle; transition: opacity 0.15s ease; }
            .tp-info:hover, .tp-info:focus-visible { opacity: 1; }
            .tp-toggle-title:has(> .tp-info) { display: flex; align-items: center; }
            .tp-toggle-title > .tp-info { margin: -7px 0 -5px 1px; }
            .tp-result-text .tp-info { margin: -5px 0 -5px 2px; }
            .tps-note .tp-info { margin: -4px 0 -4px 2px; }
            .tp-info-bubble { position: absolute; z-index: 9; width: max-content; box-sizing: border-box; padding: 8px 11px; border-radius: 10px; background: #ffffff; color: #17181c; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4); font-size: 12px; font-weight: 500; line-height: 1.45; letter-spacing: 0; text-align: start; pointer-events: none; animation: tp-info-in 0.16s ease; }
            @keyframes tp-info-in { from { opacity: 0; transform: translateY(3px); } }
            .tp-project { gap: 11px; padding: 8px 12px 8px 8px; }
            .tp-project > svg, .tp-project > span:last-child svg { flex-shrink: 0; opacity: 0.6; transition: translate 0.2s ease, opacity 0.2s ease; }
            .tp-project:hover > span:last-child svg { opacity: 1; translate: 2px -2px; }
            .tp-project-logo { width: 42px; height: 42px; border-radius: 23.4%; overflow: hidden; flex-shrink: 0; transition: scale 0.25s cubic-bezier(0.2, 1, 0.3, 1); }
            .tp-project-logo > svg { width: 100%; height: 100%; display: block; }
            .tp-project:hover .tp-project-logo { scale: 1.06; }
            .tp-project-text { flex: 1; min-width: 0; }
            .tp-about { display: flex; gap: 12px; padding: 12px; border-radius: 10px; background: var(--tp-row); color: var(--tp-ink); }
            .tp-about-mark { width: 42px; height: 42px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 10px; background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-about-mark svg { width: 26px; height: 26px; }
            .tp-about b { font-size: 14px; }
            .tp-about small { margin-inline-start: 6px; font-size: 11.5px; font-weight: 500; color: var(--tp-dim); }
            .tp-about p { margin: 2px 0 8px; font-size: 12px; line-height: 1.4; color: var(--tp-dim); }
            .tp-about-links { display: flex; flex-wrap: wrap; gap: 6px; }
            .tp-about-links .tp-btn { background: var(--tp-row-hover); color: var(--tp-ink); }
            .tp-about-links .tp-btn:hover { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-footer .tp-play-egg { margin-inline-start: auto; }

            .tp-new-row { flex-shrink: 0; }
            .tp-row-art.tp-new-art { background: color-mix(in srgb, var(--tp-ink) 13%, transparent); color: var(--tp-ink); }
            .tp-new-row input { flex: 1; min-width: 0; height: 30px; padding: 0; border: 0; outline: 0; background: none; color: var(--tp-ink); font: inherit; font-size: 13.5px; font-weight: 600; }
            .tp-panel .tp-new-row input:focus-visible { outline: none; }
            .tp-new-row input::placeholder { color: var(--tp-dim); }
            .tp-new-asking { cursor: default; outline: 2px solid color-mix(in srgb, var(--tp-ink) 45%, transparent); outline-offset: -2px; }

            /* The search bar in the middle of the window */
            .tp-power {
                position: fixed;
                inset: 0;
                z-index: 100000;
                display: flex;
                justify-content: center;
                align-items: flex-start;
                padding: min(17vh, 150px) 16px 16px;
                background: rgba(0, 0, 0, 0.5);
                color: var(--tp-ink);
                font-family: var(--font-family, CircularSp, "Helvetica Neue", Helvetica, Arial, sans-serif);
                user-select: none;
                animation: tp-power-dim 0.14s ease;
            }
            @keyframes tp-power-dim { from { background: transparent; } }
            .tp-power-box {
                width: min(620px, 100%);
                max-height: min(520px, 100%);
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                border-radius: 20px;
                background: linear-gradient(var(--tp-bg), var(--tp-bg)), #17181c;
                box-shadow: 0 0 0 1px var(--tp-edge), 0 28px 80px rgba(0, 0, 0, 0.65);
                animation: tp-enter 0.18s cubic-bezier(0.16, 1, 0.3, 1);
            }
            .tp-skin-glass .tp-power-box { background: var(--tp-bg); backdrop-filter: blur(32px) saturate(180%); }
            .tp-power-top { display: flex; align-items: center; gap: 13px; height: 66px; padding: 0 16px; flex-shrink: 0; border-bottom: 1px solid var(--tp-line); }
            .tp-power-mark { width: 34px; height: 34px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 10px; background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-power-mark svg { width: 20px; height: 20px; }
            .tp-power input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: 0; background: none; color: var(--tp-ink); font: inherit; font-size: 19px; font-weight: 600; letter-spacing: -0.02em; user-select: text; }
            .tp-power input::placeholder { color: var(--tp-dim); opacity: 0.75; font-weight: 500; }
            .tp-power-song { max-width: 32%; min-width: 0; height: 34px; display: inline-flex; align-items: center; gap: 8px; padding-inline: 4px 10px; box-sizing: border-box; border-radius: 9px; background: var(--tp-row); font-size: 12px; }
            .tp-power-song img { width: 26px; height: 26px; flex-shrink: 0; border-radius: 6px; object-fit: cover; }
            .tp-power-song b { min-width: 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-power-list { flex: 1; min-height: 0; overflow-y: auto; padding: 6px 8px 8px; }
            .tp-power-group { padding: 10px 10px 5px; font-size: 12px; font-weight: 600; color: var(--tp-dim); }
            .tp-power-row { display: flex; align-items: center; gap: 11px; height: 42px; box-sizing: border-box; padding: 0 8px; border-radius: 11px; cursor: pointer; }
            .tp-power-row[aria-selected="true"] { background: color-mix(in srgb, var(--tp-ink) 13%, transparent); }
            .tp-power-row > img, .tp-power-icon { width: 30px; height: 30px; flex-shrink: 0; border-radius: 8px; object-fit: cover; }
            .tp-power-icon { display: inline-flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--tp-ink) 9%, transparent); }
            .tp-power-row[aria-selected="true"] .tp-power-icon { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-power-icon svg { width: 16px; height: 16px; }
            .tp-power-label { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 8px; white-space: nowrap; }
            .tp-power-label > * { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
            .tp-power-label b { font-size: 14px; font-weight: 600; }
            .tp-power-label small { flex: 1 1 0; font-size: 12.5px; color: var(--tp-dim); }
            .tp-power-count { font-size: 12.5px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--tp-dim); }
            .tp-power-in, .tp-power-also { flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; }
            .tp-power-in { color: var(--tp-dim); }
            .tp-power-also { height: 28px; padding: 0 10px; border: 0; border-radius: 8px; background: color-mix(in srgb, var(--tp-ink) 12%, transparent); color: var(--tp-ink); font-family: inherit; cursor: pointer; }
            .tp-power-also:hover:not(:disabled) { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-power-in svg, .tp-power-also svg { width: 12px; height: 12px; }
            .tp-power-none { padding: 34px 16px; text-align: center; font-size: 13.5px; font-weight: 600; color: var(--tp-dim); }
            .tp-power-foot { display: flex; align-items: center; gap: 16px; height: 42px; padding: 0 14px; flex-shrink: 0; border-top: 1px solid var(--tp-line); font-size: 12px; color: var(--tp-dim); white-space: nowrap; overflow: hidden; }
            .tp-power-foot > span:not(.tp-keys) { display: inline-flex; align-items: center; gap: 7px; }
            .tp-power-foot .tp-power-esc { margin-inline-start: auto; }
            .tp-power-foot kbd { min-width: 22px; height: 21px; padding-inline: 6px; font-size: 11px; }
            @media (max-width: 560px) { .tp-power-song, .tp-power-esc { display: none !important; } }
            @media (max-height: 480px) { .tp-power { padding-top: 16px; } }

            /* The shortcuts, over the whole panel */
            .tp-guide {
                position: absolute;
                inset: 0;
                z-index: 5;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                border-radius: inherit;
                background: var(--tp-bg);
                color: var(--tp-ink);
                user-select: none;
                isolation: isolate;
                container-type: size;
                animation: tp-guide-in 0.25s ease;
            }
            .tp-guide::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--tp-bg), #17181c; }
            @keyframes tp-guide-in { from { opacity: 0; } }
            .tp-guide-body { flex: 1; min-height: 0; overflow-y: auto; padding: 30px 18px 12px; display: flex; flex-direction: column; align-items: center; text-align: center; }
            .tp-guide-mark {
                width: 76px;
                height: 76px;
                flex-shrink: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 22px;
                background: var(--tp-cut);
                color: var(--tp-on-cut);
                box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35), inset 0 -3px 0 rgba(0, 0, 0, 0.14);
                animation: tp-guide-mark 0.6s cubic-bezier(0.2, 1.5, 0.4, 1) backwards;
            }
            .tp-guide-mark svg { width: 46px; height: 46px; }
            @keyframes tp-guide-mark { from { opacity: 0; transform: scale(0.5) rotate(-24deg); } }
            .tp-guide-title { margin-top: 16px; font-size: 27px; font-weight: 700; line-height: 1.1; letter-spacing: -0.04em; }
            .tp-guide-text { margin-top: 6px; max-width: 320px; font-size: 13.5px; line-height: 1.4; color: var(--tp-dim); }
            .tp-guide-rows { width: 100%; margin-top: 20px; display: flex; flex-direction: column; gap: 4px; }
            .tp-guide-rows > div {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 14px;
                min-height: 42px;
                box-sizing: border-box;
                padding: 7px 8px 7px 13px;
                border-radius: 11px;
                background: var(--tp-card, var(--tp-row));
                font-size: 13px;
                font-weight: 600;
                line-height: 1.3;
                text-align: start;
                animation: tp-guide-row 0.35s cubic-bezier(0.2, 1, 0.3, 1) backwards;
                animation-delay: calc(var(--n) * 45ms + 140ms);
            }
            @keyframes tp-guide-row { from { opacity: 0; transform: translateY(8px); } }
            .tp-guide-again .tp-guide-mark { display: none; }
            .tp-guide-again .tp-guide-body { padding: 18px 14px 10px; align-items: stretch; text-align: start; }
            .tp-guide-again .tp-guide-title { margin: 0 4px; font-size: 21px; }
            .tp-guide-again .tp-guide-rows { margin-top: 12px; gap: 3px; }
            .tp-guide-again .tp-guide-rows > div { min-height: 36px; padding-block: 4px; font-size: 12.5px; flex-shrink: 0; animation: none; }
            .tp-guide-note { margin-top: 12px; font-size: 12px; color: var(--tp-dim); }
            .tp-guide-end { padding: 8px 14px 19px; flex-shrink: 0; }
            .tp-guide-end .tp-btn { position: relative; width: 100%; height: 46px; justify-content: center; border-radius: 12px; font-size: 15px; font-weight: 700; }
            .tp-guide-end .tp-btn:active:not(:disabled) { transform: none; scale: none; }
            .tp-guide-end .tp-btn:focus-visible { outline: 2px solid var(--tp-ink); outline-offset: 2px; }
            @container (max-height: 540px) {
                .tp-guide-body { padding-top: 18px; }
                .tp-guide-mark { width: 52px; height: 52px; border-radius: 15px; }
                .tp-guide-mark svg { width: 32px; height: 32px; }
                .tp-guide-title { margin-top: 10px; font-size: 21px; }
                .tp-guide-rows { margin-top: 13px; }
            }

            /* What is new: a small head, then one block for each version */
            .tp-news-head { display: flex; align-items: center; gap: 13px; padding: 20px 20px 14px; flex-shrink: 0; }
            .tp-news-head .tp-guide-mark { width: 48px; height: 48px; border-radius: 14px; }
            .tp-news-head .tp-guide-mark svg { width: 30px; height: 30px; }
            .tp-news-head > div { min-width: 0; }
            .tp-news-head .tp-guide-title { margin: 0; font-size: 24px; }
            .tp-news-head .tp-guide-text { margin-top: 3px; font-size: 13px; }
            .tp-news-body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 14px 8px; outline: none; }
            .tp-news-body:focus-visible { box-shadow: inset 0 0 0 2px var(--tp-ink); }
            .tp-news-body section + section { margin-top: 18px; }
            .tp-news-body h3 { display: flex; align-items: baseline; gap: 8px; margin: 0 6px 7px; font-size: 15px; font-weight: 700; }
            .tp-news-body h3 small { font-size: 12px; font-weight: 500; color: var(--tp-dim); }
            .tp-news-body ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
            .tp-news-body li { display: flex; gap: 12px; padding: 11px 13px; border-radius: 11px; background: var(--tp-card, var(--tp-row)); }
            .tp-news-body li > span { flex-shrink: 0; margin-top: 1px; }
            .tp-news-body li svg { width: 17px; height: 17px; }
            .tp-news-body li > div { min-width: 0; }
            .tp-news-body b { display: block; font-size: 13.5px; font-weight: 700; line-height: 18px; }
            .tp-news-body p { margin: 2px 0 0; font-size: 12.5px; line-height: 1.4; color: var(--tp-dim); }
            @container (max-height: 420px) {
                .tp-news-head { padding: 13px 16px 9px; }
                .tp-news-head .tp-guide-mark { width: 38px; height: 38px; border-radius: 11px; }
                .tp-news-head .tp-guide-mark svg { width: 24px; height: 24px; }
                .tp-news-head .tp-guide-title { font-size: 19px; }
            }

            /* Tracks that are in a playlist more than once */
            .tp-copies .tps-strip { content-visibility: auto; contain-intrinsic-size: auto 54px; background: var(--tp-card, var(--tp-row)); }
            .tp-copies .tps-strip:hover:not([aria-disabled="true"]) { background: var(--tp-card-hover, var(--tp-row-hover)); }
            .tp-copies > .tp-setting-desc { margin: 0; padding: 2px 18px 8px; flex-shrink: 0; }
            .tp-panel:not(.tps) .tp-copies > .tp-setting-desc { padding-top: 9px; }
            /* One playlist on its own */
            .tp-back {
                width: 30px;
                height: 30px;
                padding: 0;
                flex-shrink: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 0;
                border-radius: 9px;
                background: var(--tp-row);
                color: var(--tp-ink);
                cursor: pointer;
            }
            .tp-back:hover { background: var(--tp-row-hover); }
            .tp-back svg { rotate: 90deg; }
            .tp-copies-more svg { rotate: -90deg; }
            .tps .tp-copies-one .tp-header { display: flex; align-items: center; gap: 12px; }
            .tps .tp-copies-one .tp-header .tp-title { font-size: 21px; }
            .tp-copies-one .tp-title-wrap { flex: 1; min-width: 0; }
            .tp-copies-more { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 12px; color: var(--tp-dim); }
            .tp-copies-more > :first-child { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-copies-tick { margin: -8px; padding: 8px; border: 0; background: none; color: inherit; display: inline-flex; cursor: pointer; }
            .tp-copies-tick:disabled { cursor: default; }

            .tp-copies-locked { display: inline-flex; opacity: 0.8; }
            .tp-copies-closed { display: flex; align-items: center; gap: 7px; padding: 14px 4px 5px; font-size: 13px; font-weight: 700; }
            /* Others use these too: without color until it is allowed */
            .tp-crowd { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 10px; padding: 7px 4px; border: 0; background: none; color: var(--tp-ink); font: inherit; text-align: start; cursor: pointer; }
            .tp-crowd:first-child { margin-top: 0; }
            .tp-crowd:disabled { cursor: default; }
            .tp-crowd:focus-visible { outline: 2px solid var(--tp-ink); outline-offset: -2px; border-radius: 9px; }
            .tp-crowd > span:first-child { min-width: 0; }
            .tp-crowd b { display: block; font-size: 13px; font-weight: 700; line-height: 1.3; }
            .tp-crowd small { display: block; margin-top: 1px; font-size: 11.5px; line-height: 1.3; color: var(--tp-dim); }
            .tp-copies .tp-held { filter: grayscale(1); opacity: 0.55; }
            .tp-copies-closed svg { width: 14px; height: 14px; }

            /* All playlists */
            .tp-lists-tools { position: relative; z-index: 6; display: flex; gap: 6px; padding: 2px 14px 8px; flex-shrink: 0; }
            .tp-panel:not(.tps) .tp-lists-tools { padding: 9px 8px 7px; }
            .tp-lists-tools .tp-search-box { flex: 1; min-width: 0; }
            .tp-tool {
                height: 34px;
                min-width: 36px;
                box-sizing: border-box;
                padding: 0 10px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                border: 0;
                border-radius: 9px;
                background: var(--tp-row);
                color: var(--tp-ink);
                font: inherit;
                font-size: 12.5px;
                font-weight: 700;
                cursor: pointer;
            }
            .tp-tool:hover { background: var(--tp-row-hover); }
            .tp-tool[aria-pressed="true"] { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-pl {
                position: relative;
                border-radius: 13px;
                background: var(--tp-card, var(--tp-row));
                cursor: pointer;
                user-select: none;
                transition: background 0.15s ease;
            }
            .tp-pl:hover { background: var(--tp-card-hover, var(--tp-row-hover)); }
            .tp-pl-art { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; background: var(--tp-field); color: var(--tp-dim); }
            .tp-pl-liked { background: linear-gradient(135deg, #4b12ff, #8e8ee5); color: #ffffff; }
            .tp-pl-art > span:first-child svg { width: 38%; height: 38%; min-width: 16px; min-height: 16px; }
            .tp-pl-art > span:first-child { width: 100%; height: 100%; }
            .tp-pl-info:empty { display: none; }
            .tp-pl-list .tp-pl-liked ~ .tp-pl-name { grid-row: span 2; align-self: center; }
            .tp-pl-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .tp-pl-name { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-pl-info { display: flex; align-items: center; gap: 8px; min-height: 18px; font-size: 11.5px; font-variant-numeric: tabular-nums; color: var(--tp-dim); }
            .tp-pl-info > span { display: inline-flex; align-items: center; gap: 4px; }
            .tp-pl-info svg { width: 11px; height: 11px; }
            .tp-panel .tp-pl-info { min-width: 0; overflow: hidden; white-space: nowrap; }
            .tp-pl-info > :not(.tp-pl-fact) { flex-shrink: 0; }
            .tp-pl-fact { min-width: 0; }
            .tp-pl-fact:last-child { flex-shrink: 4; }
            .tp-pl-fact > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
            .tp-row-fact { display: block; margin-top: 1px; font-size: 11.5px; font-weight: 500; opacity: 0.68; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-menu-more { margin-top: 6px; }
            .tp-pl-info button { display: inline-flex; align-items: center; gap: 4px; height: 18px; padding: 0 6px; border: 0; border-radius: 6px; background: color-mix(in srgb, var(--tp-ink) 14%, transparent); color: var(--tp-ink); font: inherit; font-weight: 700; cursor: pointer; }
            .tp-pl-info button:hover { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-pl .tp-lock { margin: 0; width: 28px; height: 26px; }
            .tp-pl .tp-lock-on, .tp-pl .tp-lock-on:hover { background: var(--tp-cut); color: var(--tp-on-cut); }

            .tp-pl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 6px; }
            .tp-panel:not(.tps) .tp-pl-grid { grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); }
            .tp-pl-grid .tp-pl { display: flex; flex-direction: column; min-width: 0; padding: 7px 7px 8px; }
            .tp-pl-grid .tp-pl-art { aspect-ratio: 1; border-radius: 8px; }
            .tp-pl-grid .tp-pl-name { margin: 7px 2px 1px; font-size: 12.5px; }
            .tp-pl-grid .tp-pl-info { margin: 0 2px; }
            /* On the cover, so it needs a ground of its own. */
            .tp-pl-grid .tp-lock { position: absolute; z-index: 2; top: 12px; inset-inline-end: 12px; }
            .tp-pl-grid .tp-lock:not(.tp-lock-on) { background: rgba(0, 0, 0, 0.62); color: #ffffff; opacity: 0; transition: opacity 0.15s ease; }
            .tp-pl-grid .tp-pl:hover .tp-lock, .tp-pl-grid .tp-pl:focus-visible .tp-lock { opacity: 1; }
            .tp-pl-grid .tp-lock:not(.tp-lock-on) svg { opacity: 1; }

            .tp-pl-list { display: flex; flex-direction: column; gap: 4px; }
            .tp-pl-list .tp-pl { display: grid; grid-template-columns: 38px minmax(0, 1fr) auto; column-gap: 10px; align-items: center; padding: 6px 9px 6px 6px; }
            .tp-pl-list .tp-pl-art { grid-row: span 2; width: 38px; height: 38px; border-radius: 8px; }
            .tp-pl-list .tp-pl-name { align-self: end; font-size: 13px; }
            .tp-pl-list .tp-pl-info { grid-area: 2 / 2; align-self: start; }
            .tp-pl-list .tp-lock { grid-area: 1 / 3 / span 2; }

            /* What happens to each copy */
            .tp-fates { display: flex; gap: 5px; min-width: 0; }
            .tp-fate {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                min-width: 0;
                height: 20px;
                box-sizing: border-box;
                padding: 0 8px 0 6px;
                border-radius: 6px;
                box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--tp-ink) 34%, transparent);
                font-size: 11.5px;
                font-weight: 700;
                white-space: nowrap;
            }
            .tp-fate:first-child { flex-shrink: 0; }
            .tp-fate svg { width: 11px; height: 11px; }
            .tp-fate bdi { overflow: hidden; text-overflow: ellipsis; font-weight: 500; font-variant-numeric: tabular-nums; }
            .tp-fate-goes { background: var(--tp-cut); box-shadow: none; color: var(--tp-on-cut); }
            .tp-copy-artist { margin-inline: 6px; font-weight: 500; opacity: 0.72; }
            .tp-copies-done { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 18px 2px; flex-shrink: 0; font-size: 13.5px; }

            /* History */
            .tp-search-wrap { padding: 8px 8px 2px; flex-shrink: 0; }
            .tp-search-box {
                display: flex;
                align-items: center;
                gap: 8px;
                height: 34px;
                padding: 0 6px 0 11px;
                border-radius: 9px;
                border: 1px solid var(--tp-line);
                background: var(--tp-field);
                color: var(--tp-dim);
            }
            .tp-search-box:focus-within { border-color: color-mix(in srgb, var(--tp-ink) 38%, transparent); }
            .tp-search-input {
                flex: 1;
                min-width: 0;
                border: 0;
                padding: 0;
                background: transparent;
                color: var(--tp-ink);
                font: inherit;
                font-size: 13px;
                outline: none;
            }
            .tp-search-input::placeholder { color: var(--tp-dim); }
            .tp-history-card {
                display: flex;
                flex-direction: column;
                gap: 8px;
                padding: 8px;
                border-radius: 9px;
                border: 1px solid var(--tp-row-line);
                background: var(--tp-row);
                flex-shrink: 0;
            }
            .tp-history-top { display: flex; align-items: center; gap: 9px; }
            /* In a narrow panel the name of the track needs the room more than the word does. */
            .tp-history-card { container-type: inline-size; }
            @container (max-width: 299px) {
                .tp-undo-word { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
            }
            .tp-history-tags { display: flex; flex-wrap: wrap; gap: 4px; }
            .tp-panel .tp-history-card .tp-history-tags .tp-pill-filter { background: color-mix(in srgb, var(--tp-ink) 14%, transparent); box-shadow: none; color: var(--tp-ink); }
            .tp-empty {
                margin: auto;
                padding: 16px 28px;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 12px;
                text-align: center;
                font-size: 14px;
                font-weight: 600;
                line-height: 1.4;
                overflow-wrap: anywhere;
            }
            .tp-empty-icon {
                width: 76px;
                height: 76px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 22px;
                background: var(--tp-field);
                border: 1px solid var(--tp-line);
                color: var(--tp-dim);
            }
            .tps .tp-empty-icon { border: 0; background: var(--tp-deep); box-shadow: var(--tp-well); color: var(--tp-ink); }

            /* Protected playlists */
            .tp-lock {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 24px;
                height: 21px;
                margin-block: -3px;
                padding: 0;
                flex-shrink: 0;
                border: 0;
                border-radius: 7px;
                background: transparent;
                color: var(--tp-ink);
                cursor: pointer;
            }
            .tp-lock svg { opacity: 0.5; }
            .tp-lock:hover { background: var(--tp-hover); }
            .tp-lock:hover svg, .tp-lock-on svg { opacity: 1; }
            .tp-lock-on { background: color-mix(in srgb, var(--tp-ink) 16%, transparent); }
            [aria-disabled="true"] .tp-lock { pointer-events: none; }
            [aria-disabled="true"] .tp-lock:not(.tp-lock-on) { visibility: hidden; }

            /* The question before a locked playlist is ticked */
            .tp-ask {
                display: flex;
                align-items: center;
                gap: 6px;
                min-width: 0;
                margin-block: -4px -5px;
                font-size: 12.5px;
                font-weight: 600;
                line-height: 1.25;
                cursor: default;
                animation: tps-appear 0.18s ease;
            }
            @keyframes tps-appear { from { opacity: 0; } }
            .tp-ask > span { flex: 1; min-width: 0; }
            .tp-ask button {
                flex-shrink: 0;
                height: 25px;
                padding: 0 11px;
                border: 0;
                border-radius: 7px;
                background: color-mix(in srgb, var(--tp-ink) 16%, transparent);
                color: var(--tp-ink);
                font-size: 12.5px;
                font-weight: 700;
                cursor: pointer;
            }
            .tp-ask button:hover { background: color-mix(in srgb, var(--tp-ink) 26%, transparent); }
            .tp-ask .tp-ask-yes, .tp-ask .tp-ask-yes:hover { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tps .tp-ask { margin-block: -3px -4px; }
            .tps .tp-ask button { height: 22px; }
            .tp-row > .tp-ask { flex: 1; margin-block: 0; }
            .tp-row .tp-row-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

            /* Artwork opens its page */
            .tp-open { position: relative; display: inline-flex; flex-shrink: 0; cursor: pointer; }
            .tp-open-hint {
                position: absolute;
                inset: var(--pad, 0px);
                z-index: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: var(--round, 5px);
                background: rgba(0, 0, 0, 0.58);
                color: #ffffff;
                opacity: 0;
                transition: opacity 0.12s ease;
            }
            .tp-open:hover > .tp-open-hint, .tp-open:focus-visible > .tp-open-hint { opacity: 1; }
            .tp-link { cursor: pointer; }
            .tp-link:hover { text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
            .tp-setting-desc { margin: -3px 0 9px; font-size: 12.5px; line-height: 1.45; color: var(--tp-dim); }

            /* Statistics */
            .tp-stats .tp-section-label { margin: 16px 4px 2px; }
            .tp-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; padding: 2px 4px 4px; }
            .tp-hero-total { flex-shrink: 0; font-size: 13.5px; font-weight: 700; }
            .tp-hero-total b { display: block; margin-inline-start: -0.04em; font-size: 76px; line-height: 0.92; letter-spacing: -0.065em; padding-inline-end: 0.06em; padding-bottom: 5px; font-variant-numeric: tabular-nums; }
            .tp-hero-long b { font-size: 52px; }
            .tp-hero-parts { flex: 1; min-width: 0; max-width: 190px; display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; line-height: 1.25; }
            .tp-hero-parts span { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; animation: tp-guide-row 0.4s cubic-bezier(0.2, 1, 0.3, 1) calc(var(--n) * 70ms + 200ms) backwards; }
            .tp-hero-parts b { font-size: 15px; font-variant-numeric: tabular-nums; }
            .tp-tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
            .tp-tiles > div { min-width: 0; padding: 10px 11px; border-radius: 10px; background: var(--tp-row); font-size: 11.5px; line-height: 1.3; color: var(--tp-dim); text-align: start; overflow-wrap: anywhere; }
            .tp-tiles b { white-space: nowrap; display: block; font-size: 21px; line-height: 1.2; letter-spacing: -0.02em; color: var(--tp-ink); font-variant-numeric: tabular-nums; }
            .tp-tiles.tp-tiles-long b { font-size: 16.5px; line-height: 25px; }
            .tp-index { container-type: inline-size; }
            @container (max-width: 280px) {
                .tp-tiles > div { padding-inline: 6px; font-size: 10.5px; letter-spacing: -0.02em; }
                .tp-tiles b { font-size: 17px; }
            }
            .tp-days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
            .tp-days > * { height: 15px; padding: 0; border: 0; border-radius: 4px; background: var(--tp-deep); box-shadow: var(--tp-groove); }
            .tp-days button { cursor: pointer; transition: scale 0.16s cubic-bezier(0.2, 1.6, 0.4, 1), filter 0.15s ease; }
            .tp-days button:hover { scale: 1.08 1.2; filter: brightness(1.25); }
            .tp-days button:active { scale: 0.95; }
            .tp-days .tp-day-on { background: color-mix(in srgb, var(--tp-cut) var(--much), transparent); box-shadow: none; animation: tp-day-in 0.4s cubic-bezier(0.2, 1.5, 0.4, 1) calc(var(--n) * 14ms) backwards; }
            .tp-days button:last-child { outline: 1.5px solid color-mix(in srgb, var(--tp-ink) 45%, transparent); outline-offset: 1.5px; }
            .tp-days button[aria-pressed="true"], .tp-days button:focus-visible { outline: 2px solid var(--tp-ink); outline-offset: 1.5px; }
            .tp-stats .tp-top-label { display: flex; align-items: center; gap: 8px; min-height: 26px; }
            .tp-top-label b { margin-inline-start: auto; font-size: 15px; font-variant-numeric: tabular-nums; }
            .tp-top-label .tp-icon-btn { width: 26px; height: 26px; margin-inline-end: -4px; }
            .tp-top-list { min-height: 200px; }
            .tp-top-list .tp-rank { animation: tp-guide-row 0.3s cubic-bezier(0.2, 1, 0.3, 1) calc(min(var(--row), 6) * 35ms) backwards; }
            .tp-top-note { padding: 8px 4px; font-size: 12.5px; line-height: 1.4; color: var(--tp-dim); }
            @keyframes tp-day-in { from { opacity: 0; transform: scale(0.4); } }
            .tp-panel .tp-rank { background: var(--tp-card, var(--tp-row)); }
            .tp-rank .tps-lit::after { animation: tp-lit-in 0.36s cubic-bezier(0.2, 1.6, 0.4, 1) calc(var(--n) * 24ms + var(--late, 80ms)) backwards; }
            @keyframes tp-lit-in { from { opacity: 0; transform: scale(0.3); } }
            .tp-top-liked .tps-pic { background: linear-gradient(135deg, #4b12ff, #8e8ee5); color: #ffffff; }
            .tp-cover-icon { display: flex; align-items: center; justify-content: center; color: var(--tp-dim); }
            /* The list looks have no grooves. */
            .tp-panel:not(.tps) .tp-stats, .tp-panel:not(.tps) .tp-give { --tp-deep: color-mix(in srgb, var(--tp-ink) 9%, transparent); --tp-groove: none; }
            .tp-skin-native { --tp-card: color-mix(in srgb, var(--tp-ink) 6%, transparent); --tp-card-hover: color-mix(in srgb, var(--tp-ink) 11%, transparent); }
            .tp-skin-native :is(.tp-setting, .tp-select-button, .tp-about, .tp-feedback, .tp-tool:not([aria-pressed="true"]), .tp-tiles > div) { background: var(--tp-card); }
            .tp-skin-native :is(button.tp-setting, .tp-select-button, .tp-tool:not([aria-pressed="true"])):hover { background: var(--tp-card-hover); }
            .tp-panel:not(.tps) .tp-hero-total b { font-size: 54px; }
            .tp-panel:not(.tps) .tp-hero-long b { font-size: 40px; }
            .tp-panel:not(.tps) .tp-stats .tp-scroll { padding-top: 12px; padding-bottom: 12px; }

            .tp-ask-support { margin-inline-start: auto; }

            /* Duplicates: all done */
            .tp-cleared { margin: auto; padding: 18px 12px; display: flex; flex-direction: column; align-items: center; text-align: center; }
            .tp-cleared-mark { position: relative; width: 76px; height: 76px; margin-bottom: 20px; }
            .tp-cleared-mark > span { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; border-radius: 22px; background: var(--tp-cut); color: var(--tp-on-cut); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35), inset 0 -3px 0 rgba(0, 0, 0, 0.14); animation: tp-cleared-pop 0.5s cubic-bezier(0.2, 1.7, 0.4, 1) backwards; }
            .tp-cleared-mark svg { width: 44px; height: 44px; }
            .tp-cleared-mark path { stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; animation: tp-cleared-draw 0.4s cubic-bezier(0.5, 0, 0.2, 1) 0.22s backwards; }
            .tp-cleared-mark i { position: absolute; left: calc(50% - 7px); top: calc(50% - 4px); width: 14px; height: 8px; border-radius: 3px; background: var(--tp-cut); opacity: 0; rotate: var(--turn); animation: tp-cleared-burst 0.75s cubic-bezier(0.1, 0.8, 0.3, 1) 0.12s; }
            @keyframes tp-cleared-pop { from { opacity: 0; transform: scale(0.4) rotate(-14deg); } }
            @keyframes tp-cleared-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
            @keyframes tp-cleared-burst { from { opacity: 1; transform: translateX(26px); } 55% { opacity: 1; } to { opacity: 0; transform: translateX(calc(54px + 12px * var(--far))) scale(0.4); } }
            .tp-cleared-count { font-size: 64px; line-height: 0.95; letter-spacing: -0.06em; font-variant-numeric: tabular-nums; }
            .tp-cleared-text { margin-top: 6px; font-size: 16px; font-weight: 700; }
            .tp-cleared-note { margin-top: 4px; font-size: 13px; line-height: 1.4; color: var(--tp-dim); overflow-wrap: anywhere; }
            .tp-cleared-end { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 20px; }
            .tp-cleared-count, .tp-cleared-text, .tp-cleared-note, .tp-cleared-end { animation: tp-guide-row 0.45s cubic-bezier(0.2, 1, 0.3, 1) 0.25s backwards; }
            .tp-panel:not(.tps) .tp-cleared { padding: 8px; }
            .tp-panel:not(.tps) .tp-cleared-mark { width: 56px; height: 56px; margin-bottom: 14px; }
            .tp-panel:not(.tps) .tp-cleared-mark > span { border-radius: 16px; }
            .tp-panel:not(.tps) .tp-cleared-mark svg { width: 32px; height: 32px; }
            .tp-panel:not(.tps) .tp-cleared-count { font-size: 46px; }
            .tp-panel:not(.tps) .tp-cleared-end { margin-top: 14px; }
            .tp-sure > span { flex: 1; font-size: 13px; font-weight: 700; line-height: 1.3; }
            .tp-sure { width: 100%; animation: tp-info-in 0.18s ease; }

            /* Support screen: the panel's own parts, lit up one after another */
            .tp-give:focus { outline: none; }
            .tp-give .tps-strip { cursor: default; }
            .tp-give-bar { display: flex; align-items: center; justify-content: space-between; padding: 12px 12px 6px 18px; flex-shrink: 0; cursor: grab; }
            .tp-give-bar .tps-mark { cursor: inherit; }
            .tp-give-body { flex: 1; min-height: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: center; padding: 0 14px; }
            .tp-give .tp-hero-total b { font-size: 80px; }
            .tp-give .tp-hero-long b { font-size: 62px; }
            .tp-give-span { margin-inline: 12px auto; font-size: 13.5px; font-weight: 700; }
            .tp-give-heat { margin-top: 14px; animation: tp-guide-row 0.45s cubic-bezier(0.2, 1, 0.3, 1) 0.3s backwards; }
            .tp-give-heat .tp-days > * { height: 11px; }
            .tp-give-heat .tp-day-on { animation-delay: calc(var(--n) * 22ms + 450ms); }
            .tp-give-week .tp-days > * { height: 34px; border-radius: 8px; }
            .tp-give-week .tp-day-on { animation-delay: calc(var(--n) * 80ms + 450ms); }
            .tp-give-names { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; margin-top: 5px; font-size: 11.5px; text-align: center; color: var(--tp-dim); }
            .tp-give-top { margin-top: 12px; }
            .tp-give .tp-rank { --late: 500ms; animation: tp-guide-row 0.45s cubic-bezier(0.2, 1, 0.3, 1) calc(var(--row) * 90ms + 350ms) backwards; }
            .tp-give-ask { padding: 14px 18px 4px; flex-shrink: 0; animation: tp-guide-row 0.5s cubic-bezier(0.2, 1, 0.3, 1) 0.9s backwards; }
            .tp-give-title { font-size: 22px; font-weight: 700; line-height: 1.1; letter-spacing: -0.035em; }
            .tp-give-text { margin-top: 5px; font-size: 13.5px; line-height: 1.4; color: var(--tp-dim); }
            .tp-give-dock { padding: 10px 14px 14px; flex-shrink: 0; }
            .tp-give-slot { height: 56px; padding: 5px; border-radius: 14px; background: var(--tp-deep); box-shadow: var(--tp-groove); }
            /* It starts as the key of the slider with a cup on it, pulls back a little,
               stretches over the groove and lets the words out. */
            .tp-give-go { position: relative; isolation: isolate; overflow: hidden; width: 100%; height: calc(100% - 3px); margin-top: -1px; padding: 0; display: flex; align-items: center; justify-content: center; border: 0; border-radius: 10px; background: linear-gradient(color-mix(in srgb, var(--tp-cut) 90%, #ffffff), var(--tp-cut) 55%); color: color-mix(in srgb, var(--tp-on-cut) 90%, var(--tp-cut)); font: inherit; font-size: 15.5px; font-weight: 700; letter-spacing: 0.005em; text-shadow: 0 1px 0 color-mix(in srgb, var(--tp-cut) 68%, #ffffff); cursor: pointer; animation: tp-give-key 0.38s cubic-bezier(0.2, 1.7, 0.4, 1) 0.8s backwards, tp-give-grow 0.72s 1.25s backwards; }
            @keyframes tp-give-key { from { opacity: 0; scale: 0.5; transform-origin: 28px 50%; } to { transform-origin: 28px 50%; } }
            @keyframes tp-give-grow {
                from { width: 56px; animation-timing-function: ease-out; }
                22% { width: 46px; animation-timing-function: cubic-bezier(0.5, 0, 0.1, 1); }
                to { width: 100%; }
            }
            .tp-give-word { display: grid; grid-template-columns: 1fr; animation: tp-give-word 0.5s cubic-bezier(0.4, 0, 0.1, 1) 1.42s backwards; }
            .tp-give-word > span { min-width: 0; overflow: hidden; padding: 4px 0 4px 10px; white-space: nowrap; animation: tp-give-ink 0.55s ease 1.5s backwards; }
            @keyframes tp-give-word { from { grid-template-columns: 0fr; } }
            @keyframes tp-give-ink { from { opacity: 0; filter: blur(5px); padding-inline: 0; } }
            .tp-give-go::after { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(105deg, transparent 38%, rgba(255, 255, 255, 0.5) 50%, transparent 62%); transform: translateX(-100%); animation: tp-give-shine 0.8s ease-in-out 1.95s; }
            @keyframes tp-give-shine { to { transform: translateX(100%); } }
            /* Steam, once when it opens and as long as the pointer is on it */
            .tp-give-go svg path:last-child { animation: tp-give-steam 1.1s ease-in-out 1.95s 2; }
            .tp-give-go:hover svg path:last-child { animation: tp-give-steam 1.1s ease-in-out infinite; }
            @keyframes tp-give-steam { 0% { opacity: 0; transform: translateY(1.5px); } 45% { opacity: 1; } 100% { opacity: 0; transform: translateY(-1.5px); } }
            /* The same yellow as the coffee button in the bar */
            .tp-give-go::before { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(#ffe545, #fbd000); clip-path: circle(0 at 32% 50%); transition: clip-path 0.45s cubic-bezier(0.3, 0.8, 0.3, 1); }
            .tp-give-go:hover, .tp-give-go:focus-visible { color: #2b1206; text-shadow: 0 1px 0 #fff3a0; }
            .tp-give .tp-give-go:hover, .tp-give .tp-give-go:focus-visible { --side: #a98600; }
            .tp-give-go:hover::before, .tp-give-go:focus-visible::before { clip-path: circle(130% at 32% 50%); }
            .tp-give-go:focus-visible { outline: 2px solid var(--tp-ink); outline-offset: 2px; }
            .tp-give-go svg { display: block; width: 21px; height: 21px; transition: transform 0.32s cubic-bezier(0.2, 1.8, 0.4, 1); }
            .tp-give-go:hover svg { transform: rotate(-9deg) scale(1.12); }
            @container (max-height: 530px) {
                .tp-give .tp-hero-total b { font-size: 60px; }
                .tp-give .tp-hero-long b { font-size: 44px; }
                .tp-give-top, .tp-give-heat { margin-top: 12px; }
                .tp-give-week .tp-days > * { height: 26px; }
                .tp-give .tp-rank:nth-child(3) { display: none; }
                .tp-give-title { font-size: 18px; }
            }
            @container (max-height: 440px) {
                .tp-give-bar { padding-top: 8px; padding-bottom: 0; }
                .tp-give-top { display: none; }
                .tp-give-heat .tp-days > * { height: 9px; }
                .tp-give-week .tp-days > * { height: 28px; }
                .tp-give-ask { padding-top: 8px; }
                .tp-give-title { font-size: 16px; }
                .tp-give-text { font-size: 12px; }
                .tp-give-slot { height: 46px; padding: 4px; }
                .tp-give-dock { padding: 7px 12px 12px; }
            }
            @media (prefers-reduced-motion: reduce) {
                .tp-give *, .tp-give-go::after, .tp-top-list .tp-rank, .tp-cleared *, .tp-days > *, .tp-hero-parts span, .tp-rank .tps-lit::after { animation: none !important; }
            }

            .tps-support {
                position: relative;
                isolation: isolate;
                overflow: hidden;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                height: 28px;
                padding: 0 7px;
                border: 0;
                border-radius: 9px;
                background: var(--tp-deep);
                box-shadow: var(--tp-groove);
                color: var(--tp-ink);
                font-size: 12.5px;
                font-weight: 700;
                white-space: nowrap;
                cursor: pointer;
                transition: color 0.22s ease, box-shadow 0.22s ease, transform 0.22s cubic-bezier(0.2, 1.4, 0.4, 1);
            }
            /* The yellow spreads out from the cup. */
            .tps-support::before {
                content: "";
                position: absolute;
                inset: 0;
                z-index: -1;
                border-radius: inherit;
                background: linear-gradient(#ffe545, #fbd000);
                box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
                clip-path: circle(0 at 50% 50%);
                transition: clip-path 0.36s cubic-bezier(0.3, 0.8, 0.3, 1);
            }
            .tps-support svg { width: 15px; height: 15px; color: var(--tpa-cup, #ffdd00); transition: color 0.22s ease, transform 0.32s cubic-bezier(0.2, 1.8, 0.4, 1); }
            .tps-support:hover, .tps-support:focus-visible { color: #2b1206; box-shadow: 0 3px 9px rgba(0, 0, 0, 0.32); transform: translateY(-1px); }
            .tps-support:hover::before, .tps-support:focus-visible::before { clip-path: circle(150% at 50% 50%); }
            .tps-support:hover svg, .tps-support:focus-visible svg { color: #2b1206; transform: rotate(-9deg) scale(1.1); }
            .tps-support:active { transform: scale(0.97); }
            .tps-support-slot { display: inline-flex; margin-inline: 12px auto; }

            /* Easter egg: real V0 Visualizer cards, in the panel's own look */
            .tp-brand, .tps-mark { cursor: pointer; }
            /* The logo comes loose under the pointer: there is something behind it. */
            .tp-brand:hover, .tps-mark:hover { animation: tp-loose 0.7s ease-in-out infinite; }
            @keyframes tp-loose { 25% { transform: rotate(-9deg); } 75% { transform: rotate(9deg); } }
            .tp-egg {
                position: absolute;
                inset: 0;
                z-index: 5;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                border-radius: inherit;
                background: var(--tp-bg);
                color: var(--tp-ink);
                container-type: size;
                user-select: none;
                isolation: isolate;
                animation: tp-egg-open 0.5s cubic-bezier(0.5, 0, 0.2, 1);
            }
            /* The glass look is see-through, and the panel is still behind this. */
            .tp-egg::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--tp-bg), #17181c; }
            @keyframes tp-egg-open { from { clip-path: circle(0 at 32px 30px); } to { clip-path: circle(150% at 32px 30px); } }
            .tp-egg-top { display: flex; align-items: center; gap: 9px; padding: 12px 12px 0 16px; flex-shrink: 0; font-size: 15px; font-weight: 700; letter-spacing: -0.01em; cursor: grab; }
            .tp-egg-top > span svg { width: 30px; height: 30px; }
            .tp-egg-top .tp-icon-btn { width: 32px; height: 30px; margin-inline-start: auto; color: var(--tp-ink); }
            .tp-egg-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 18px 14px; flex-shrink: 0; }
            .tp-egg-head > div { min-width: 0; }
            .tp-egg-name { font-size: 27px; font-weight: 700; line-height: 1.1; letter-spacing: -0.04em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: 1px; }
            .tp-egg-kind { margin-top: 3px; font-size: 14px; color: var(--tp-dim); }
            .tp-egg-number { font-size: 50px; font-weight: 700; line-height: 1; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; }
            .tp-egg-swap { animation: tp-egg-swap 0.26s cubic-bezier(0.2, 1, 0.4, 1); }
            @keyframes tp-egg-swap { from { opacity: 0; transform: translateY(7px); } }
            .tp-egg-stage {
                position: relative;
                flex: 1;
                min-height: 0;
                margin: 0 14px;
                overflow: hidden;
                border-radius: 16px;
                background: var(--tp-deep, rgba(0, 0, 0, 0.34));
                box-shadow: inset 0 2px 7px rgba(0, 0, 0, 0.45), 0 1px 0 rgba(255, 255, 255, 0.1);
                perspective: 1100px;
                cursor: grab;
                touch-action: none;
            }
            .tp-egg-stage:active { cursor: grabbing; }
            .tp-egg-card {
                position: absolute;
                left: 50%;
                top: 50%;
                width: var(--cw, 150px);
                aspect-ratio: 5 / 7;
                padding: 0;
                border: 0;
                background: none;
                color: #fffdf8;
                cursor: pointer;
                opacity: 0;
                transform-style: preserve-3d;
                will-change: transform, opacity;
            }
            .tp-panel .tp-egg-card:focus-visible { outline: none; }
            .tp-egg-card:focus-visible .tp-egg-face { box-shadow: 0 0 0 3px var(--tp-ink); }
            .tp-egg-turn { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform 0.55s cubic-bezier(0.3, 0.9, 0.3, 1); }
            .tp-egg-turned .tp-egg-turn { transform: rotateY(180deg); }
            .tp-egg-face {
                position: absolute;
                inset: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                overflow: hidden;
                border-radius: calc(var(--cw, 150px) * 0.05);
                background: #141114;
                backface-visibility: hidden;
                box-shadow: 0 8px 18px rgba(0, 0, 0, 0.38);
            }
            .tp-egg-face > svg, .tp-egg-face > span > svg { width: 46%; height: auto; }
            .tp-egg-face > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
            .tp-egg-back { transform: rotateY(180deg); }
            .tp-egg-shine {
                position: absolute;
                inset: 0;
                pointer-events: none;
                opacity: 0;
                transition: opacity 0.25s ease;
                mix-blend-mode: screen;
                background: radial-gradient(circle at var(--px, 50%) var(--py, 30%), rgba(255, 255, 255, 0.36), rgba(157, 226, 226, 0.14) 28%, rgba(249, 168, 212, 0.1) 46%, transparent 66%);
            }
            .tp-egg-stage:hover .tp-egg-front .tp-egg-shine { opacity: 1; }
            .tp-egg-pack {
                position: absolute;
                left: 50%;
                top: 50%;
                height: 84%;
                translate: -50% -50%;
                pointer-events: none;
                z-index: 300;
                opacity: 0;
            }
            .tp-egg-tear { animation: tp-egg-pack 1.15s ease both; }
            @keyframes tp-egg-pack {
                0% { transform: translateY(30%) scale(0.8); opacity: 0; }
                24% { transform: none; opacity: 1; }
                40% { transform: rotate(-3deg); }
                50% { transform: rotate(3deg); }
                60% { transform: rotate(-4deg); }
                70% { transform: none; opacity: 1; }
                100% { transform: translateY(75%); opacity: 0; }
            }
            .tp-egg-pips { display: flex; gap: 3px; padding: 11px 18px 0; flex-shrink: 0; }
            .tp-egg-pips button { position: relative; flex: 1; height: 15px; padding: 0; border: 0; border-radius: 4px; background: var(--tp-deep, rgba(0, 0, 0, 0.34)); box-shadow: var(--tp-groove, none); cursor: pointer; transition: background 0.2s ease; }
            .tp-egg-pips button:hover { background: color-mix(in srgb, var(--tp-ink) 35%, var(--tp-deep, #000000)); }
            .tp-egg-pips button[aria-current] { background: var(--tp-lit); box-shadow: none; }
            .tp-egg-dock { padding: 11px 14px 14px; flex-shrink: 0; }
            .tp-egg-link {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 9px;
                width: 100%;
                height: 52px;
                border: 5px solid var(--tp-deep, rgba(0, 0, 0, 0.34));
                border-radius: 14px;
                background: var(--tp-cut);
                background-clip: padding-box;
                color: var(--tp-on-cut);
                font-size: 16px;
                font-weight: 700;
                letter-spacing: -0.015em;
                cursor: pointer;
            }
            .tp-egg-link:hover { background-color: var(--tp-cut-hover); }
            @container (max-height: 440px) {
                .tp-egg-head { padding: 6px 18px 9px; }
                .tp-egg-name { font-size: 20px; }
                .tp-egg-kind { margin-top: 1px; font-size: 12.5px; }
                .tp-egg-number { font-size: 36px; }
                .tp-egg-pips { padding-top: 8px; }
                .tp-egg-pips button { height: 11px; }
                .tp-egg-dock { padding: 8px 14px 12px; }
                .tp-egg-link { height: 44px; font-size: 14.5px; }
            }
            @media (prefers-reduced-motion: reduce) {
                .tps-support, .tps-support::before, .tps-support svg { transition: none; }
                .tp-brand, .tps-mark, .tp-egg, .tp-egg-swap, .tps-slide-label b, .tps-slide::before, .tps-trail::after, .tps-close, .tps-close span { animation: none !important; }
                .tp-egg-pack { display: none; }
                .tp-egg-turn { transition: none; }
            }

            /* Settings */
            .tp-accents { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 5px; }
            .tp-accent {
                position: relative;
                height: 30px;
                padding: 0;
                border: 0;
                border-radius: 8px;
                background: var(--swatch);
                box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.24);
                color: var(--swatch-ink);
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: transform 0.18s cubic-bezier(0.2, 1.4, 0.4, 1);
            }
            .tp-accent:hover { transform: translateY(-2px); }
            .tp-accent[aria-checked="true"] { box-shadow: 0 0 0 2px var(--tp-ink); }
            .tp-settings-body { padding: 14px; gap: 18px; }
            .tp-section-label { font-size: 12px; font-weight: 700; color: var(--tp-dim); margin-bottom: 8px; }
            .tp-skin-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
            .tp-skin-card {
                display: flex;
                flex-direction: column;
                gap: 3px;
                padding: 6px 6px 9px;
                border-radius: 11px;
                border: 1px solid var(--tp-line);
                background: transparent;
                text-align: start;
                color: var(--tp-ink);
                cursor: pointer;
            }
            .tp-skin-card:hover { background: var(--tp-hover); }
            .tp-skin-card[aria-checked="true"] { border-color: var(--tp-ink); box-shadow: inset 0 0 0 1px var(--tp-ink); }
            /* The lower corner of a real panel, over one of the user's own covers. */
            .tp-skin-stage {
                position: relative;
                height: 96px;
                margin-bottom: 6px;
                border-radius: 7px;
                overflow: hidden;
                background: #3a3a3a;
                pointer-events: none;
            }
            .tp-skin-cover {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                object-fit: cover;
            }
            .tp-skin-mini {
                position: absolute;
                inset-block: -20px 13px;
                inset-inline: -20px 13px;
                display: flex;
                flex-direction: column;
                justify-content: flex-end;
                border: 1px solid var(--tp-edge);
                border-radius: var(--tp-radius);
                background: var(--tp-bg);
                color: var(--tp-ink);
                box-shadow: 0 3px 12px rgba(0, 0, 0, 0.55);
                overflow: hidden;
            }
            .tp-skin-mini.tp-skin-glass { backdrop-filter: blur(7px) saturate(180%); }
            .tp-skin-mini > * { zoom: 0.76; }
            .tp-skin-mini .tp-row { margin: 0 8px 8px 34px; padding: 6px 10px; }
            .tp-skin-mini .tp-footer { justify-content: flex-end; padding: 9px 10px; }
            .tp-skin-name { font-size: 13px; font-weight: 700; padding: 0 4px; }
            .tp-setting {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 10px 12px;
                border-radius: 10px;
                border: 0;
                background: var(--tp-row);
                color: var(--tp-ink);
                font-size: 13px;
                line-height: 1.35;
                text-align: start;
            }
            button.tp-setting { cursor: pointer; }
            .tp-setting + .tp-setting { margin-top: 4px; }
            button.tp-setting:hover { background: var(--tp-row-hover); }
            .tp-toggle-title { display: block; font-size: 13px; font-weight: 600; }
            .tp-toggle-desc { display: block; margin-top: 2px; font-size: 11.5px; color: var(--tp-dim); line-height: 1.35; }
            .tp-switch {
                position: relative;
                width: 36px;
                height: 20px;
                border-radius: 99px;
                background: color-mix(in srgb, var(--tp-ink) 22%, transparent);
                flex-shrink: 0;
                transition: background 0.16s ease;
            }
            .tp-switch::after {
                content: "";
                position: absolute;
                top: 2px;
                inset-inline-start: 2px;
                width: 16px;
                height: 16px;
                border-radius: 50%;
                background: #ffffff;
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
                transition: transform 0.16s ease;
            }
            .tp-switch-on { background: var(--tp-switch); }
            .tp-switch-on::after { transform: translateX(16px); }

            /* Footer */
            .tp-footer {
                position: relative;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                min-height: 52px;
                padding: 9px 18px 9px 14px;
                flex-shrink: 0;
                border-top: 1px solid var(--tp-line);
                background: var(--tp-foot);
            }
            .tp-history-card .tp-cover-icon svg { width: 16px; height: 16px; }
            .tp-files { display: flex; flex-shrink: 0; gap: 4px; }
            .tp-footer-slim { flex-wrap: wrap; min-height: 36px; padding-block: 3px; }
            .tp-play-egg svg { width: 20px; height: 20px; }
            .tp-footer-end { display: flex; align-items: center; gap: 6px; margin-inline-start: auto; }
            .tp-version { font-size: 12px; color: var(--tp-dim); }
            .tp-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                height: 32px;
                padding: 0 14px;
                border-radius: var(--tp-btn-radius);
                border: 0;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                flex-shrink: 0;
                font-variant-numeric: tabular-nums;
                transition: background 0.12s ease, transform 0.1s ease;
            }
            .tp-btn:active:not(:disabled) { transform: scale(0.97); }
            .tp-btn:disabled { opacity: 0.45; cursor: default; }
            .tp-btn-xs { height: 27px; padding: 0 10px; font-size: 12px; }
            .tp-btn-ghost { background: transparent; color: var(--tp-dim); }
            .tp-btn-ghost:hover:not(:disabled) { background: var(--tp-hover); color: var(--tp-ink); }
            .tp-btn-danger { background: var(--tp-cut); color: var(--tp-on-cut); box-shadow: var(--tp-btn-shadow); }
            .tp-btn-danger:hover:not(:disabled) { background: var(--tp-cut-hover); }
            .tp-btn-primary { background: var(--tp-keep); color: var(--tp-on-keep); box-shadow: var(--tp-btn-shadow); }
            .tp-btn-primary:hover:not(:disabled) { filter: brightness(1.08); }

            .tp-edge { position: absolute; z-index: 8; }
            .tp-edge-n, .tp-edge-s { left: 14px; right: 14px; height: 5px; cursor: ns-resize; }
            .tp-edge-e, .tp-edge-w { top: 14px; bottom: 14px; width: 5px; cursor: ew-resize; }
            .tp-edge-ne, .tp-edge-nw, .tp-edge-se, .tp-edge-sw { width: 14px; height: 14px; }
            .tp-edge-ne, .tp-edge-sw { cursor: nesw-resize; }
            .tp-edge-nw, .tp-edge-se { cursor: nwse-resize; }
            .tp-edge-n, .tp-edge-ne, .tp-edge-nw { top: 0; }
            .tp-edge-s, .tp-edge-se, .tp-edge-sw { bottom: 0; }
            .tp-edge-e, .tp-edge-ne, .tp-edge-se { right: 0; }
            .tp-edge-w, .tp-edge-nw, .tp-edge-sw { left: 0; }

            /* =================================================================
               Slice: every playlist is a strip, the track is the lit piece, and
               the handle fades them out as it moves across.
               ================================================================= */
            .tp-skin-slice {
                --tp-ink: var(--tpa-ink, #f8e9d8);
                --tp-dim: var(--tpa-dim, color-mix(in srgb, var(--tp-ink) 90%, var(--tp-bg)));
                --tp-bg: var(--tpa-bg);
                --tp-deep: var(--tpa-deep);
                --tp-rail: transparent;
                --tp-foot: transparent;
                --tp-mid: color-mix(in srgb, var(--tp-bg) 45%, var(--tp-deep));
                --tp-row: var(--tp-mid);
                --tp-card: color-mix(in srgb, var(--tp-bg) 93%, #ffffff);
                --tp-card-hover: color-mix(in srgb, var(--tp-bg) 88%, #ffffff);
                --tp-pop: color-mix(in srgb, var(--tp-bg) 86%, #ffffff);
                --tp-row-hover: color-mix(in srgb, var(--tp-bg) 18%, var(--tp-deep));
                --tp-row-line: transparent;
                --tp-line: color-mix(in srgb, var(--tp-ink) 20%, transparent);
                --tp-hover: color-mix(in srgb, var(--tp-deep) 60%, transparent);
                --tp-field: var(--tp-mid);
                --tp-edge: color-mix(in srgb, var(--tp-bg) 88%, var(--tp-ink));
                --tp-radius: 22px;
                --tp-shadow: 0 18px 44px rgba(0, 0, 0, 0.5);
                --tp-groove: var(--tpa-groove, inset 0 1px 3px rgba(0, 0, 0, 0.6), 0 1px 0 rgba(255, 236, 220, 0.13));
                --tp-well: var(--tpa-well, inset 0 2px 6px rgba(0, 0, 0, 0.65), 0 1px 0 rgba(255, 236, 220, 0.16));
                --tp-cut: var(--tpa-lit, var(--tp-ink));
                --tp-cut-hover: var(--tpa-lit-hover, color-mix(in srgb, var(--tp-cut) 82%, #ffffff));
                --tp-on-cut: var(--tpa-on-lit, var(--tp-mid));
                --tp-lit: var(--tp-cut);
                --tp-trail: var(--tpa-trail, color-mix(in srgb, var(--tp-cut) 87%, #000000));
                --tp-switch: var(--tp-cut);
                --tp-keep: var(--tp-cut);
                --tp-on-keep: var(--tp-on-cut);
                --tp-btn-radius: 10px;
            }
            .tps { flex-direction: column; overflow: hidden; container-type: size; }
            .tps ::selection { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tps-bar {
                display: flex;
                align-items: center;
                gap: 2px;
                padding: 12px 12px 0 18px;
                flex-shrink: 0;
                cursor: grab;
                user-select: none;
            }
            .tps-bar:active { cursor: grabbing; }
            .tps-mark { display: inline-flex; padding: 0; border: 0; background: none; color: inherit; }
            .tps-bar .tp-icon-btn { width: 32px; height: 30px; color: var(--tp-ink); }
            .tps-bar .tp-icon-btn[aria-current] { background: var(--tp-deep); box-shadow: var(--tp-groove); }
            .tps-bar .tp-icon-btn:last-child { margin-inline-start: 6px; }

            .tps-head {
                display: flex;
                align-items: flex-start;
                gap: 14px;
                padding: 12px 18px 14px;
                flex-shrink: 0;
                cursor: grab;
                user-select: none;
            }
            /* Artwork sits in a socket, which stays behind when it leaves. */
            .tps-frame {
                --pad: 3px;
                --round: 7px;
                position: relative;
                box-sizing: border-box;
                flex-shrink: 0;
                padding: var(--pad);
                border-radius: calc(var(--round) + var(--pad));
                background: var(--tp-deep);
                box-shadow: var(--tp-groove);
            }
            .tps-frame::after {
                content: "";
                position: absolute;
                inset: var(--pad);
                border-radius: var(--round);
                box-shadow: inset 0 0 0 1px rgba(255, 236, 218, 0.14), inset 0 1px 0 rgba(255, 236, 218, 0.22);
                transition: opacity 0.15s ease;
            }
            .tps-pic {
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100%;
                height: 100%;
                border-radius: var(--round);
                object-fit: cover;
                background: var(--tp-cut);
                color: var(--tp-on-cut);
            }
            .tps-away > .tps-pic, .tps-away::after { opacity: 0; }
            .tps-cover { --pad: 4px; --round: 11px; width: 66px; height: 66px; }
            .tps-cover-icon { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--tp-dim); }
            .tps-names { flex: 1; min-width: 0; min-height: 62px; display: flex; flex-direction: column; justify-content: center; }
            .tps-title {
                display: -webkit-box;
                -webkit-box-orient: vertical;
                -webkit-line-clamp: 2;
                overflow: hidden;
                font-size: 22px;
                font-weight: 700;
                line-height: 1.08;
                letter-spacing: -0.03em;
                overflow-wrap: anywhere;
                padding-bottom: 2px;
            }
            .tps-title-long { font-size: 18px; letter-spacing: -0.02em; }
            .tps-artist { margin-top: 3px; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tps-count {
                flex-shrink: 0;
                font-size: 50px;
                font-weight: 700;
                line-height: 62px;
                letter-spacing: -0.06em;
                font-variant-numeric: tabular-nums;
            }
            .tps-count span { display: inline-block; animation: tps-tick 0.24s cubic-bezier(0.2, 1.2, 0.4, 1); }
            @keyframes tps-tick { from { transform: translateY(-9px); } }

            .tps-body { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }
            .tps-list {
                flex: 1;
                min-height: 0;
                overflow-y: auto;
                scrollbar-gutter: stable;
                padding: 0 6px 6px 12px;
            }
            .tps-list::-webkit-scrollbar { width: 6px; }
            .tps-list::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--tp-ink) 35%, transparent); border-radius: 9px; }
            .tps-strip {
                display: grid;
                grid-template-columns: 40px minmax(0, 1fr);
                gap: 5px 10px;
                padding: 7px 9px 7px 7px;
                border-radius: 13px;
                background: var(--tp-card);
                cursor: pointer;
                user-select: none;
            }
            .tps-strip + .tps-strip { margin-top: 4px; }
            .tps-strip:hover:not([aria-disabled="true"]) { background: var(--tp-card-hover); }
            .tps-strip[aria-disabled="true"] { cursor: default; }
            .tps-art { grid-row: span 2; align-self: center; width: 40px; height: 40px; }
            .tps-line { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 13.5px; font-weight: 700; line-height: 17px; }
            .tps-line > :first-child { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tps-spot { font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; }
            .tps-tick {
                width: 15px;
                height: 15px;
                flex-shrink: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 4px;
                border: 1.5px solid var(--tp-ink);
                color: var(--tp-on-cut);
            }
            .tps-tick-on { background: var(--tp-cut); border-color: var(--tp-cut); }
            .tps-blocks { display: flex; height: 15px; }
            .tps-block {
                flex: var(--w, 1) 1 0;
                min-width: 0;
                margin-inline-end: 3px;
                border-radius: 4px;
                background: var(--tp-deep);
                box-shadow: var(--tp-groove);
                transition: flex-grow 0.34s cubic-bezier(0.6, 0, 0.2, 1), margin 0.34s ease;
            }
            .tps-lit { position: relative; }
            .tps-lit::after {
                content: "";
                position: absolute;
                inset: 0;
                border-radius: 4px;
                background: var(--tp-cut);
                transition: opacity 0.2s ease, background 0.15s ease;
                animation: tps-land 0.3s ease backwards;
                animation-delay: calc(var(--n) * 35ms + 40ms);
            }
            @keyframes tps-land { from { opacity: 0; } }
            .tps-kept .tps-lit::after { background: transparent; box-shadow: inset 0 0 0 1.5px var(--tp-cut); }
            .tps-kept .tps-pic { opacity: 0.5; }
            /* The handle wipes the color out of every selected playlist. */
            @property --tps-cut { syntax: "<length>"; inherits: true; initial-value: -60px; }
            .tps-list.tps-settle { transition: --tps-cut 0.32s cubic-bezier(0.2, 1, 0.3, 1); }
            .tps-wipe .tps-strip:not(.tps-kept), .tps-unwipe .tps-gone {
                mask-image: linear-gradient(to right, rgba(0, 0, 0, var(--tps-dim, 0.28)) calc(var(--tps-cut) - 55px), #000 calc(var(--tps-cut) + 55px));
            }
            .tps-strip { transition: opacity 0.25s ease, background 0.15s ease; }
            /* Takes over from the wipe at the same strength, so no transition. */
            .tps-faded, .tps-working { opacity: 0.28; transition: none; }
            .tps-working { animation: tps-pulse 0.6s ease-in-out infinite alternate; }
            @keyframes tps-pulse { from { opacity: 0.28; } to { opacity: 0.5; } }
            .tps-gone { opacity: 0.42; }
            /* Undo brings the color back as its handle moves. */
            .tps-unwipe { --tps-dim: 0.42; }
            .tps-unwipe .tps-gone { opacity: 1; transition: none; }
            .tps-returning .tps-gone { opacity: 1; }
            .tps-gone .tps-tick, .tps-gone .tps-spot { visibility: hidden; }
            .tps-gone .tps-lit { flex-grow: 0; margin-inline-end: 0; box-shadow: none; }
            .tps-gone .tps-lit::after { opacity: 0; animation: none; }

            /* What there is to clean up, by kind. Fixed cells: the row never moves. */
            .tp-kinds { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; padding: 6px 14px 8px; flex-shrink: 0; }
            .tps .tp-kinds { padding-top: 0; }
            .tp-kind {
                height: 27px;
                min-width: 0;
                padding: 0 8px;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 5px;
                border: 0;
                border-radius: 14px;
                background: var(--tp-row);
                color: var(--tp-ink);
                font: inherit;
                font-size: 12px;
                font-weight: 600;
                white-space: nowrap;
                cursor: pointer;
            }
            .tp-kind:hover { background: var(--tp-row-hover); }
            .tp-kind-none:not([aria-pressed="true"]) { color: var(--tp-dim); }
            .tp-kind[aria-pressed="true"] { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-kind svg { width: 13px; height: 13px; flex-shrink: 0; }
            .tp-kind > span:nth-of-type(2) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
            .tp-kind b { font-variant-numeric: tabular-nums; }
            .tp-panel:not(.tps) .tp-kind { padding: 0 5px; font-size: 11.5px; gap: 4px; }
            /* Each as wide as its name, so long ones fit. */
            .tp-panel:not(.tps) .tp-kinds { display: flex; flex-wrap: wrap; }
            .tp-panel:not(.tps) .tp-kind { flex: 1 1 auto; }
            .tp-panel { container-name: tp-panel; container-type: size; }
            /* A low panel: one line, the names are in the tooltips. */
            @container tp-panel (max-height: 360px) {
                .tp-kinds { grid-template-columns: repeat(var(--kinds), minmax(0, 1fr)); }
                .tp-kind > span:nth-of-type(2) { display: none; }
            }

            /* Someone else added it: who, and when */
            .tp-adder { grid-column: 2; display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 12px; font-weight: 500; line-height: 18px; white-space: nowrap; }
            .tp-adder b { min-width: 0; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
            .tp-adder-date { flex-shrink: 0; color: var(--tp-dim); }
            .tp-face { width: 18px; height: 18px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; object-fit: cover; background: color-mix(in srgb, var(--tp-ink) 20%, transparent); color: var(--tp-ink); font-size: 10px; font-weight: 700; }
            .tp-face svg { width: 11px; height: 11px; }
            .tps-strip:has(> .tp-adder) > .tps-art { grid-row: span 3; }
            .tp-row-label > .tp-adder { margin-top: 2px; }
            .tps-shared { display: inline-flex; flex-shrink: 0; }
            .tps-shared svg { width: 14px; height: 14px; }
            /* Above the slider: where it goes, and who else loses it */
            .tp-options { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 33px; padding: 6px 14px 0; flex-shrink: 0; }
            .tp-options + .tps-dock { padding-top: 6px; }
            .tp-option {
                min-width: 0;
                height: 26px;
                padding: 0 9px;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                border: 0;
                border-radius: 8px;
                background: var(--tp-row);
                color: var(--tp-ink);
                font: inherit;
                font-size: 12px;
                font-weight: 600;
                cursor: pointer;
            }
            .tp-option:hover:not(:disabled) { background: var(--tp-row-hover); }
            .tp-option:disabled { opacity: 0.5; cursor: default; }
            .tp-option svg { width: 14px; height: 14px; flex-shrink: 0; }
            .tp-option > b, .tp-shared-note > b { font-weight: inherit; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-option-on { background: var(--tp-ink); color: var(--tp-solid, #1b1b1d); }
            .tp-option-on:hover:not(:disabled) { background: var(--tp-ink); opacity: 0.9; }
            .tp-shared-note { flex-shrink: 0; max-width: calc(100% - 104px); margin-inline-start: auto; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; }
            .tp-shared-note svg { width: 15px; height: 15px; flex-shrink: 0; }

            /* The list of one kind */
            .tp-tidy .tps-strip { display: flex; align-items: center; gap: 10px; min-height: 54px; flex-shrink: 0; }
            .tp-tidy .tps-strip + .tps-strip { margin-top: 0; }
            .tp-tidy .tps-kept .tps-pic { opacity: 1; }
            .tp-item { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
            .tp-item > * { min-width: 0; }
            .tp-item-name, .tp-item-fact { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-item-name { font-size: 13.5px; font-weight: 700; line-height: 18px; }
            .tp-item-fact { font-size: 12px; line-height: 16px; color: var(--tp-dim); }
            .tp-item-action { flex-shrink: 0; background: color-mix(in srgb, var(--tp-ink) 11%, transparent); }
            .tp-item-action:hover:not(:disabled) { background: color-mix(in srgb, var(--tp-ink) 20%, transparent); }
            .tp-kept-list { display: flex; flex-direction: column; flex: 1; gap: 6px; }
            .tp-kept-list .tps-strip { background: var(--tp-card, var(--tp-row)); }

            .tp-tidy-list { display: flex; align-items: center; gap: 7px; padding: 10px 4px 3px; font-size: 13px; font-weight: 700; }
            .tp-tidy-list > span { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-tidy-list:first-child { padding-top: 2px; }
            .tp-tidy-list small { font-size: 12px; color: var(--tp-dim); }
            .tp-song { display: flex; flex-direction: column; gap: 3px; padding: 4px; border-radius: 16px; border: 1.5px dashed color-mix(in srgb, var(--tp-ink) 38%, transparent); }
            .tp-song-mark { display: flex; align-items: center; gap: 6px; padding: 3px 6px 2px; font-size: 12px; font-weight: 700; }
            .tp-song-mark svg { width: 14px; height: 14px; }
            /* Between the kinds and the list, as high for every kind */
            .tp-tidy-bar { position: relative; z-index: 3; display: flex; align-items: center; gap: 6px; height: 48px; padding: 0 14px 8px; flex-shrink: 0; }
            .tp-bar-hint { flex: 1; min-width: 0; font-size: 12px; line-height: 1.3; color: var(--tp-dim); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
            .tp-tidy-bar .tp-option { height: 32px; }
            .tp-menu { min-width: 0; }
            .tp-menu-bare { flex-shrink: 0; }
            .tp-menu > .tp-option { max-width: 100%; }
            .tp-menu > .tp-option > span:last-child svg { width: 11px; height: 11px; opacity: 0.7; }
            .tp-kept-toggle { flex-shrink: 0; }
            .tp-master { margin-inline-start: auto; padding: 9px; border: 0; background: none; color: inherit; display: inline-flex; flex-shrink: 0; cursor: pointer; }
            .tp-master:disabled { opacity: 0.4; cursor: default; }
            .tp-menu-panel {
                position: absolute;
                top: 38px;
                inset-inline: 14px;
                max-height: min(280px, calc(100cqh - 190px));
                overflow-y: auto;
                padding: 10px;
                border-radius: 13px;
                background: linear-gradient(var(--tp-pop, #232325), var(--tp-pop, #232325)), #232325;
                box-shadow: 0 0 0 1px color-mix(in srgb, var(--tp-ink) 14%, transparent), 0 14px 34px rgba(0, 0, 0, 0.5);
            }
            .tp-menu-title { margin: 2px 2px 7px; font-size: 12px; font-weight: 600; color: var(--tp-dim); }
            .tp-chips { display: flex; flex-wrap: wrap; gap: 5px; }
            .tp-chips + .tp-menu-title { margin-top: 13px; }
            .tp-chips button, .tp-stepper {
                height: 30px;
                padding: 0 11px;
                display: inline-flex;
                align-items: center;
                border: 0;
                border-radius: 9px;
                background: color-mix(in srgb, var(--tp-ink) 10%, transparent);
                color: var(--tp-ink);
                font: inherit;
                font-size: 12.5px;
                font-weight: 600;
                font-variant-numeric: tabular-nums;
                cursor: pointer;
            }
            .tp-chips button:hover:not(:disabled) { background: color-mix(in srgb, var(--tp-ink) 19%, transparent); }
            .tp-chips button[aria-pressed="true"] { background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-stepper { padding: 0; cursor: default; }
            .tp-chips .tp-stepper button { width: 30px; padding: 0; justify-content: center; background: none; }
            .tp-stepper button:disabled { opacity: 0.35; cursor: default; }
            .tp-stepper svg { width: 12px; height: 12px; }
            .tp-stepper input { width: 28px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: center; }
            .tp-scope { margin-bottom: 8px; }
            .tp-joined-ask { padding: 2px; font-size: 13px; line-height: 1.4; }
            .tp-joined-ask p { display: flex; gap: 9px; margin: 0 0 12px; font-weight: 600; }
            .tp-joined-ask p > span:first-child { flex-shrink: 0; margin-top: 2px; }
            .tp-joined-ask > div { display: flex; justify-content: flex-end; gap: 8px; }
            .tp-menu-row { width: 100%; min-height: 34px; padding: 0 8px; display: flex; align-items: center; gap: 9px; border: 0; border-radius: 9px; background: none; color: var(--tp-ink); font: inherit; font-size: 13px; font-weight: 600; text-align: start; cursor: pointer; }
            .tp-menu-row:hover { background: color-mix(in srgb, var(--tp-ink) 13%, transparent); }
            .tp-menu-row > span:nth-child(2) { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-menu-row .tp-face { width: 22px; height: 22px; }

            /* Two playlists: the shield keeps its tracks, the bin loses them */
            .tp-pair .tp-tool { height: 40px; min-width: 30px; padding: 0 7px; flex-shrink: 0; }
            .tp-pair .tp-tool svg { rotate: 90deg; }
            .tp-side { flex: 1 1 0; min-width: 0; height: 40px; padding: 0 8px 0 5px; display: flex; align-items: center; gap: 7px; border: 0; border-radius: 11px; background: var(--tp-row); color: var(--tp-ink); font: inherit; text-align: start; cursor: pointer; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--tp-ink) 22%, transparent); }
            .tp-side:hover { background: var(--tp-row-hover); }
            .tp-side > img, .tp-side-art { width: 30px; height: 30px; flex-shrink: 0; border-radius: 7px; object-fit: cover; display: inline-flex; align-items: center; justify-content: center; }
            .tp-side-text { flex: 1; min-width: 0; }
            .tp-side-text > * { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-side-text b { font-size: 12.5px; font-weight: 700; line-height: 16px; }
            .tp-side-text small { font-size: 11px; line-height: 14px; color: var(--tp-dim); }
            .tp-side-none { padding-inline-start: 5px; }
            .tp-panel:not(.tps) .tp-side-none b { font-size: 11px; letter-spacing: -0.03em; }
            .tp-side-mark { display: inline-flex; flex-shrink: 0; }
            .tp-side-mark svg { width: 17px; height: 17px; }
            .tp-side-goes { box-shadow: inset 0 0 0 1.5px var(--tp-cut); }
            .tp-side-goes .tp-side-mark { width: 24px; height: 24px; align-items: center; justify-content: center; border-radius: 7px; background: var(--tp-cut); color: var(--tp-on-cut); }
            .tp-side-goes .tp-side-mark svg { width: 14px; height: 14px; }
            .tp-tidy-all { padding-inline-end: 1px; }

            /* Two titles, one of them chosen */
            .tp-title-tabs { display: flex; gap: 6px; min-width: 0; font-size: inherit; }
            button.tp-title-tab { padding-inline: 0; border: 0; background: none; color: var(--tp-ink); font-family: inherit; text-align: start; cursor: pointer; }
            .tp-title-tab[aria-pressed="false"] { opacity: 0.38; }
            @container tp-panel (max-width: 350px) {
                .tp-item-action b { display: none; }
                .tp-ticks-undo span { display: none; }
                .tp-main .tp-footer-slim { gap: 0; padding-inline: 8px; }
                .tp-main .tp-files { gap: 0; }
                .tp-main .tp-footer-slim .tp-btn { margin: 0; padding-inline: 6px; }
            }
            @container tp-panel (max-width: 330px) {
                .tp-files svg { display: none; }
                .tp-main .tp-files .tp-btn { gap: 0; }
            }
            .tp-title-slash { flex-shrink: 0; overflow: visible; font-weight: 400; opacity: 0.38; }
            .tp-title-tab[aria-pressed="false"]:hover { opacity: 0.7; }

            /* A message in the row above the slider */
            .tp-options .tp-copies-done { flex: 1; min-width: 0; padding: 0; }
            .tp-options .tp-copies-done b { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-copies .tp-scroll { scrollbar-gutter: stable; }
            .tps .tp-copies > .tp-scroll { padding-inline-end: 8px; }
            /* The song and the cleanup have equally high headers. */
            .tps .tps-head, .tps .tp-copies > .tp-header { height: 96px; box-sizing: border-box; }
            @container tp-panel (max-height: 380px) {
                .tps .tps-head, .tps .tp-copies > .tp-header { height: 64px; }
                .tp-tidy-bar { height: 38px; padding-bottom: 4px; }
                .tp-side, .tp-pair .tp-tool { height: 34px; }
                .tp-side > img, .tp-side-art { width: 26px; height: 26px; }
            }
            @container tp-panel (max-height: 380px) {
                /* Little room: the message lies over the end of the list. */
                .tp-copies > .tp-options { position: relative; z-index: 2; height: 0; min-height: 0; padding: 0; }
                .tp-copies > .tp-options > * { position: absolute; inset: auto 14px 2px; max-width: none; justify-content: flex-end; padding: 4px 9px; border-radius: 9px; background: linear-gradient(var(--tp-pop, #232325), var(--tp-pop, #232325)), #232325; }
            }
            /* With a footer the message stands next to the button, so nothing moves. */
            .tp-footer > .tp-options { flex: 1; min-width: 0; height: auto; padding: 0; gap: 6px; }
            .tp-footer > .tp-options .tp-copies-done { justify-content: flex-start; gap: 8px; font-size: 12px; }
            .tp-footer > .tp-options :is(.tp-copies-done, .tp-shared-note) b { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-height: 1.25; overflow-wrap: anywhere; }
            .tp-footer > .tp-options .tp-shared-note { flex-shrink: 1; min-width: 0; max-width: none; margin-inline-start: 0; font-size: 11.5px; }
            .tp-footer > .tp-options .tp-option-on { flex: 1 1 90px; min-width: 84px; max-width: max-content; }
            .tp-footer > .tp-options .tp-option-on ~ .tp-shared-note, .tp-footer > .tp-options .tp-acts:has(.tp-option-on) ~ .tp-shared-note { flex: 1 1 90px; }
            .tp-footer > .tp-options .tp-acts { flex: 0 1 auto; gap: 6px; }
            .tp-footer > .tp-options:empty, .tp-footer:has(.tp-sure) > .tp-options { display: none; }
            .tp-footer > .tp-options ~ * { flex-shrink: 0; margin-inline-start: auto; }
            @container tp-panel (max-width: 560px) {
                .tp-footer > .tp-options .tp-option:not(.tp-option-on) b { display: none; }
            }
            .tp-more { align-self: center; }
            .tp-acts { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; }
            .tp-acts-undo { flex-shrink: 0; }
            .tp-filter { flex-shrink: 1; }
            .tp-search-wrap + .tp-tidy-bar { margin-top: 5px; }
            /* Adding is the thing to do there, not closing. */
            .tps .tps-slide .tps-close-quiet, .tps .tps-slide .tps-close-quiet:hover { background: transparent; box-shadow: none; color: var(--tp-ink); }
            .tp-menu-row small { font-size: 12px; font-variant-numeric: tabular-nums; color: var(--tp-dim); }
            .tp-menu-row:disabled { opacity: 0.4; cursor: default; }
            .tp-tidy .tp-header .tp-cover { flex-shrink: 0; cursor: pointer; }
            .tp-empty-add { margin-top: 18px; min-height: 48px; padding: 0 26px; gap: 9px; font-size: 15px; font-weight: 700; border-radius: 14px; }
            .tp-empty-add svg { width: 18px; height: 18px; }
            @container tp-panel (max-height: 380px) {
                .tp-copies > .tp-options > .tp-acts-idle, .tp-copies > .tp-options:has(> .tp-acts-idle:only-child) { display: none; }
                .tp-empty:has(.tp-empty-add) .tp-empty-icon { display: none; }
                .tp-empty-add { margin-top: 8px; min-height: 38px; padding: 0 18px; font-size: 13.5px; }
            }
            /* Tick boxes. A tick means the track is in there, so it has the color of coming back. */
            .tp-tick-heading { padding: 8px 4px 2px; font-size: 12px; font-weight: 600; color: var(--tp-dim); }
            .tp-tick-heading:first-child { padding-top: 2px; }
            .tp-tick-fold { display: flex; align-items: center; gap: 5px; align-self: flex-start; border: 0; background: none; font-family: inherit; text-align: start; cursor: pointer; }
            .tp-tick-fold:hover { color: var(--tp-ink); }
            .tp-tick-fold svg { width: 11px; height: 11px; transform: rotate(180deg); transition: transform 0.15s ease; }
            .tp-tick-fold[aria-expanded="true"] svg { transform: rotate(-90deg); }
            .tp-ticks-keys { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
            .tp-ticks-keys > span { display: inline-flex; align-items: center; gap: 6px; }
            .tp-lists-tools .tp-option { height: 34px; }
            /* Dragging: the row follows the pointer, inside its list */
            .tp-sortable { position: relative; }
            .tp-dragged { position: relative; z-index: 3; cursor: grabbing !important; box-shadow: 0 8px 22px rgba(0, 0, 0, 0.5) !important; }
            .tp-tick.tp-dragged, .tp-pl.tp-dragged { background: color-mix(in srgb, var(--tp-ink) 18%, var(--tp-bg)); }
            /* The tick boxes as a grid of covers */
            .tp-ticks-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); grid-auto-rows: max-content; align-content: start; gap: 6px; }
            .tp-ticks-grid > :not(.tp-tick), .tp-ticks-grid > .tp-tick:has(.tp-ask) { grid-column: 1 / -1; }
            .tp-ticks-grid > .tp-tick-fold { justify-self: start; }
            .tp-ticks-grid > .tp-tick:not(:has(.tp-ask)) { position: relative; flex-direction: column; align-items: stretch; gap: 6px; min-width: 0; margin: 0; padding: 6px 6px 7px; }
            .tp-ticks-grid > .tp-tick:not(:has(.tp-ask)) .tp-row-art { width: 100%; height: auto; aspect-ratio: 1; border-radius: 7px; }
            .tp-ticks-grid > .tp-tick:not(:has(.tp-ask)) .tp-row-art > span { width: 34%; height: 34%; }
            .tp-ticks-grid > .tp-tick:not(:has(.tp-ask)) .tp-row-art svg { width: 100%; height: 100%; }
            .tp-ticks-grid .tp-row-label { flex: none; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .tp-ticks-grid .tp-check { position: absolute; top: 11px; inset-inline-end: 11px; width: 20px; height: 20px; }
            .tp-ticks-grid .tp-check:not(.tp-check-in) { background: rgba(0, 0, 0, 0.6); border-color: rgba(255, 255, 255, 0.75); color: #ffffff; }
            .tp-ticks-grid .tp-tick-will { position: absolute; top: 11px; inset-inline-start: 11px; width: 20px; height: 20px; justify-content: center; gap: 0; border-radius: 5px; background: rgba(0, 0, 0, 0.72); color: #ffffff; font-size: 0; }
            .tp-ticks-grid > .tp-tick:not(:has(.tp-ask)) .tps-shared { position: absolute; top: 35px; inset-inline-end: 11px; padding: 3px; border-radius: 5px; background: rgba(0, 0, 0, 0.72); color: #ffffff; }
            .tp-ticks-grid > .tp-tick:not(:has(.tp-ask)) .tps-shared ~ .tps-shared { top: 59px; }
            .tp-tick .tps-shared { color: var(--tp-dim); }
            .tp-tick-active { outline: 2px solid color-mix(in srgb, var(--tp-ink) 55%, transparent); outline-offset: -2px; }
            .tp-check-in { background: var(--tp-keep); border-color: var(--tp-keep); color: var(--tp-on-keep); }
            .tp-tick[data-change="add"] { box-shadow: inset 3px 0 0 var(--tp-keep); }
            .tp-tick[data-change="remove"] { box-shadow: inset 3px 0 0 var(--tp-cut); }
            .tp-tick[data-change="remove"] .tp-row-label { text-decoration: line-through; opacity: 0.7; }
            .tp-tick[data-change="remove"] .tp-check { border-color: var(--tp-cut); }
            .tp-tick-will { flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 700; }
            .tp-tick-will svg { width: 11px; height: 11px; }
            .tp-ticks-how { font-weight: 500; color: var(--tp-dim); }
            .tp-ticks .tp-header .tp-cover { flex-shrink: 0; }
            .tp-ticks-note { min-width: 0; font-size: 12px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
            .tp-ticks .tp-shared-note { flex-shrink: 1; min-width: 0; max-width: none; margin-inline-start: 0; }
            .tp-ticks .tp-footer-end { flex-shrink: 0; }
            .tp-ticks-open { flex-shrink: 0; }
            .tp-move { margin-inline-end: auto; }
            @container tp-panel (max-width: 400px) {
                .tp-options:has(.tp-shared-note) .tp-option:not(.tp-option-on) b { display: none; }
                .tp-options:has(.tp-shared-note) .tp-option:not(.tp-option-on) { flex-shrink: 0; }
            }
            button.tp-pick, button.tp-new-row { width: 100%; border: 0; font: inherit; text-align: start; color: var(--tp-ink); }

            /* Into the bin, and back out. The script moves the pieces. */
            .tp-copies .tps-strip { transition: opacity 0.2s ease, background 0.15s ease; }
            .tp-copies-gone { opacity: 0.35; }
            .tps-toss { position: relative; z-index: 2; height: 84px; flex-shrink: 0; pointer-events: none; }
            .tps-goals { position: absolute; inset: 0 8px 2px; display: flex; align-items: flex-end; justify-content: center; gap: 12px; }
            .tps-goals > span { flex-shrink: 0; transform-origin: 50% 100%; opacity: 0; }
            .tps-bin, .tps-lid { width: 62px; }
            .tps-sleeve, .tps-sleeve-back { box-sizing: border-box; width: 60px; height: 60px; border-radius: 9px; }
            .tps-sleeve { display: flex; align-items: center; justify-content: center; overflow: hidden; background: var(--tp-keep); color: var(--tp-on-keep); box-shadow: 0 -2px 7px rgba(0, 0, 0, 0.45), inset 0 0 0 1px rgba(255, 255, 255, 0.16); }
            .tps-sleeve img { width: 100%; height: 100%; object-fit: cover; }
            .tps-sleeve svg { width: 24px; height: 24px; }
            .tps-sleeve b { font-size: 17px; }
            .tps-sleeve-liked { background: linear-gradient(135deg, #4b12ff, #8e8ee5); color: #ffffff; }
            .tps-sleeve-back { background: linear-gradient(color-mix(in srgb, var(--tp-ink) 62%, var(--tp-bg)), color-mix(in srgb, var(--tp-ink) 24%, var(--tp-bg)) 14px); }
            .tps-bin svg, .tps-lid svg { display: block; }
            .tps-lid g { transform-origin: 74px 24px; }
            .tps-fly { position: absolute; will-change: transform; }
            .tps-fly > * { box-sizing: border-box; width: 100% !important; height: 100% !important; margin: 0; border-radius: var(--round); object-fit: cover; will-change: transform; }
            .tp-row-away { opacity: 0.42; }
            .tp-row-away .tp-row-art, .tp-cover-away .tp-header .tp-cover { opacity: 0; }
            .tp-power-drop { position: fixed; z-index: 3; border-radius: 6px; object-fit: cover; pointer-events: none; }
            .tps-note { display: flex; align-items: center; gap: 11px; padding: 10px 18px 0; font-size: 13px; line-height: 1.35; flex-shrink: 0; overflow-wrap: anywhere; }
            .tps-note > span:last-child { flex: 1; min-width: 0; }
            .tps-note b { font-size: 14px; }
            .tps-note-icon {
                width: 34px;
                height: 34px;
                flex-shrink: 0;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 10px;
                background: var(--tp-deep);
                box-shadow: var(--tp-groove);
            }

            .tps-dock { position: relative; padding: 10px 14px 14px; flex-shrink: 0; }
            .tps-slide {
                position: relative;
                height: 52px;
                border-radius: 14px;
                background: var(--tp-deep);
                box-shadow: var(--tp-well);
                display: flex;
                align-items: center;
                justify-content: center;
                overflow: visible;
                touch-action: none;
            }
            /* The groove fills up behind the knob. The fill carries its own copy of the
               label, one knob width further back, so the words run on past the knob. */
            .tps-trail {
                position: absolute;
                inset: 5px;
                display: flex;
                align-items: center;
                border-radius: 10px;
                background: var(--tp-trail);
                box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.28);
                color: var(--tp-on-cut);
                pointer-events: none;
            }
            .tps-slide-off .tps-trail { visibility: hidden; }
            .tps-slide .tps-trail .tps-slide-label { margin-inline: -5px; width: calc(100% + 10px); flex-shrink: 0; padding-inline: 12px 68px; }
            .tps-slide .tps-trail b { animation: none; background: none; color: inherit; }
            .tps-trail .tps-slide-count { background: var(--tp-on-cut); color: var(--tp-cut); }
            /* While Spotify works, light keeps running over the full groove. */
            .tps-slide-busy .tps-trail::after {
                content: "";
                position: absolute;
                inset: 0;
                background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.34) 50%, transparent 70%);
                animation: tps-sheen 1.5s ease-in-out infinite;
            }
            /* The full groove of the finished slide fades into the empty one. */
            .tps-slide-back:not(.tps-slide-busy)::before {
                content: "";
                position: absolute;
                inset: 5px;
                border-radius: 10px;
                background: var(--tp-trail);
                opacity: 0;
                animation: tps-drain 0.45s ease;
            }
            @keyframes tps-sheen { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
            @keyframes tps-drain { from { opacity: 1; } }
            .tps-slide-label {
                position: relative;
                /* Centered in the space the knob leaves free. */
                width: 100%;
                padding-inline: 68px 12px;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 9px;
                font-size: 16px;
                letter-spacing: -0.015em;
                line-height: 1.15;
                text-align: center;
                pointer-events: none;
            }
            /* Light runs along the words in the direction of the slide. */
            .tps-slide-label b {
                font-weight: 700;
                background: linear-gradient(100deg, color-mix(in srgb, var(--tp-ink) 66%, var(--tp-bg)) 40%, var(--tp-ink) 50%, color-mix(in srgb, var(--tp-ink) 66%, var(--tp-bg)) 60%) 100% 0 / 260% 100%;
                background-clip: text;
                -webkit-background-clip: text;
                color: transparent;
                animation: tps-glint 2.6s linear infinite;
            }
            .tps-slide-back .tps-slide-label b { animation-direction: reverse; }
            @keyframes tps-glint { from { background-position: 100% 0; } to { background-position: 0 0; } }
            .tps-slide-count {
                min-width: 24px;
                height: 24px;
                box-sizing: border-box;
                padding: 0 7px;
                border-radius: 8px;
                background: var(--tp-cut);
                color: var(--tp-on-cut);
                font-size: 14px;
                font-weight: 700;
                line-height: 24px;
                font-variant-numeric: tabular-nums;
            }
            .tps-slide-back .tps-slide-label { padding-inline: 12px 68px; }
            .tps-slide-back .tps-trail .tps-slide-label { padding-inline: 68px 12px; }
            .tps-knob {
                position: absolute;
                top: 4px;
                left: 5px;
                width: 56px;
                height: 40px;
                padding: 0;
                border: 0;
                border-radius: 10px;
                background: var(--tp-cut);
                color: var(--tp-on-cut);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: grab;
                touch-action: none;
            }
            /* The last step sits in the same groove. After an undo, the knob grows into it. */
            .tps .tps-close {
                position: absolute;
                inset: 4px 5px 8px;
                height: auto;
                border-radius: 10px;
                font-size: 16px;
                font-weight: 700;
                letter-spacing: -0.015em;
            }
            .tps .tps-close:hover { background: var(--tp-cut-hover); filter: none; }
            .tps .tps-close:active:not(:disabled) { transform: none; scale: none; }
            .tps .tps-close:focus-visible { outline: 2px solid var(--tp-ink); outline-offset: 2px; }
            .tps-close span { display: inline-flex; align-items: center; gap: 8px; }
            .tps-close svg { width: 14px; height: 14px; transition: rotate 0.3s cubic-bezier(0.2, 1.6, 0.4, 1); }
            .tps-close:hover svg { rotate: 90deg; }
            .tps-close-grow { animation: tps-grow 0.42s cubic-bezier(0.2, 1, 0.3, 1); }
            .tps-close-grow span { animation: tps-land 0.25s ease 0.14s backwards; }
            @keyframes tps-grow { from { inset-inline-end: calc(100% - 61px); } }
            .tps-knob:active { cursor: grabbing; }
            /* Solid keys: a face on top of its own side. Pressed, the face goes down until
               the side is gone. The slider's key stays down while it is dragged and works. */
            .tps-knob, .tps .tps-close, .tp-give .tp-give-go, .tp-guide-end .tp-btn {
                --edge: 4px;
                --side: color-mix(in srgb, var(--tp-cut) 62%, #000000);
                box-shadow: 0 var(--edge) 0 var(--side), 0 calc(var(--edge) + 2px) 7px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.32);
                transition: translate 0.2s cubic-bezier(0.2, 1.8, 0.4, 1), box-shadow 0.2s cubic-bezier(0.2, 1.8, 0.4, 1), background 0.15s ease, color 0.22s ease;
            }
            .tps-knob.tps-settle { transition: transform 0.42s cubic-bezier(0.2, 1, 0.3, 1), translate 0.2s cubic-bezier(0.2, 1.8, 0.4, 1), box-shadow 0.2s ease; }
            .tps-knob:active:not(:disabled), .tps-slide-busy .tps-knob, .tps .tps-close:active, .tp-give .tp-give-go:active, .tp-guide-end .tp-btn:active {
                translate: 0 var(--edge);
                transform-origin: 50% 100%;
                box-shadow: 0 0 0 var(--side), 0 0 2px rgba(0, 0, 0, 0.5), inset 0 2px 5px rgba(0, 0, 0, 0.32);
                transition-duration: 0.06s;
                transition-timing-function: ease-out;
            }
            /* The spot under the pointer stays part of the key when the face sinks. */
            .tps .tps-close:active::after, .tp-guide-end .tp-btn:active::after { content: ""; position: absolute; inset: calc(-1 * var(--edge) - 1px) 0 0; }
            .tps-knob span { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; transition: opacity 0.14s ease, scale 0.24s cubic-bezier(0.2, 1.7, 0.4, 1), translate 0.2s ease; }
            .tps-knob:hover:not(:disabled) .tps-knob-go { translate: calc(3px * var(--dir, 1)) 0; }
            /* Far enough: letting go now does it. */
            .tps-knob-do svg, .tps-knob .tp-spin { width: 20px; height: 20px; }
            .tps-knob-do, .tps-armed .tps-knob-go { opacity: 0; scale: 0.5; }
            .tps-armed .tps-knob-do { opacity: 1; scale: 1; }
            .tps-knob:disabled { cursor: default; opacity: 0.45; }
            .tps-knob:hover:not(:disabled) { background: var(--tp-cut-hover); }
            .tps-slide-busy .tps-knob:disabled { opacity: 1; }
            .tps-settle { transition: transform 0.42s cubic-bezier(0.2, 1, 0.3, 1), clip-path 0.42s cubic-bezier(0.2, 1, 0.3, 1); }
            .tps-nudge { animation: tps-nudge 0.5s ease; }
            @keyframes tps-nudge { 40% { translate: calc(22px * var(--dir, 1)) 0; } 70% { translate: calc(-3px * var(--dir, 1)) 0; } }

            /* History and settings share their content with the other skins. */
            .tps .tp-main { border-radius: 0; }
            .tps .tp-header { height: auto; padding: 14px 18px 12px; border: 0; }
            .tps .tp-header .tp-icon-btn { display: none; }
            .tps .tp-header .tp-title { font-size: 27px; font-weight: 700; line-height: 1.05; letter-spacing: -0.04em; padding-bottom: 2px; }
            .tps .tp-header .tp-subtitle { font-size: 14px; }
            .tps .tp-main > .tp-search-wrap { padding: 0 14px 6px; }
            .tps .tp-main > .tp-scroll { padding: 4px 14px 10px; gap: 6px; }
            .tps .tp-history-card { padding: 11px; border-radius: 13px; }
            /* A removal leaves holes; undo fills them again. */
            .tps .tp-history-tags .tp-pill { padding: 4px 8px; background: none; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--tp-ink) 60%, transparent); color: var(--tp-ink); }
            .tps .tp-history-restored .tp-history-tags .tp-pill { background: var(--tp-cut); box-shadow: none; color: var(--tp-on-cut); }
            .tps .tp-pill-restored { background: none; color: var(--tp-ink); }
            .tps .tp-settings-body { padding: 4px 18px 16px; }
            .tps .tp-section-label { color: var(--tp-ink); font-size: 14px; }
            .tps .tp-footer { border: 0; }
            .tps .tp-footer-slim { padding: 3px 18px 7px; }
            .tps .tp-footer-slim .tp-btn { margin-inline: -10px; }
            .tps .tp-files { gap: 24px; }
            .tps .tp-switch-on::after { background: var(--tp-on-cut); }
            .tp-version-row { display: flex; align-items: center; gap: 4px; }

            @container (max-width: 355px) {
                .tps-slide-label { font-size: 14.5px; gap: 7px; }
            }

            @container (max-height: 380px) {
                .tps-head { padding: 6px 18px 8px; }
                .tps-cover { --round: 8px; width: 48px; height: 48px; }
                .tps-names { min-height: 46px; }
                .tps-title { font-size: 19px; -webkit-line-clamp: 1; }
                .tps-count { font-size: 42px; line-height: 46px; }
                .tps .tp-header { padding: 6px 18px 8px; }
                .tps .tp-header .tp-title { font-size: 22px; }
            }
            @media (prefers-reduced-motion: reduce) {
                .tps-lit::after, .tps-working, .tps-count span, .tps-nudge { animation: none; }
                .tps-block, .tps-lit::after, .tps-strip, .tps-list, .tps-list.tps-settle, .tps-settle, .tps-knob span, .tps-close svg { transition: none; }
            }

            /* Slice in the appearance picker */
            .tp-mini-slice { position: absolute; inset: 0; padding: 11px 10px; display: flex; flex-direction: column; gap: 6px; background: var(--tp-bg); }
            .tp-mini-slice .tps-blocks { height: 11px; }
            .tp-mini-slice .tps-lit::after { animation: none; }
            .tp-mini-slice .tps-slide { height: 24px; margin-top: auto; border-radius: 7px; }
            .tp-mini-slice .tps-knob { --edge: 2px; top: 3px; left: 3px; width: 26px; height: 17px; border-radius: 5px; }
            .tp-mini-slice .tps-knob svg { width: 10px; height: 10px; }
            .tp-skin-card-wide { grid-column: 1 / -1; }

            @media (prefers-reduced-motion: reduce) {
                .tp-panel, .tp-power, .tp-power-box, .tp-result-mark, .tp-select-list, .tp-keys kbd, .tp-guide, .tp-guide-mark, .tp-guide-rows > div { animation: none; }
                .tp-row, .tp-switch::after, .tp-btn, .tp-np-btn, .tp-accent, .tp-row-count { transition: none; }
                .tp-row-gone { transform: none; }
                .tp-spin { animation-duration: 2s; }
            }
        `;
        document.head.appendChild(style);
    }

    // -------------------------------------------------------------------------
    // Storage (History & Saved Panel Size)
    // -------------------------------------------------------------------------
    function loadHistory() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
            console.error("[WhoAddedThis] Failed to read history:", err);
            return [];
        }
    }

    // Returns false if it could not be saved. When the storage is full, entries that
    // were undone already make room. One that can still be undone is never dropped.
    function saveHistory(entries) {
        const kept = entries.slice(0, MAX_HISTORY_ITEMS);
        for (const list of [kept, kept.filter((item) => !item.restored)]) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
                return true;
            } catch (err) {
                console.error("[WhoAddedThis] Failed to save history:", err);
            }
        }
        return false;
    }

    function addHistoryEntry(entry) {
        return saveHistory([entry, ...loadHistory()]);
    }

    function updateHistoryEntry(id, patch) {
        const history = loadHistory();
        const idx = history.findIndex((item) => item.id === id);
        if (idx === -1) return false;
        history[idx] = { ...history[idx], ...patch };
        return saveHistory(history);
    }

    function deleteHistoryEntry(id) {
        const history = loadHistory().filter((item) => item.id !== id);
        saveHistory(history);
        return history;
    }

    function clearHistory() {
        saveHistory([]);
    }

    // Takes over what an undo needs from an exported file, and nothing else. A file
    // can be edited by hand, so every address is checked. Returns null if it is
    // not a history.
    function readCleanup(raw) {
        const kinds = ["copies", "versions", "unplayable", "forgotten", "others", "compare"];
        if (!kinds.includes(raw?.kind)) return undefined;
        const text = (value) => (typeof value === "string" ? value : undefined);
        return {
            kind: raw.kind,
            years: Number.isInteger(raw.years) ? raw.years : undefined,
            year: Number.isInteger(raw.year) ? raw.year : null,
            by: text(raw.by),
            kept: text(raw.kept),
        };
    }

    function readExportedEntry(raw) {
        const text = (value) => (typeof value === "string" ? value : "");
        const isUri = (value) => /^spotify:(track|episode|local):\S+$/.test(value);
        const isList = (value) => /^spotify:playlist:\w+$/.test(value);
        const picture = (value) => (/^https:\/\//.test(value) ? value : "");
        const only = (list) => (Array.isArray(list) ? list.filter(isUri) : []);
        if (!raw || !text(raw.id) || !Number.isFinite(raw.timestamp) || !raw.track) return null;
        const { track } = raw;
        const uid = (value) => text(value) || null;
        const number = (value) => (Number.isInteger(value) && value >= 0 ? value : undefined);

        const removedFromPlaylists = [];
        for (const pl of Array.isArray(raw.removedFromPlaylists) ? raw.removedFromPlaylists : []) {
            if (!isList(pl?.uri)) return null;
            const runs = (Array.isArray(pl.runs) ? pl.runs : []).map((run) => {
                const all = Array.isArray(run?.uris) ? run.uris : [];
                if (!all.every(isUri)) return null;
                return {
                    index: number(run.index),
                    afterUid: uid(run.afterUid),
                    beforeUid: uid(run.beforeUid),
                    uris: all,
                    uids: Array.isArray(run.uids) ? all.map((_, i) => uid(run.uids[i])) : undefined,
                    done: number(run.done),
                    before: number(run.before),
                    restored: run.restored === true,
                };
            });
            if (runs.includes(null) || (runs.length === 0 && !isUri(track.uri))) return null;
            removedFromPlaylists.push({
                uri: pl.uri,
                id: getIdFromUri(pl.uri),
                name: text(pl.name) || t("untitledPlaylist"),
                count: number(pl.count) || 1,
                runs: runs.length > 0 ? runs : undefined,
                pending: pl.pending === true,
                restored: pl.restored === true,
            });
        }
        const readAdded = (added) =>
            isList(added?.uri)
                ? {
                      uri: added.uri,
                      id: getIdFromUri(added.uri),
                      name: text(added.name),
                      uris: only(added.uris),
                      uids: (Array.isArray(added.uids) ? added.uids : []).filter(text),
                      undone: added.undone === true,
                  }
                : undefined;
        const addedTo = (Array.isArray(raw.addedTo) ? raw.addedTo : [])
            .map(readAdded)
            .filter(Boolean);
        const addedToLiked = only(raw.addedToLiked);
        const uris = only(track.uris);
        const likedUris = only(raw.likedUris);
        return {
            id: raw.id,
            timestamp: raw.timestamp,
            track: {
                uri: isUri(track.uri) ? track.uri : undefined,
                id: text(track.id),
                name: text(track.name),
                artists: text(track.artists),
                album: text(track.album),
                imageUrl: picture(track.imageUrl),
                uris: uris.length > 0 ? uris : undefined,
            },
            removedFromLiked:
                raw.removedFromLiked === true && (likedUris.length > 0 || isUri(track.uri)),
            likedUris: likedUris.length > 0 ? likedUris : undefined,
            likedRestored: raw.likedRestored === true,
            removedFromPlaylists,
            cleanup: readCleanup(raw.cleanup),
            movedTo: readAdded(raw.movedTo),
            addedTo: addedTo.length > 0 ? addedTo : undefined,
            addedToLiked: addedToLiked.length > 0 ? addedToLiked : undefined,
            addedLikedUndone: raw.addedLikedUndone === true,
            restored: raw.restored === true,
            restoredAt: number(raw.restoredAt) || null,
        };
    }

    // Adds what is missing here. Returns how many entries that were, or null if the
    // file is no history. An entry that is already here stays as it is.
    function importHistory(json) {
        let list;
        try {
            list = JSON.parse(json);
        } catch {
            return null;
        }
        if (!Array.isArray(list)) return null;
        const read = list.map(readExportedEntry).filter(Boolean);
        if (read.length === 0) return null;
        const here = loadHistory();
        const known = new Set(here.map((entry) => entry.id));
        const fresh = read.filter((entry) => !known.has(entry.id) && known.add(entry.id));
        // What is here comes first, so a full history never loses one of its own.
        const room = fresh
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, Math.max(0, MAX_HISTORY_ITEMS - here.length));
        if (room.length === 0) return 0;
        const all = [...here, ...room].sort((a, b) => b.timestamp - a.timestamp);
        return saveHistory(all) ? room.length : null;
    }

    function loadSavedSize(storageKey, defaults) {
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

    function savePanelSize(storageKey, size) {
        try {
            localStorage.setItem(
                storageKey,
                JSON.stringify({ width: Math.round(size.width), height: Math.round(size.height) })
            );
        } catch {
            // ignore
        }
    }

    // -------------------------------------------------------------------------
    // Helpers & Spotify API Wrappers
    // -------------------------------------------------------------------------
    function isTrackUri(uri) {
        if (!uri || typeof uri !== "string") return false;
        try {
            const parsed = Spicetify.URI.fromString(uri);
            return parsed && parsed.type === Spicetify.URI.Type.TRACK;
        } catch {
            return uri.startsWith("spotify:track:");
        }
    }

    function getIdFromUri(uri) {
        if (!uri) return "";
        return uri.slice(uri.lastIndexOf(":") + 1);
    }

    function formatDate(ts) {
        try {
            return new Intl.DateTimeFormat(activeLocaleTag || "en", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
            }).format(new Date(ts));
        } catch {
            return new Date(ts).toLocaleString();
        }
    }

    function normalizeImageUrl(url) {
        if (!url) return "";
        if (url.startsWith("spotify:image:")) {
            return `https://i.scdn.co/image/${url.replace("spotify:image:", "")}`;
        }
        return url;
    }

    async function getCurrentUserUri() {
        try {
            if (Spicetify.Platform.Session?.user?.uri) {
                return Spicetify.Platform.Session.user.uri;
            }
            if (Spicetify.Platform.UserAPI?.getUser) {
                const user = await Spicetify.Platform.UserAPI.getUser();
                if (user?.uri) return user.uri;
            }
            const me = await Spicetify.CosmosAsync.get("https://api.spotify.com/v1/me");
            return me?.uri || null;
        } catch {
            return null;
        }
    }

    async function getTrackMetadata(trackUri) {
        const trackId = getIdFromUri(trackUri);

        const currentItem = Spicetify.Player.data?.item;
        if (currentItem && currentItem.uri === trackUri) {
            const meta = currentItem.metadata || {};
            const artists = Array.isArray(currentItem.artists)
                ? currentItem.artists.map((a) => a.name).join(", ")
                : meta.artist_name || t("unknownArtist");
            const imageUrl = currentItem.album?.images?.[0]?.url || meta.image_url || "";
            return {
                uri: trackUri,
                id: trackId,
                name: currentItem.name || meta.title || t("unknownTrack"),
                artists,
                album: currentItem.album?.name || meta.album_title || "",
                imageUrl: normalizeImageUrl(imageUrl),
            };
        }

        const indexed = playlistIndex.trackMeta.get(trackId);
        if (indexed) return { uri: trackUri, id: trackId, ...indexed };

        try {
            const data = await Spicetify.CosmosAsync.get(
                `https://api.spotify.com/v1/tracks/${trackId}`
            );
            return {
                uri: trackUri,
                id: trackId,
                name: data?.name || t("unknownTrack"),
                artists: (data?.artists || []).map((a) => a.name).join(", ") || t("unknownArtist"),
                album: data?.album?.name || "",
                imageUrl: data?.album?.images?.[1]?.url || data?.album?.images?.[0]?.url || "",
            };
        } catch (err) {
            console.warn("[WhoAddedThis] Track metadata fetch failed:", err);
            return {
                uri: trackUri,
                id: trackId,
                name: trackId || trackUri,
                artists: t("unknownArtist"),
                album: "",
                imageUrl: "",
            };
        }
    }

    // CosmosAsync can resolve with an error body instead of rejecting.
    function assertOk(res) {
        const status = res?.code ?? res?.status ?? res?.error?.status;
        if (res?.error || (typeof status === "number" && status >= 400)) {
            throw new Error(res?.error?.message || res?.message || `HTTP ${status}`);
        }
    }

    async function isTrackLiked(trackUri) {
        const trackId = getIdFromUri(trackUri);
        try {
            const res = await Spicetify.Platform.LibraryAPI.contains(trackUri);
            if (Array.isArray(res)) return Boolean(res[0]);
            if (typeof res === "boolean") return res;
        } catch {
            // fallback
        }
        try {
            const res = await Spicetify.CosmosAsync.get(
                `https://api.spotify.com/v1/me/tracks/contains?ids=${encodeURIComponent(trackId)}`
            );
            return Array.isArray(res) ? Boolean(res[0]) : false;
        } catch (err) {
            console.warn("[WhoAddedThis] Liked check failed:", err);
            return false;
        }
    }

    const LIKED_CHUNK = 50; // the most the Web API takes at once

    function chunks(list, size) {
        return Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
            list.slice(i * size, (i + 1) * size)
        );
    }

    const joinIds = (uris) => encodeURIComponent(uris.map(getIdFromUri).join(","));

    async function filterLiked(uris) {
        if (uris.length === 1) return (await isTrackLiked(uris[0])) ? uris : [];
        const liked = [];
        for (const part of chunks(uris, LIKED_CHUNK)) {
            let answers = null;
            try {
                answers = await Spicetify.Platform.LibraryAPI.contains(...part);
            } catch {
                // fallback
            }
            if (!Array.isArray(answers)) {
                answers = await Spicetify.CosmosAsync.get(
                    `https://api.spotify.com/v1/me/tracks/contains?ids=${joinIds(part)}`
                ).catch(() => []);
            }
            liked.push(...part.filter((_, i) => Array.isArray(answers) && answers[i]));
        }
        return liked;
    }

    // Both take up to LIKED_CHUNK tracks.
    async function removeFromLiked(uris) {
        try {
            await Spicetify.Platform.LibraryAPI.remove({ uris });
            return;
        } catch (err) {
            console.warn("[WhoAddedThis] LibraryAPI.remove fallback:", err);
        }
        assertOk(
            await Spicetify.CosmosAsync.del(
                `https://api.spotify.com/v1/me/tracks?ids=${joinIds(uris)}`
            )
        );
    }

    async function addToLiked(uris) {
        try {
            await Spicetify.Platform.LibraryAPI.add({ uris });
            return;
        } catch (err) {
            console.warn("[WhoAddedThis] LibraryAPI.add fallback:", err);
        }
        assertOk(
            await Spicetify.CosmosAsync.put(
                `https://api.spotify.com/v1/me/tracks?ids=${joinIds(uris)}`
            )
        );
    }

    function collectEditablePlaylists(items, userUri, seen, out) {
        if (!Array.isArray(items)) return;
        for (const item of items) {
            if (!item) continue;
            if (item.type === "folder" && Array.isArray(item.items)) {
                collectEditablePlaylists(item.items, userUri, seen, out);
            } else if (item.type === "playlist" && item.uri && !seen.has(item.uri)) {
                const isEditable =
                    item.isOwnedBySelf === true ||
                    item.canAdd === true ||
                    item.collaborative === true ||
                    (userUri && item.owner?.uri === userUri);

                if (isEditable) {
                    const isOwn =
                        item.isOwnedBySelf === true || (userUri && item.owner?.uri === userUri);
                    seen.add(item.uri);
                    const rawImg = item.images?.[0]?.url || item.image?.url || "";
                    out.push({
                        uri: item.uri,
                        id: getIdFromUri(item.uri),
                        name: item.name || t("untitledPlaylist"),
                        imageUrl: normalizeImageUrl(rawImg),
                        totalLength: typeof item.totalLength === "number" ? item.totalLength : null,
                        // Editable without being yours, or open to everyone with the link.
                        open: item.collaborative === true || !isOwn,
                        own: Boolean(isOwn),
                    });
                }
            }
        }
    }

    async function getAllEditablePlaylists() {
        const userUri = await getCurrentUserUri();
        const root = await Spicetify.Platform.RootlistAPI.getContents();
        const playlists = [];
        const seen = new Set();
        collectEditablePlaylists(root?.items || [], userUri, seen, playlists);
        return playlists;
    }

    async function getPlaylistItems(playlistUri) {
        const allItems = [];
        const limit = 1000;
        let offset = 0;

        while (true) {
            const page = await Spicetify.Platform.PlaylistAPI.getContents(playlistUri, {
                offset,
                limit,
            });
            const items = page?.items || [];
            allItems.push(...items);

            const total = page?.totalLength ?? items.length;
            offset += items.length;
            if (items.length === 0 || offset >= total || items.length < limit) {
                break;
            }
        }
        return allItems;
    }

    async function removeFromPlaylist(playlist, occurrences, trackUris) {
        try {
            const payload = occurrences.map((occ) =>
                // Spotify reads uid.length, so it has to be a string.
                ({ uri: occ.uri, uid: occ.uid || "" })
            );
            await Spicetify.Platform.PlaylistAPI.remove(playlist.uri, payload);
            return;
        } catch (err) {
            console.warn(`[WhoAddedThis] PlaylistAPI.remove fallback (${playlist.name}):`, err);
        }

        const uniqueUris = Array.from(new Set(occurrences.map((o) => o.uri).concat(trackUris)));
        for (const part of chunks(uniqueUris, 100)) {
            assertOk(
                await Spicetify.CosmosAsync.del(
                    `https://api.spotify.com/v1/playlists/${playlist.id}/tracks`,
                    { tracks: part.map((uri) => ({ uri })) }
                )
            );
        }
    }

    // index is a spot in items; without one the tracks go to the end.
    async function addToPlaylist(playlist, trackUris, items, index, hasLanded) {
        let position = { after: "end" };
        if (index === 0) position = { before: "start" };
        else if (index !== null && items[index - 1]?.uid) {
            position = { after: { uri: items[index - 1].uri, uid: items[index - 1].uid } };
        }

        try {
            await Spicetify.Platform.PlaylistAPI.add(playlist.uri, trackUris, position);
            return;
        } catch (err) {
            console.warn(`[WhoAddedThis] PlaylistAPI.add fallback (${playlist.name}):`, err);
            // An error can also arrive after the tracks did.
            if (await hasLanded()) return;
        }

        assertOk(
            await Spicetify.CosmosAsync.post(
                `https://api.spotify.com/v1/playlists/${playlist.id}/tracks`,
                index === null ? { uris: trackUris } : { uris: trackUris, position: index }
            )
        );
    }

    // -------------------------------------------------------------------------
    // Purge & Restore
    // -------------------------------------------------------------------------

    // A "track" can stand for several selected ones: then it has a list of uris.
    const urisOf = (track) => track.uris || [track.uri];

    // Groups neighbouring entries that will be removed into runs. Each run remembers
    // the entries around it, so undo can find the spot even if the list has moved.
    function describeRuns(items, matches) {
        const runs = [];
        let run = null;
        items.forEach((item, index) => {
            if (matches(item)) {
                if (!run) {
                    run = {
                        index,
                        afterUid: items[index - 1]?.uid || null,
                        beforeUid: null,
                        uris: [],
                        uids: [],
                    };
                    runs.push(run);
                }
                run.uris.push(item.uri);
                run.uids.push(item.uid || null);
            } else if (run) {
                run.beforeUid = item?.uid || null;
                run = null;
            }
        });
        return runs;
    }

    // Best spot for a run in the playlist as it is now.
    function findRunIndex(items, run) {
        const after = run.afterUid ? items.findIndex((item) => item.uid === run.afterUid) : -1;
        if (after !== -1) return after + 1;
        const before = run.beforeUid ? items.findIndex((item) => item.uid === run.beforeUid) : -1;
        if (before !== -1) return before;
        return Math.min(run.index, items.length);
    }

    // Playlist entries are removed by uid, so read the playlist again right
    // before removing: a stale uid would remove nothing and still look fine.
    async function getFreshOccurrences(pl, track) {
        const ids = new Set(urisOf(track).map(getIdFromUri));
        try {
            const items = await getPlaylistItems(pl.uri);
            playlistIndex.storePlaylistContents({ ...pl, totalLength: items.length }, items);
            return {
                occurrences: playlistIndex.findOccurrences(pl.uri, ids),
                runs: describeRuns(
                    items,
                    (item) =>
                        ids.has(getIdFromUri(item?.uri)) ||
                        ids.has(getIdFromUri(item?.linkedFrom?.uri))
                ),
            };
        } catch (err) {
            console.warn(`[WhoAddedThis] Using indexed entries for ${pl.name}:`, err);
            return {
                occurrences: pl.occurrences,
                runs: [{ uris: pl.occurrences.map((occ) => occ.uri) }],
            };
        }
    }

    const countOf = (items, uris) => {
        const wanted = new Set(uris);
        return items.filter((item) => wanted.has(item?.uri)).length;
    };

    // Puts the runs back in order. Before each step the history notes how many of
    // these tracks the playlist has, and after it that the step is done. So if Spotify
    // closes at any moment, the next try can tell whether the last step landed.
    async function restoreToPlaylist(pl, runs, save) {
        let items = null; // The playlist, kept up to date here between the steps
        const read = async () => {
            items = await getPlaylistItems(pl.uri);
        };

        if (pl.pending) {
            // The removal was cut off: only put back what is really gone.
            await read();
            const present = new Set(items.map((item) => item?.uid));
            for (const run of runs) {
                if (!run.uids) continue;
                const gone = run.uids.map((uid) => !uid || !present.has(uid));
                run.uris = run.uris.filter((_, i) => gone[i]);
                run.uids = run.uids.filter((_, i) => gone[i]);
            }
            pl.pending = false;
            save();
        }

        for (const run of runs) {
            if (run.restored) continue;
            const known = Number.isInteger(run.index);
            while ((run.done || 0) < run.uris.length) {
                const done = run.done || 0;
                const part = run.uris.slice(done, done + ADD_CHUNK);
                const unsure = Number.isInteger(run.before);
                if (unsure) await read();
                else if (known && !items) {
                    try {
                        await read();
                    } catch (err) {
                        console.warn(`[WhoAddedThis] Position unknown in ${pl.name}:`, err);
                    }
                }

                if (!unsure || countOf(items, part) < run.before + part.length) {
                    const spot = () => {
                        const after = items.findIndex((item) => item.uid === run.afterUid);
                        const at = findRunIndex(items, run);
                        // Found by the entry behind it, the earlier parts are counted already.
                        const behind =
                            !(run.afterUid && after !== -1) &&
                            run.beforeUid &&
                            items.some((item) => item.uid === run.beforeUid);
                        return Math.min(behind ? at : at + done, items.length);
                    };
                    let index = known && items ? spot() : null;
                    // Added just now, so its own ID is not known yet.
                    if (index > 0 && !items[index - 1].uid) {
                        await read();
                        index = spot();
                    }
                    run.before = items ? countOf(items, part) : null;
                    save();
                    await addToPlaylist(pl, part, items, index, async () => {
                        if (run.before === null) return false;
                        await read();
                        return countOf(items, part) >= run.before + part.length;
                    });
                    if (index !== null) items.splice(index, 0, ...part.map((uri) => ({ uri })));
                }
                run.before = null;
                run.done = done + part.length;
                save();
            }
            run.restored = true;
            save();
        }
    }

    function createEntry(track) {
        return {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            timestamp: Date.now(),
            track,
            removedFromLiked: false,
            removedFromPlaylists: [],
            restored: false,
            restoredAt: null,
        };
    }

    // Writes the removal to the history first and then does it, so there is no moment
    // in which tracks are gone without an undo. Until it is confirmed it is "pending",
    // and an undo then checks what is really missing. Without a history: no removal.
    async function removeRecorded(entry, record, remove) {
        const isNew = !loadHistory().some((item) => item.id === entry.id);
        const store = () => updateHistoryEntry(entry.id, entry);
        const drop = () => {
            entry.removedFromPlaylists.pop();
            if (isNew) deleteHistoryEntry(entry.id);
            else store();
        };
        record.pending = true;
        entry.removedFromPlaylists.push(record);
        if (!(isNew ? addHistoryEntry(entry) : store())) {
            drop();
            throw new Error("history could not be saved");
        }
        try {
            await remove();
        } catch (err) {
            const uids = record.runs.flatMap((run) => run.uids || []);
            let left = null; // unknown
            if (uids.length > 0 && uids.every(Boolean)) {
                try {
                    const items = await getPlaylistItems(record.uri);
                    const present = new Set(items.map((item) => item?.uid));
                    left = uids.filter((uid) => present.has(uid)).length;
                } catch {
                    // It stays pending.
                }
            }
            if (left === uids.length) drop();
            if (left !== 0) throw err;
        }
        record.pending = false;
        store();
    }

    const idsOf = (item) =>
        [item?.uri, item?.linkedFrom?.uri].filter(Boolean).map((uri) => getIdFromUri(uri));

    const saveEntry = (entry) =>
        loadHistory().some((item) => item.id === entry.id)
            ? updateHistoryEntry(entry.id, entry)
            : addHistoryEntry(entry);

    // A playlist that is only made once tracks go there. The address is a stand-in until then.
    let newTargets = 0;
    const newTarget = (name) => ({ isNew: true, uri: `new:${++newTargets}`, id: "", name });

    // The target itself gets the address, so another try does not make a second one.
    async function createTarget(target) {
        const made = await Spicetify.Platform.RootlistAPI.createPlaylist(target.name, {
            before: "start",
        });
        const uri = typeof made === "string" ? made : made?.uri;
        if (!/^spotify:playlist:/.test(uri)) throw new Error("the playlist was not created");
        Object.assign(target, { isNew: false, uri, id: getIdFromUri(uri) });
        playlistIndex.storePlaylistContents({ ...target, own: true, totalLength: 0 }, []);
        playlistIndex.onLocalRestore(uri);
    }

    // Adds the tracks to a playlist and writes it down first. Tracks that are already
    // there are not added again, so an undo can take out exactly what came in.
    // attach puts the record into the entry, detach takes it out again.
    async function addRecorded(entry, target, attach, detach) {
        const isFresh = target.isNew;
        if (isFresh) await createTarget(target);
        const items = isFresh ? [] : await getPlaylistItems(target.uri);
        const present = new Set(items.flatMap(idsOf));
        const uris = urisOf(entry.track).filter((uri) => !present.has(getIdFromUri(uri)));
        const { uri, id, name } = target;
        const record = { uri, id, name, uris, uids: [] };
        const isNew = !loadHistory().some((item) => item.id === entry.id);
        const drop = () => {
            detach();
            if (isNew) deleteHistoryEntry(entry.id);
            else updateHistoryEntry(entry.id, entry);
        };
        attach(record);
        if (!saveEntry(entry)) {
            drop();
            throw new Error("history could not be saved");
        }
        try {
            for (const part of chunks(uris, ADD_CHUNK)) {
                await addToPlaylist(target, part, items, null, async () => {
                    const now = new Set((await getPlaylistItems(uri)).flatMap(idsOf));
                    return part.every((added) => now.has(getIdFromUri(added)));
                });
            }
        } catch (err) {
            // Some of them may have arrived. If they cannot be taken out, the
            // entry stays in the history and can still be undone there.
            await takeOut(record);
            drop();
            throw err;
        }
        if (uris.length > 0) {
            const old = new Set(items.map((item) => item?.uid));
            const now = await getPlaylistItems(uri).catch(() => []);
            record.uids = now.map((item) => item?.uid).filter((uid) => uid && !old.has(uid));
            updateHistoryEntry(entry.id, entry);
            playlistIndex.onLocalRestore(uri);
        }
    }

    // The first half of a move.
    const addMoved = (entry, target) =>
        addRecorded(
            entry,
            target,
            (record) => (entry.movedTo = record),
            () => delete entry.movedTo
        );

    // Takes added tracks out of their new playlist, one entry for each.
    async function takeOut({ uri, uris, uids }) {
        if (uris.length === 0) return;
        const items = await getPlaylistItems(uri);
        const added = new Set(uids);
        const chosen = new Set();
        for (const wanted of uris) {
            const id = getIdFromUri(wanted);
            const same = items.filter((item) => idsOf(item).includes(id) && !chosen.has(item));
            const item = same.find(({ uid }) => added.has(uid)) || same[0];
            if (item) chosen.add(item);
        }
        for (const part of chunks([...chosen], 100)) {
            await Spicetify.Platform.PlaylistAPI.remove(
                uri,
                part.map((item) => ({ uri: item.uri, uid: item.uid || "" }))
            );
        }
        playlistIndex.onLocalRestore(uri);
    }

    // For searching: no accents, no case. Ranks a name: 0 none, 3 the best.
    const searchable = (text) =>
        String(text)
            .replace(/[ıİ]/g, "i")
            .normalize("NFKD")
            .replace(/\p{M}/gu, "")
            .toLowerCase();

    function rankOf(text, words) {
        if (!words.every((word) => text.includes(word))) return 0;
        if (text.startsWith(words[0])) return 3;
        return ` ${text}`.includes(` ${words[0]}`) ? 2 : 1;
    }

    // Every track in a playlist, ready to be searched. Built again after a change.
    const trackSearch = {
        revision: null,
        size: 0,
        rows: [],

        find(words, most) {
            const { revision, trackMeta, trackToPlaylists } = playlistIndex;
            if (this.revision !== revision || this.size !== trackMeta.size) {
                Object.assign(this, { revision, size: trackMeta.size, rows: [] });
                for (const [id, { name, artists, imageUrl }] of trackMeta) {
                    if (!name || !trackToPlaylists.get(id)?.size) continue;
                    const text = searchable(`${name} ${artists || ""}`);
                    this.rows.push({ uri: `spotify:track:${id}`, name, artists, imageUrl, text });
                }
            }
            const found = [[], [], [], []];
            const seen = new Set(); // one song can have several IDs
            for (const row of this.rows) {
                const rank = rankOf(row.text, words);
                if (rank === 0 || seen.has(row.text) || found[rank].length >= most) continue;
                seen.add(row.text);
                found[rank].push(row);
            }
            return [...found[3], ...found[2], ...found[1]].slice(0, most);
        },
    };

    // Adds one track to one playlist, with an entry in the history. Says true if it is
    // in there now.
    async function quickAdd(uri, pl) {
        const track = await describeTracks([uri], []);
        const { entry, failures } = await saveTicks(
            track,
            { [pl.uri]: true },
            undefined,
            new Map([[pl.uri, pl]])
        );
        const failed = failures.length > 0;
        const { name } = pl;
        Spicetify.showNotification(
            failed
                ? t("ticksFailed", { list: name })
                : entry
                  ? `${track.name}: ${t("addedTag", { name })}`
                  : `${name}: ${t("moveHas")}`,
            failed
        );
        return !failed;
    }

    // When each playlist was played last. Spotify keeps that for its own library.
    const lastPlayed = {
        times: new Map(),

        async load() {
            const times = new Map();
            const limit = 200;
            for (let offset = 0; offset < 10000; offset += limit) {
                const page = await Spicetify.Platform.LibraryAPI.getContents({
                    flattenTree: true,
                    offset,
                    limit,
                });
                const items = page?.items || [];
                for (const { uri, lastPlayedAt } of items) {
                    const time = lastPlayedAt ? new Date(lastPlayedAt).getTime() : 0;
                    if (!uri || !(time > 0)) continue;
                    times.set(/:collection(:tracks)?$/.test(uri) ? LIKED_KEY : uri, time);
                }
                if (items.length < limit) break;
            }
            this.times = times;
        },
    };

    // Playlists in the order that was chosen, everywhere the same. Returns a new list.
    function sortLists(rows, keyOf = ({ uri }) => uri) {
        const { listSort, listOrder, listReverse } = userPrefs;
        const { compare } = new Intl.Collator(activeLocaleTag || "en");
        const places = new Map(listOrder.map((key, i) => [key, i]));
        const ofList = (read) => (key) => {
            const pl = playlistIndex.playlists.get(key);
            return pl ? -read(pl) : 0;
        };
        const rank = {
            name: () => 0,
            // One that is newer than your order comes first, like in Spotify.
            own: (key) => places.get(key) ?? (key === LIKED_KEY ? -2 : -1),
            spotify: (key) => playlistIndex.places.get(key) ?? 0,
            played: (key) => -(lastPlayed.times.get(key) || 0),
            added: ofList(lastAddTo),
            size: ofList((pl) => pl.totalLength || 0),
        }[listSort];
        const turn = listReverse && listSort !== "own" ? -1 : 1;
        // Only the play dates know Liked Songs. Elsewhere they stay on top.
        const top = (key) => (key === LIKED_KEY && !["own", "played"].includes(listSort) ? 0 : 1);
        return [...rows].sort((a, b) => {
            const [x, y] = [keyOf(a), keyOf(b)];
            return (
                top(x) - top(y) || turn * (rank(x) - rank(y) || compare(a.name, b.name))
            );
        });
    }

    // "3 days ago", in the language of the panel
    function formatAgo(ts) {
        const minutes = (ts - Date.now()) / 60000;
        const units = [
            ["year", 525600],
            ["month", 43800],
            ["day", 1440],
            ["hour", 60],
            ["minute", 1],
        ];
        const [unit, size] = units.find(([, length]) => -minutes >= length) || units.at(-1);
        return new Intl.RelativeTimeFormat(activeLocaleTag || "en", { numeric: "auto" }).format(
            Math.round(Math.min(0, minutes) / size),
            unit
        );
    }

    // When a playlist was played, and when something was added to it: { text, title } or null
    const listFacts = {
        played(key) {
            const time = lastPlayed.times.get(key);
            return time
                ? { text: formatAgo(time), title: t("playedAgo", { when: formatDate(time) }) }
                : null;
        },
        added(key) {
            const pl = playlistIndex.playlists.get(key);
            const time = pl && lastAddTo(pl);
            return time
                ? { text: formatAgo(time), title: t("addedAgo", { when: formatDate(time) }) }
                : null;
        },
    };

    // Puts one playlist between its new neighbours. shown can be a part of all.
    function moveList(all, shown, key) {
        const rest = all.filter((other) => other !== key);
        const at = shown.indexOf(key);
        const [before, after] = [shown[at - 1], shown[at + 1]].map((other) => rest.indexOf(other));
        rest.splice(before >= 0 ? before + 1 : Math.max(0, after), 0, key);
        // One that cannot be read right now keeps its place for later.
        const known = new Set(rest);
        const others = userPrefs.listOrder.filter((other) => !known.has(other));
        updatePrefs({ listSort: "own", listOrder: [...rest, ...others] });
    }

    const allLists = () =>
        sortLists([...playlistIndex.playlists.values(), { uri: LIKED_KEY, name: t("likedSongs") }]);

    // The playlists you added a track to last, the newest first. The index knows the dates,
    // so what you add in Spotify itself counts too.
    const lastAdds = new WeakMap(); // for each time a playlist is read: { mine, any }
    function lastAddsOf(pl) {
        if (!lastAdds.has(pl)) {
            const last = { mine: 0, any: 0 };
            for (const occurrences of pl.tracksById.values()) {
                for (const occ of occurrences) {
                    if (occ.addedAt > last.any) last.any = occ.addedAt;
                    if (occ.addedAt > last.mine && !isByOther(occ)) last.mine = occ.addedAt;
                }
            }
            lastAdds.set(pl, last);
        }
        return lastAdds.get(pl);
    }
    const lastAddTo = (pl) => lastAddsOf(pl).any;

    function recentPlaylists() {
        const lastAdd = (pl) => lastAddsOf(pl).mine;
        return [...playlistIndex.playlists.values()]
            .filter((pl) => lastAdd(pl) > 0)
            .sort((a, b) => lastAdd(b) - lastAdd(a))
            .map((pl) => pl.uri);
    }

    // Which places have the tracks: uri (or LIKED_KEY) -> "all" or "some"
    function placesOf(track) {
        const uris = urisOf(track);
        const counts = new Map();
        for (const id of new Set(uris.map(getIdFromUri))) {
            for (const uri of playlistIndex.trackToPlaylists.get(id) || []) {
                counts.set(uri, (counts.get(uri) || 0) + 1);
            }
        }
        const liked = track.likedUris?.length || 0;
        if (liked > 0) counts.set(LIKED_KEY, liked);
        return new Map([...counts].map(([key, n]) => [key, n >= uris.length ? "all" : "some"]));
    }

    // Saves the tick boxes: { key: true (add) or false (remove) }, as one entry. If
    // something cannot be added nothing is removed, so a track is never left nowhere.
    // made: the targets of playlists that do not exist yet, by key.
    // Returns { entry, added, removed, failures }.
    async function saveTicks(track, changes, onStep = () => {}, made = new Map()) {
        const entry = createEntry(track);
        const pick = (on) => Object.keys(changes).filter((key) => changes[key] === on);
        const failures = [];
        let added = 0;

        for (const key of pick(true)) {
            onStep(key, "working");
            const pl = made.get(key) || playlistIndex.playlists.get(key);
            try {
                if (key === LIKED_KEY) await likeRecorded(entry);
                else {
                    entry.addedTo ||= [];
                    await addRecorded(
                        entry,
                        pl,
                        (record) => entry.addedTo.push(record),
                        () => entry.addedTo.pop()
                    );
                }
                added++;
                onStep(key, "done");
            } catch (err) {
                console.error(`[WhoAddedThis] Failed to add to ${pl?.name || key}:`, err);
                failures.push(pl?.name || t("likedSongs"));
                onStep(key, "failed");
            }
        }

        const off = pick(false);
        const addFailed = failures.length > 0;
        const ids = urisOf(track).map(getIdFromUri);
        const playlists = off
            .map((key) => playlistIndex.playlists.get(key))
            .filter(Boolean)
            .map((pl) => ({ ...pl, occurrences: playlistIndex.findOccurrences(pl.uri, ids) }));
        const result = await purgeTrack(
            track,
            addFailed
                ? { liked: false, playlists: [], entry }
                : { liked: off.includes(LIKED_KEY), playlists, entry },
            onStep
        );
        return {
            entry: result.entry,
            added,
            addFailed,
            removed: result.removed,
            failures: [...failures, ...result.failures],
        };
    }

    // Only what is not liked yet, so an undo leaves the others liked.
    async function likeRecorded(entry) {
        const known = new Set([
            ...(entry.track.likedUris || []),
            ...(await filterLiked(urisOf(entry.track))),
        ]);
        const uris = urisOf(entry.track).filter((uri) => !known.has(uri));
        if (uris.length === 0) return;
        entry.addedToLiked = [];
        for (const part of chunks(uris, LIKED_CHUNK)) {
            entry.addedToLiked.push(...part);
            const saved = saveEntry(entry);
            try {
                if (!saved) throw new Error("history could not be saved");
                await addToLiked(part);
            } catch (err) {
                entry.addedToLiked.splice(-part.length);
                saveEntry(entry);
                throw err;
            }
            if (part.includes(currentLikedUri)) currentLikedValue = true;
        }
        updateNowPlayingButton();
    }

    // The other half of an undo: what was added goes again. Returns the places that failed.
    async function undoAdded(entry) {
        const failures = [];
        if (entry.addedToLiked?.length > 0 && !entry.addedLikedUndone) {
            try {
                for (const part of chunks(entry.addedToLiked, LIKED_CHUNK)) {
                    await removeFromLiked(part);
                    if (part.includes(currentLikedUri)) currentLikedValue = false;
                }
                updateHistoryEntry(entry.id, { addedLikedUndone: true });
                updateNowPlayingButton();
            } catch (err) {
                console.error("[WhoAddedThis] Failed to take out of Liked Songs:", err);
                failures.push(t("likedSongs"));
            }
        }
        for (const record of [entry.movedTo, ...(entry.addedTo || [])]) {
            if (!record || record.undone) continue;
            try {
                await takeOut(record);
                record.undone = true;
                updateHistoryEntry(entry.id, { movedTo: entry.movedTo, addedTo: entry.addedTo });
            } catch (err) {
                console.error(`[WhoAddedThis] Failed to take out of ${record.name}:`, err);
                failures.push(record.name);
            }
        }
        return failures;
    }

    // Returns { entry, removed, failures, target, moveFailed }. With a target the tracks
    // are added there first. If that fails, they stay where they are.
    async function purgeTrack(
        track,
        { liked, playlists, target = null, entry = createEntry(track) },
        onStep = () => {}
    ) {
        const uris = urisOf(track);
        const failures = [];
        let removed = 0;

        if (target) {
            try {
                await addMoved(entry, target);
            } catch (err) {
                console.error(`[WhoAddedThis] Failed to add to ${target.name}:`, err);
                return { entry: null, removed, failures: [target.name], target, moveFailed: true };
            }
        }

        if (liked) {
            onStep(LIKED_KEY, "working");
            try {
                for (const part of chunks(track.likedUris || uris, LIKED_CHUNK)) {
                    const old = { likedUris: entry.likedUris, first: !entry.removedFromLiked };
                    const isNew = !loadHistory().some((item) => item.id === entry.id);
                    // Also written down first. Liking a track twice changes nothing.
                    entry.likedUris = [...(entry.likedUris || []), ...part];
                    entry.removedFromLiked = true;
                    const undoNote = () => {
                        entry.likedUris = old.likedUris;
                        entry.removedFromLiked = !old.first;
                        if (isNew) deleteHistoryEntry(entry.id);
                        else updateHistoryEntry(entry.id, entry);
                    };
                    const saved = isNew
                        ? addHistoryEntry(entry)
                        : updateHistoryEntry(entry.id, entry);
                    try {
                        if (!saved) throw new Error("history could not be saved");
                        await removeFromLiked(part);
                    } catch (err) {
                        undoNote();
                        throw err;
                    }
                    if (old.first) removed++;
                    if (part.includes(currentLikedUri)) currentLikedValue = false;
                }
                updateNowPlayingButton();
                onStep(LIKED_KEY, "done");
            } catch (err) {
                console.error("[WhoAddedThis] Failed to remove from Liked Songs:", err);
                failures.push(t("likedSongs"));
                onStep(LIKED_KEY, "failed");
            }
        }

        for (const pl of playlists) {
            onStep(pl.uri, "working");
            try {
                const { occurrences, runs } = await getFreshOccurrences(pl, track);
                if (occurrences.length > 0) {
                    const record = {
                        uri: pl.uri,
                        id: pl.id,
                        name: pl.name,
                        count: occurrences.length,
                        runs,
                    };
                    await removeRecorded(entry, record, () =>
                        removeFromPlaylist(pl, occurrences, uris)
                    );
                    removed++;
                }
                playlistIndex.onLocalRemove(pl.uri, uris.map(getIdFromUri));
                onStep(pl.uri, "done");
            } catch (err) {
                console.error(`[WhoAddedThis] Failed to remove from ${pl.name}:`, err);
                failures.push(pl.name);
                onStep(pl.uri, "failed");
            }
        }

        const any =
            entry.removedFromLiked ||
            entry.removedFromPlaylists.length > 0 ||
            entry.movedTo?.uris.length > 0 ||
            entry.addedToLiked?.length > 0 ||
            entry.addedTo?.some((record) => record.uris.length > 0);
        if (!any) deleteHistoryEntry(entry.id);
        if (stats.record(entry)) updateHistoryEntry(entry.id, entry);
        return { entry: any ? entry : null, removed, failures, target };
    }

    // "joined": it belongs to someone else, "shared": yours, but others are in it too.
    function crowdOf(playlistUri) {
        const pl = playlistIndex.playlists.get(playlistUri);
        if (!pl) return null;
        if (!pl.own) return "joined";
        return isShared(playlistUri) ? "shared" : null;
    }

    const crowdPref = (crowd) => (crowd === "joined" ? "cleanJoined" : "cleanShared");
    // What is removed there is gone for others too, so the user has to allow it first.
    const isHeld = (playlistUri) => {
        const crowd = crowdOf(playlistUri);
        return Boolean(crowd) && !userPrefs[crowdPref(crowd)];
    };

    // Every track that is in one playlist more than once. Playlists that are locked, or
    // held back because others use them, are marked.
    // Local files have no track ID, so they cannot be compared.
    function findDuplicates() {
        return [...playlistIndex.playlists.values()]
            .map((pl) => ({
                uri: pl.uri,
                id: pl.id,
                name: pl.name,
                imageUrl: pl.imageUrl,
                locked: isProtected(pl.uri),
                crowd: crowdOf(pl.uri),
                held: isHeld(pl.uri),
                tracks: digestOf(pl).copies,
            }))
            .filter((group) => group.tracks.length > 0)
            .sort((a, b) => a.name.localeCompare(b.name, activeLocaleTag || "en"));
    }

    // Removes single entries. Unlike purgeTrack, this has no fallback: the Web API can
    // only remove all copies of a track, and an old index could point at the wrong one.
    // Such a playlist counts as failed and stays as it is. pick chooses the entries from
    // the playlist as it is now, describe is what the history shows for them.
    // cleanup says for the history which kind it was, with which filter. With a target the
    // tracks are added there first. If that fails, they stay where they are.
    async function purgeGroups(groups, cleanup, pick, describe, onStep, target = null) {
        const entry = { ...createEntry({ name: "", artists: "" }), cleanup };
        const failures = [];
        const gone = [];

        if (target) {
            // What is in the target already stays there.
            groups = groups.filter(({ uri }) => uri !== target.uri && !isProtected(uri));
            entry.track = describe(groups.flatMap(({ tracks }) => tracks));
            try {
                if (groups.length > 0) await addMoved(entry, target);
            } catch (err) {
                console.error(`[WhoAddedThis] Failed to add to ${target.name}:`, err);
                return { entry: null, removed: 0, failures: [target.name], target, moveFailed: true };
            }
        }

        for (const group of groups) {
            if (isProtected(group.uri)) continue;
            const { track } = entry;
            try {
                const items = await getPlaylistItems(group.uri);
                const pl = playlistIndex.playlists.get(group.uri) || group;
                playlistIndex.storePlaylistContents({ ...pl, totalLength: items.length }, items);
                const extras = new Map();
                for (const { uri, uid } of pick(group, items)) {
                    if (!uid) throw new Error("entry without uid");
                    extras.set(uid, { uri, uid });
                }
                if (extras.size === 0) continue;

                const isExtra = (item) => extras.has(item?.uid);
                const record = {
                    uri: group.uri,
                    id: group.id,
                    name: group.name,
                    count: extras.size,
                    runs: describeRuns(items, isExtra),
                };
                const leaving = [...gone, ...extras.values()];
                entry.track = describe(leaving);
                await removeRecorded(entry, record, async () => {
                    for (const part of chunks([...extras.values()], 100)) {
                        await Spicetify.Platform.PlaylistAPI.remove(group.uri, part);
                    }
                });
                gone.push(...extras.values());
                onStep(group.uri, true);

                const rest = items.filter((item) => !isExtra(item));
                playlistIndex.storePlaylistContents({ ...pl, totalLength: rest.length }, rest);
                playlistIndex.markDirty(group.uri);
                playlistIndex.scheduleSync();
            } catch (err) {
                console.error(`[WhoAddedThis] Failed to clean up ${group.name}:`, err);
                failures.push(group.name);
                onStep(group.uri, false);
                const cutOff = entry.removedFromPlaylists.at(-1)?.uri === group.uri;
                if (cutOff) {
                    playlistIndex.markDirty(group.uri);
                    playlistIndex.scheduleSync();
                } else {
                    entry.track = track;
                    updateHistoryEntry(entry.id, entry);
                }
            }
        }
        const any = entry.removedFromPlaylists.length > 0 || entry.movedTo?.uris.length > 0;
        if (!any && target) deleteHistoryEntry(entry.id);
        if (stats.record(entry)) updateHistoryEntry(entry.id, entry);
        const result = { entry: any ? entry : null, removed: gone.length, failures };
        return target ? { ...result, target } : result;
    }

    // Keeps one copy of each track, see copiesIn.
    function purgeDuplicates(groups, onStep = () => {}) {
        return purgeGroups(
            groups,
            { kind: "copies" },
            (group) => {
                const ticked = new Set(
                    group.tracks.flatMap(({ copies }) => copies.map(({ uri }) => uri))
                );
                return digestOf(playlistIndex.playlists.get(group.uri))
                    .copies.filter(({ copies }) => copies.some(({ uri }) => ticked.has(uri)))
                    .flatMap(({ copies }) => copies.slice(1));
            },
            (gone) => ({ name: t("copiesCount", { count: gone.length }), artists: "" }),
            onStep
        );
    }

    // Removes exactly the entries that were ticked. IDs of entries can change between two
    // starts of Spotify: then the entry has to be at its old place, or be the only one.
    function purgePicked(groups, cleanup, target = null, onStep = () => {}) {
        return purgeGroups(
            groups,
            cleanup,
            (group, items) =>
                group.tracks.map((track) => {
                    const same = items.filter((item) => item?.uri === track.uri);
                    const item =
                        same.find(({ uid }) => uid && uid === track.uid) ||
                        same.find((other) => other === items[track.index]) ||
                        (same.length === 1 ? same[0] : null);
                    if (!item) throw new Error("the playlist has changed");
                    return item;
                }),
            (gone) => {
                const uris = [...new Set(gone.map(({ uri }) => uri))];
                const names = uris.map((uri) => playlistIndex.trackMeta.get(getIdFromUri(uri)));
                return {
                    name: t("tracksFound", { count: gone.length }),
                    artists: names
                        .map((meta) => meta?.name)
                        .filter(Boolean)
                        .slice(0, 20)
                        .join(", "),
                    uris,
                };
            },
            onStep,
            target
        );
    }

    // -------------------------------------------------------------------------
    // Cleanup: other versions, unplayable, forgotten and common tracks
    // -------------------------------------------------------------------------

    // Every entry of a playlist once, in order. A relinked track is listed under two
    // IDs: entries that share one have the same root, so they are the same track.
    // wanted sorts out by the entry itself, before its details are put together.
    function entriesOf(pl, wanted = () => true) {
        const roots = new Map();
        for (const [id, occurrences] of pl.tracksById) {
            const known = occurrences.find((occ) => roots.has(occ));
            const root = known ? roots.get(known) : id;
            for (const occ of occurrences) if (!roots.has(occ)) roots.set(occ, root);
        }
        return [...roots]
            .filter(([occ]) => occ.uri.startsWith("spotify:track:") && wanted(occ))
            .sort(([a], [b]) => a.index - b.index)
            .map(([occ, root]) => ({
                name: t("unknownTrack"),
                artists: "",
                ...playlistIndex.trackMeta.get(getIdFromUri(occ.uri)),
                ...occ,
                root,
                key: `${pl.uri}|${occ.uid || occ.index}`,
                playlist: pl.uri,
            }));
    }

    // What a release adds to a title. Live, remix, acoustic and the like stay in the
    // title, because those are other recordings.
    const RELEASE_WORDS =
        /\b(re-?master(ed)?|(single|album|original|mono|stereo|lp|ep|explicit|clean|radio) (version|edit|mix)|deluxe|bonus track|anniversary|mono|stereo|explicit|feat\.?|ft\.?|featuring)(?!\w)/;
    const OTHER_RECORDING =
        /\b(live|remix|acoustic|instrumental|karaoke|demo|cover|sped|slowed|orchestral|session|unplugged)\b/;

    function songKey({ name, artists }) {
        const plain = (text) =>
            text
                .normalize("NFKD")
                .replace(/\p{M}/gu, "")
                .toLowerCase();
        const drop = (whole, inner) =>
            RELEASE_WORDS.test(inner) && !OTHER_RECORDING.test(inner) ? " " : whole;
        const title = plain(name)
            .replace(/[([]([^)\]]*)[)\]]/g, drop)
            .replace(/\s[-–—]\s(.*)$/, drop)
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim();
        const artist = plain(artists.split(", ")[0]).trim();
        return title && artist ? `${artist}|${title}` : null;
    }

    // Spotify can give one recording several IDs, for example when an album is uploaded
    // again. Then the title, all artists, the album and the length are the same.
    // A clean edition of an explicit track is another recording.
    const recordingKey = ({ name, artists, album, duration, explicit }) =>
        duration && name && album
            ? [name, artists, album, Boolean(explicit)].join("|").toLowerCase()
            : null;

    // Marks the entries that are the same recording with the same value.
    function markRecordings(entries) {
        const links = new Map();
        const rootOf = (id) => {
            while (links.has(id)) id = links.get(id);
            return id;
        };
        const recordings = new Map();
        for (const entry of entries) {
            const key = recordingKey(entry);
            if (!key) continue;
            if (!recordings.has(key)) recordings.set(key, []);
            recordings.get(key).push(entry);
        }
        for (const same of recordings.values()) {
            if (same.length < 2) continue;
            let [first] = same.sort((a, b) => a.duration - b.duration);
            for (const entry of same) {
                if (entry.duration - first.duration > COPY_GAP_MS) first = entry;
                const [a, b] = [rootOf(first.root), rootOf(entry.root)];
                if (a !== b) links.set(b, a);
            }
        }
        for (const entry of entries) entry.recording = rootOf(entry.root);
    }

    // The first copy stays, or the first one that can be played.
    function copiesIn(pl, entries) {
        const recordings = new Map();
        for (const entry of entries) {
            if (!recordings.has(entry.recording)) recordings.set(entry.recording, []);
            recordings.get(entry.recording).push(entry);
        }
        return [...recordings.values()]
            .filter((copies) => copies.length > 1)
            .map((all) => {
                const stays = all.find((entry) => !entry.unplayable) || all[0];
                const copies = [stays, ...all.filter((entry) => entry !== stays)];
                const id = getIdFromUri(stays.uri);
                return {
                    ...stays,
                    id,
                    key: `${pl.uri}|${id}`,
                    copies,
                    indexes: copies.map((entry) => entry.index),
                    extra: copies.length - 1,
                };
            })
            .sort((a, b) => a.index - b.index);
    }

    const cleanupGroup = (pl, tracks) => ({
        uri: pl.uri,
        id: pl.id,
        name: pl.name,
        imageUrl: pl.imageUrl,
        tracks,
    });

    const openPlaylists = () =>
        [...playlistIndex.playlists.values()]
            .filter((pl) => !isProtected(pl.uri))
            .sort((a, b) => a.name.localeCompare(b.name, activeLocaleTag || "en"));

    // Tracks with their own IDs that are most likely one song: same main artist, same
    // title without the release, and nearly the same length.
    function versionsIn(pl, entries) {
        const songs = new Map();
        for (const entry of entries) {
            const key = entry.duration ? songKey(entry) : null;
            if (!key) continue;
            if (!songs.has(key)) songs.set(key, []);
            songs.get(key).push(entry);
        }
        const tracks = [];
        for (const [key, same] of songs) {
            if (same.length < 2) continue;
            const byLength = same.sort((a, b) => a.duration - b.duration);
            while (byLength.length > 0) {
                const { duration } = byLength[0];
                const end = byLength.findIndex((e) => e.duration - duration > VERSION_GAP_MS);
                const set = byLength.splice(0, end === -1 ? byLength.length : end);
                if (new Set(set.map((entry) => entry.recording)).size < 2) continue;
                set.sort((a, b) => a.index - b.index);
                const song = `${pl.uri}|${key}|${duration}`;
                tracks.push(...set.map((entry) => ({ ...entry, song })));
            }
        }
        return tracks;
    }

    // What the cleanup needs to know about a playlist. Worked out once for each time it
    // is read, because a large library takes a while.
    const digests = new WeakMap();

    const isByOther = ({ addedBy }) =>
        Boolean(addedBy && indexStore.userUri && addedBy !== indexStore.userUri);

    function digestOf(pl) {
        if (!digests.has(pl)) {
            const entries = entriesOf(pl);
            markRecordings(entries);
            digests.set(pl, {
                copies: copiesIn(pl, entries),
                unplayable: entries.filter((entry) => entry.unplayable),
                dated: entries
                    .filter((entry) => entry.addedAt)
                    .map((entry) => ({ addedAt: entry.addedAt, key: kept.key(entry) })),
                versions: versionsIn(pl, entries),
                others: entries.filter(isByOther),
            });
        }
        return digests.get(pl);
    }

    // Your own playlists, or the ones of others that you can edit. Those only come when
    // asked for: what goes there is gone for the people it belongs to.
    const playlistsOf = (joined = false) =>
        openPlaylists().filter((pl) => pl.own === !joined);

    const digestGroups = (kind, joined) =>
        playlistsOf(joined)
            .map((pl) => cleanupGroup(pl, digestOf(pl)[kind]))
            .filter((group) => group.tracks.length > 0);

    const findVersions = (joined) => digestGroups("versions", joined);
    const findUnplayable = (joined) => digestGroups("unplayable", joined);
    const findOthers = (joined) => digestGroups("others", joined);

    const isByMe = ({ addedBy }) => Boolean(addedBy) && addedBy === indexStore.userUri;
    const findMine = (joined) =>
        playlistsOf(joined)
            .map((pl) => cleanupGroup(pl, entriesOf(pl, isByMe)))
            .filter((group) => group.tracks.length > 0);

    // Tracks the user chose to keep are not asked about again.
    const kept = {
        load() {
            try {
                const saved = JSON.parse(localStorage.getItem(KEPT_STORAGE_KEY));
                return new Set(Array.isArray(saved) ? saved : []);
            } catch {
                return new Set();
            }
        },
        key: (entry) => `${entry.playlist}|${entry.root}`,
        set(entry, on) {
            const all = this.load();
            if (on) all.add(this.key(entry));
            else all.delete(this.key(entry));
            try {
                localStorage.setItem(KEPT_STORAGE_KEY, JSON.stringify([...all]));
            } catch {
                // Storage is full: it is asked again next time
            }
        },
    };

    // Says for a date if a track from then counts as forgotten.
    function forgottenTest() {
        const { forgottenYears, forgottenIn } = userPrefs;
        if (forgottenIn !== null) {
            const [from, to] = [0, 1].map((n) => new Date(forgottenIn + n, 0, 1).getTime());
            return (time) => time >= from && time < to;
        }
        const limit = new Date();
        limit.setFullYear(limit.getFullYear() - forgottenYears);
        return (time) => time < limit.getTime();
    }

    // The calendar years in which tracks were added, the latest first.
    function yearsAdded(joined) {
        const years = new Set();
        for (const pl of playlistsOf(joined)) {
            for (const { addedAt } of digestOf(pl).dated) years.add(new Date(addedAt).getFullYear());
        }
        return [...years].sort((a, b) => b - a);
    }

    function findForgotten(joined) {
        const matches = forgottenTest();
        const keep = kept.load();
        return playlistsOf(joined)
            .map((pl) =>
                cleanupGroup(
                    pl,
                    entriesOf(pl, (occ) => occ.addedAt && matches(occ.addedAt)).filter(
                        (entry) => !keep.has(kept.key(entry))
                    )
                )
            )
            .filter((group) => group.tracks.length > 0);
    }

    // What was kept and is still in its playlist, by name.
    function findKept() {
        const keep = kept.load();
        const lists = new Set([...keep].map((key) => key.split("|")[0]));
        const found = new Map(); // a track that is in there twice was kept once
        for (const uri of lists) {
            const pl = playlistIndex.playlists.get(uri);
            for (const entry of pl ? entriesOf(pl) : []) {
                const key = kept.key(entry);
                if (keep.has(key) && !found.has(key)) found.set(key, entry);
            }
        }
        return [...found.values()].sort((a, b) =>
            a.name.localeCompare(b.name, activeLocaleTag || "en")
        );
    }

    // The tracks of one playlist, all of them or what a filter leaves. Of the duplicates
    // only the extra copies.
    function findIn(uri, filter = "all") {
        const pl = playlistIndex.playlists.get(uri);
        if (!pl) return [];
        const digest = digestOf(pl);
        const keep = kept.load();
        const matches = forgottenTest();
        const tracks = {
            all: () => entriesOf(pl),
            copies: () =>
                digest.copies
                    .flatMap(({ copies }) => copies.slice(1))
                    .sort((a, b) => a.index - b.index),
            versions: () => digest.versions,
            unplayable: () => digest.unplayable,
            forgotten: () =>
                entriesOf(pl, (occ) => occ.addedAt && matches(occ.addedAt)).filter(
                    (entry) => !keep.has(kept.key(entry))
                ),
        }[filter]();
        return tracks.length > 0 ? [cleanupGroup(pl, tracks)] : [];
    }

    // The entries of the second playlist that the first one has too.
    function findCommon(firstUri, secondUri) {
        const first = playlistIndex.playlists.get(firstUri);
        const second = playlistIndex.playlists.get(secondUri);
        if (!first || !second || first === second || isProtected(secondUri)) return [];
        const shared = new Set();
        for (const [id, occurrences] of second.tracksById) {
            if (first.tracksById.has(id)) for (const occ of occurrences) shared.add(occ.index);
        }
        const lengths = new Map(); // of each recording in the first one
        for (const entry of entriesOf(first)) {
            const key = recordingKey(entry);
            if (key) lengths.set(key, [...(lengths.get(key) || []), entry.duration]);
        }
        const tracks = entriesOf(second).filter(
            (entry) =>
                shared.has(entry.index) ||
                lengths
                    .get(recordingKey(entry))
                    ?.some((length) => Math.abs(length - entry.duration) <= COPY_GAP_MS)
        );
        return tracks.length > 0 ? [cleanupGroup(second, tracks)] : [];
    }

    const countTracks = (groups) => groups.reduce((sum, { tracks }) => sum + tracks.length, 0);

    // How much there is of each kind. Kept until the index or a setting changes.
    const cleanupCounts = {
        stamp: null,
        value: null,
        preparing: null,

        isReady: () => openPlaylists().every((pl) => digests.has(pl)),

        // Reads the playlists in small steps, so Spotify never stops for it.
        prepare() {
            this.preparing ??= (async () => {
                let since = Date.now();
                for (const pl of openPlaylists()) {
                    digestOf(pl);
                    if (Date.now() - since < 12) continue;
                    await new Promise((resolve) => setTimeout(resolve, 0));
                    since = Date.now();
                }
            })().finally(() => (this.preparing = null));
            return this.preparing;
        },

        read() {
            const { protectedPlaylists, findVersions: on } = userPrefs;
            const stamp = [
                playlistIndex.revision,
                Object.keys(protectedPlaylists).join(),
                on,
                userPrefs.forgottenYears,
                userPrefs.forgottenIn,
                userPrefs.cleanShared,
                userPrefs.cleanJoined,
                kept.load().size,
                dayKey(Date.now()),
            ].join("|");
            if (this.stamp !== stamp) {
                this.stamp = stamp;
                const matches = forgottenTest();
                const keep = kept.load();
                const songs = on ? findVersions().flatMap((group) => group.tracks) : [];
                this.value = {
                    copies: findDuplicates()
                        .filter((group) => !group.locked && !group.held)
                        .flatMap((group) => group.tracks)
                        .reduce((sum, track) => sum + track.extra, 0),
                    versions: new Set(songs.map((track) => track.song)).size,
                    unplayable: countTracks(findUnplayable()),
                    others: countTracks(findOthers()),
                    forgotten: playlistsOf().reduce(
                        (sum, pl) =>
                            sum +
                            digestOf(pl).dated.filter(
                                ({ addedAt, key }) => matches(addedAt) && !keep.has(key)
                            ).length,
                        0
                    ),
                };
            }
            return this.value;
        },
    };

    // -------------------------------------------------------------------------
    // People and shared playlists
    // -------------------------------------------------------------------------

    // Playlist entries often come with the address of who added them, but no name.
    const people = {
        known: null, // uri: { name, image }
        asked: new Set(),
        listeners: new Set(),

        load() {
            if (this.known) return this.known;
            let saved = null;
            try {
                saved = JSON.parse(localStorage.getItem(PEOPLE_STORAGE_KEY));
            } catch {
                // Ask again
            }
            const all = saved && typeof saved === "object" ? Object.entries(saved) : [];
            this.known = new Map(all.filter(([, person]) => typeof person?.name === "string"));
            return this.known;
        },

        get(uri) {
            return this.load().get(uri) || { name: t("someone"), image: "" };
        },

        // Without a picture the one from before stays.
        set(uri, name, image) {
            if (!name) return;
            const old = this.load().get(uri);
            const url = normalizeImageUrl(image);
            const next = { name, image: /^https:/.test(url) ? url : old?.image };
            if (old && old.name === next.name && old.image === next.image) return;
            this.known.set(uri, next);
            try {
                localStorage.setItem(
                    PEOPLE_STORAGE_KEY,
                    JSON.stringify(Object.fromEntries(this.known))
                );
            } catch {
                // Storage is full: the name lasts until the next start
            }
        },

        async ask(uri) {
            const id = encodeURIComponent(getIdFromUri(uri));
            // Without this one that never answers would hold up all the others.
            const get = (url) =>
                Promise.race([
                    Promise.resolve(Spicetify.CosmosAsync.get(url)).catch(() => null),
                    new Promise((resolve) => setTimeout(resolve, 8000, null)),
                ]);
            // Where Spotify's own profile page gets it from.
            const profile = await get(
                `https://spclient.wg.spotify.com/user-profile-view/v3/profile/${id}`
            );
            if (profile?.name) return [profile.name, profile.image_url];
            await this.askPlaylist(uri);
            if (this.load().has(uri)) return [];
            const user = await get(`https://api.spotify.com/v1/users/${id}`);
            return [user?.display_name, user?.images?.[0]?.url];
        },

        // A playlist knows the names of everyone who is in it.
        async askPlaylist(uri) {
            const api = Spicetify.Platform.PlaylistAPI;
            if (typeof api.getMetadata !== "function") return;
            const pl = [...playlistIndex.playlists.values()].find((one) =>
                digestOf(one).others.some((entry) => entry.addedBy === uri)
            );
            if (!pl || this.asked.has(pl.uri)) return;
            this.asked.add(pl.uri);
            try {
                this.learn(await api.getMetadata(pl.uri));
            } catch {
                // The next source may know
            }
        },

        learn(metadata) {
            for (const member of metadata?.collaborators?.items || []) {
                const user = member?.user;
                if (user?.uri) {
                    this.set(user.uri, user.displayName || user.name, user.images?.[0]?.url);
                }
            }
        },

        // Looks up names and pictures that are missing, each person once per start.
        async want(uris) {
            const missing = [...new Set(uris)].filter(
                (uri) => uri && !this.load().get(uri)?.image && !this.asked.has(uri)
            );
            for (const uri of missing) this.asked.add(uri);
            const next = async () => {
                while (missing.length > 0) {
                    const uri = missing.shift();
                    this.set(uri, ...(await this.ask(uri)));
                    for (const fn of this.listeners) fn();
                }
            };
            await Promise.all([next(), next(), next()]);
        },
    };

    // Making a formatter is slow, and a long playlist needs thousands of dates.
    const dayFormats = new Map();
    function formatDay(ts) {
        const locale = activeLocaleTag || "en";
        if (!dayFormats.has(locale)) {
            dayFormats.set(
                locale,
                new Intl.DateTimeFormat(locale, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                })
            );
        }
        return dayFormats.get(locale).format(new Date(ts));
    }

    // Your own playlist can have guests who never added anything. Only its own page says so.
    const guests = new Map(); // playlist uri: is anyone else in it

    async function learnShared(playlists) {
        const api = Spicetify.Platform.PlaylistAPI;
        if (typeof api.getMetadata !== "function") return;
        const asking = playlists
            .filter(({ uri }) => !guests.has(uri))
            .map(async ({ uri }) => {
                try {
                    const metadata = await api.getMetadata(uri);
                    people.learn(metadata);
                    const count = metadata?.collaborators?.count;
                    if (typeof count === "number") {
                        guests.set(uri, count > 1);
                        playlistIndex.revision++;
                    }
                } catch {
                    // Then the index decides
                }
            });
        // The panel does not wait long for this.
        if (asking.length > 0) {
            await Promise.race([
                Promise.all(asking),
                new Promise((resolve) => setTimeout(resolve, 1000)),
            ]);
        }
    }

    function isShared(playlistUri) {
        const pl = playlistIndex.playlists.get(playlistUri);
        if (!pl) return false;
        return Boolean(pl.open) || (guests.get(playlistUri) ?? Boolean(pl.mixed));
    }

    const restoringEntries = new Set();

    // Returns the places that failed, or null if this entry is already being
    // (or has been) restored. Each place is marked once it is back, so trying
    // again after a partial failure never adds the track twice.
    async function restoreEntry(source, onProgress = () => {}) {
        const entry = loadHistory().find((item) => item.id === source.id) || source;
        if (entry.restored || restoringEntries.has(entry.id)) return null;
        restoringEntries.add(entry.id);
        // Still set at the next start? Then Spotify was closed in between.
        updateHistoryEntry(entry.id, { restoring: true });
        const failures = [];

        try {
            if (entry.removedFromLiked && !entry.likedRestored) {
                try {
                    const uris = entry.likedUris || [entry.track.uri];
                    for (const part of chunks(uris, LIKED_CHUNK)) await addToLiked(part);
                    entry.likedRestored = true;
                    updateHistoryEntry(entry.id, { likedRestored: true });
                    stats.undo(entry, LIKED_KEY, entry.likedCounted);
                    if (uris.includes(currentLikedUri)) currentLikedValue = true;
                    updateNowPlayingButton();
                } catch (err) {
                    console.error("[WhoAddedThis] Failed to restore to Liked Songs:", err);
                    failures.push(t("likedSongs"));
                }
            }

            const playlists = entry.removedFromPlaylists || [];
            const report = () => {
                const runs = playlists.flatMap((pl) => pl.runs || []);
                const sum = (count) => runs.reduce((all, run) => all + count(run), 0);
                onProgress({
                    done: sum((run) => (run.restored ? run.uris.length : run.done || 0)),
                    total: sum((run) => run.uris.length),
                    playlists,
                });
            };
            report();
            for (const pl of playlists) {
                if (pl.restored) continue;
                try {
                    const save = () => {
                        updateHistoryEntry(entry.id, { removedFromPlaylists: playlists });
                        report();
                    };
                    // Entries saved before 1.0.0 only have a count.
                    pl.runs ||= [
                        { uris: Array.from({ length: pl.count || 1 }, () => entry.track.uri) },
                    ];
                    await restoreToPlaylist(pl, pl.runs, save);
                    pl.restored = true;
                    save();
                    stats.undo(entry, pl.uri, pl.counted);
                    playlistIndex.onLocalRestore(pl.uri);
                } catch (err) {
                    console.error(`[WhoAddedThis] Failed to restore to ${pl.name}:`, err);
                    failures.push(pl.name);
                }
            }

            // Only once it is back everywhere. Before that the new place may be the last one.
            if (failures.length === 0) failures.push(...(await undoAdded(entry)));

            if (failures.length === 0) {
                updateHistoryEntry(entry.id, { restored: true, restoredAt: Date.now() });
                stats.undoSongs(entry);
            }
            return failures;
        } finally {
            updateHistoryEntry(entry.id, { restoring: false });
            restoringEntries.delete(entry.id);
        }
    }

    // Finishes an undo that was cut off when Spotify closed.
    async function resumeRestores() {
        for (const entry of loadHistory()) {
            if (!entry.restoring || entry.restored || restoringEntries.has(entry.id)) continue;
            Spicetify.showNotification(t("restoreResumed"));
            const failures = await restoreEntry(entry);
            if (failures) notifyRestored(entry, failures);
        }
    }

    function notifyRestored(entry, failures) {
        if (failures.length === 0) {
            Spicetify.showNotification(
                t("restoredSuccess", { name: entry.track?.name || t("unknownTrack") })
            );
        } else {
            Spicetify.showNotification(t("restoredPartial", { list: failures.join(", ") }), true);
        }
    }

    // -------------------------------------------------------------------------
    // Saved Index (IndexedDB: localStorage is too small and shared with Spotify)
    // -------------------------------------------------------------------------
    const INDEX_PART = 25; // playlists read at once
    const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

    // A short stand-in for the contents of a playlist, to see whether any of it changed.
    function fingerprint(items) {
        let a = 0xdeadbeef;
        let b = 0x41c6ce57;
        for (const item of items) {
            const text = [
                item?.uri,
                item?.uid,
                item?.linkedFrom?.uri,
                item?.addedAt,
                item?.addedBy?.uri,
                item?.isPlayable,
                item?.name,
                (item?.artists || []).map(({ name }) => name),
                item?.album?.name,
                item?.album?.images?.[0]?.url,
                item?.duration?.milliseconds,
                item?.isExplicit,
            ].join("\n");
            for (let i = 0; i < text.length; i++) {
                const code = text.charCodeAt(i);
                a = Math.imul(a ^ code, 2654435761);
                b = Math.imul(b ^ code, 1597334677);
            }
            // Where one track ends, so two lists cannot run together.
            a = Math.imul(a ^ (a >>> 16), 2246822507);
            b = Math.imul(b ^ (b >>> 13), 3266489909);
        }
        return `${items.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
    }

    // Until when every saved playlist was compared with Spotify, for each account
    const checkedUntil = {
        all() {
            try {
                return JSON.parse(localStorage.getItem(CHECKED_STORAGE_KEY)) || {};
            } catch {
                return {};
            }
        },
        read: () => Number(checkedUntil.all()[indexStore.userUri]) || 0,
        write(time) {
            try {
                const all = { ...this.all(), [indexStore.userUri]: time };
                localStorage.setItem(CHECKED_STORAGE_KEY, JSON.stringify(all));
            } catch {
                // They are only read once more after the next start.
            }
        },
    };

    const indexStore = {
        dbPromise: null,
        userUri: null,

        open() {
            this.dbPromise ??= new Promise((resolve) => {
                // Never let a stuck database hold up the scan.
                const timer = setTimeout(() => resolve(null), 3000);
                const finish = (db) => {
                    clearTimeout(timer);
                    resolve(db);
                };
                try {
                    const request = indexedDB.open(INDEX_DB_NAME, 4);
                    request.onupgradeneeded = () => {
                        // Older entries do not say who added a track and when: scan once more.
                        if (request.result.objectStoreNames.contains("playlists")) {
                            request.result.deleteObjectStore("playlists");
                        }
                        request.result.createObjectStore("playlists", { keyPath: "key" });
                    };
                    request.onsuccess = () => finish(request.result);
                    request.onerror = () => finish(null);
                } catch {
                    finish(null);
                }
            });
            return this.dbPromise;
        },

        // Accounts on the same computer are kept apart.
        key(playlistUri) {
            return `${this.userUri}|${playlistUri}`;
        },

        // Hands over the saved playlists in parts, so a very large index never holds up
        // Spotify.
        async load(onPart) {
            this.userUri = await getCurrentUserUri();
            const db = this.userUri && (await this.open());
            if (!db) return;
            const end = this.key("\uffff");
            let after = this.key("");
            while (true) {
                const records = await new Promise((resolve) => {
                    try {
                        const request = db
                            .transaction("playlists")
                            .objectStore("playlists")
                            .getAll(IDBKeyRange.bound(after, end, true), INDEX_PART);
                        request.onsuccess = () => resolve(request.result);
                        request.onerror = () => resolve([]);
                    } catch {
                        resolve([]);
                    }
                });
                onPart(records);
                if (records.length < INDEX_PART) return;
                after = records.at(-1).key;
                await pause();
            }
        },

        async write(change) {
            const db = this.userUri && (await this.open());
            if (!db) return;
            try {
                change(db.transaction("playlists", "readwrite").objectStore("playlists"));
            } catch (err) {
                console.warn("[WhoAddedThis] Could not save the index:", err);
            }
        },

        save(entry, meta) {
            return this.write((store) => store.put({ ...entry, meta, key: this.key(entry.uri) }));
        },

        remove(playlistUri) {
            return this.write((store) => store.delete(this.key(playlistUri)));
        },

        clear() {
            return this.write((store) =>
                store.delete(IDBKeyRange.bound(this.key(""), this.key("\uffff")))
            );
        },

        // About what it takes up on disk, in bytes. Each playlist is only measured again
        // after a change.
        sizes: new WeakMap(),
        async size() {
            const plain = (_, value) => (value instanceof Map ? [...value] : value);
            let sum = 0;
            let since = Date.now();
            for (const pl of [...playlistIndex.playlists.values()]) {
                if (!this.sizes.has(pl)) {
                    const meta = [...pl.tracksById.keys()].map((id) => [
                        id,
                        playlistIndex.trackMeta.get(id),
                    ]);
                    this.sizes.set(pl, new Blob([JSON.stringify([pl, meta], plain)]).size);
                    if (Date.now() - since > 12) {
                        await pause();
                        since = Date.now();
                    }
                }
                sum += this.sizes.get(pl);
            }
            return sum;
        },
    };

    // -------------------------------------------------------------------------
    // Playlist Index (saved between sessions, reads only what changed)
    // -------------------------------------------------------------------------
    const playlistIndex = {
        places: new Map(), // the order in Spotify: uri -> place
        playlists: new Map(),
        trackToPlaylists: new Map(),
        trackMeta: new Map(),
        dirtyPlaylists: new Set(),
        failedPlaylists: new Set(),
        syncTimer: null,
        activeSyncPromise: null,
        progressListeners: new Set(),
        initialized: false,
        revision: 0, // goes up with every change
        checkedAt: null, // when the last sync ended
        hydratePromise: null,
        rechecking: false,

        // Loads the index saved in an earlier session.
        hydrate() {
            const store = (records) => {
                const checked = checkedUntil.read();
                for (const { key, meta, ...entry } of records) {
                    if (this.playlists.has(entry.uri)) continue;
                    entry.fetchedAt = Math.max(entry.fetchedAt, checked);
                    this.playlists.set(entry.uri, entry);
                    for (const id of entry.tracksById.keys()) this.linkTrack(id, entry.uri);
                    for (const [id, details] of meta) this.trackMeta.set(id, details);
                }
            };
            this.hydratePromise ??= indexStore.load(store).then(() => {
                if (this.playlists.size > 0) {
                    this.initialized = true;
                    updateNowPlayingButton();
                }
            });
            return this.hydratePromise;
        },

        linkTrack(trackId, playlistUri) {
            this.revision++;
            if (!this.trackToPlaylists.has(trackId)) this.trackToPlaylists.set(trackId, new Set());
            this.trackToPlaylists.get(trackId).add(playlistUri);
        },

        // Forgets everything, also on disk. The next scan starts from nothing.
        async clear() {
            clearTimeout(this.syncTimer);
            while (this.activeSyncPromise) await this.activeSyncPromise.catch(() => {});
            await this.hydrate();
            for (const list of [
                this.playlists,
                this.trackToPlaylists,
                this.trackMeta,
                this.dirtyPlaylists,
                this.failedPlaylists,
            ])
                list.clear();
            this.initialized = false;
            this.checkedAt = null;
            await indexStore.clear();
            updateNowPlayingButton();
        },

        // Spotify has no revision number here, only a track count. A swap made on
        // another device keeps the count, so old entries are read again, one by
        // one and without a loading state.
        async recheckOld() {
            if (this.rechecking) return;
            this.rechecking = true;
            try {
                const old = Array.from(this.playlists.values())
                    .filter((pl) => Date.now() - pl.fetchedAt > RECHECK_AGE_MS)
                    .sort((a, b) => a.fetchedAt - b.fetchedAt);
                for (const pl of old) {
                    try {
                        const items = await getPlaylistItems(pl.uri);
                        // Skip if it was edited or read again in the meantime.
                        if (this.playlists.get(pl.uri) !== pl || this.dirtyPlaylists.has(pl.uri))
                            continue;
                        // Nothing to write, and nothing on screen has to be built again.
                        if (pl.print && pl.print === fingerprint(items)) pl.fetchedAt = Date.now();
                        else this.storePlaylistContents(pl, items);
                    } catch {
                        // Still old, so the next round tries again
                    }
                }
                if (old.length > 0) {
                    const times = Array.from(this.playlists.values(), (pl) => pl.fetchedAt);
                    checkedUntil.write(times.reduce((a, b) => Math.min(a, b), Date.now()));
                }
            } finally {
                this.rechecking = false;
                updateNowPlayingButton();
            }
        },

        removePlaylistFromReverseIndex(playlistUri) {
            this.revision++;
            const existing = this.playlists.get(playlistUri);
            if (!existing) return;
            for (const trackId of existing.tracksById.keys()) {
                const set = this.trackToPlaylists.get(trackId);
                if (set) {
                    set.delete(playlistUri);
                    if (set.size === 0) this.trackToPlaylists.delete(trackId);
                }
            }
            this.playlists.delete(playlistUri);
        },

        storePlaylistContents(plMeta, items) {
            this.removePlaylistFromReverseIndex(plMeta.uri);

            const tracksById = new Map();
            const savedMeta = new Map();
            let mixed = false; // has someone else added a track
            for (const [index, item] of items.entries()) {
                if (!item || !item.uri) continue;
                const ids = new Set();
                const primaryId = getIdFromUri(item.uri);
                if (primaryId) ids.add(primaryId);
                if (item.linkedFrom?.uri) {
                    const linkedId = getIdFromUri(item.linkedFrom.uri);
                    if (linkedId) ids.add(linkedId);
                }
                const occ = { uri: item.uri, uid: item.uid || null, index };
                const addedAt = item.addedAt ? new Date(item.addedAt).getTime() : 0;
                if (addedAt > 0) occ.addedAt = addedAt;
                const adder = item.addedBy?.uri;
                if (adder) {
                    occ.addedBy = adder;
                    people.set(
                        adder,
                        item.addedBy.displayName,
                        item.addedBy.images?.[0]?.url
                    );
                    if (indexStore.userUri && adder !== indexStore.userUri) mixed = true;
                }
                if (item.isPlayable === false) occ.unplayable = true;
                const meta = item.name
                    ? {
                          name: item.name,
                          artists:
                              (item.artists || []).map((a) => a.name).join(", ") ||
                              t("unknownArtist"),
                          album: item.album?.name || "",
                          imageUrl: normalizeImageUrl(item.album?.images?.[0]?.url || ""),
                          duration: item.duration?.milliseconds || 0,
                          explicit: item.isExplicit === true,
                      }
                    : null;
                for (const id of ids) {
                    if (!tracksById.has(id)) tracksById.set(id, []);
                    tracksById.get(id).push(occ);
                    if (meta) {
                        this.trackMeta.set(id, meta);
                        savedMeta.set(id, meta);
                    }
                    this.linkTrack(id, plMeta.uri);
                }
            }

            const entry = {
                uri: plMeta.uri,
                id: plMeta.id,
                name: plMeta.name,
                imageUrl: plMeta.imageUrl || "",
                totalLength:
                    typeof plMeta.totalLength === "number" ? plMeta.totalLength : items.length,
                fetchedAt: Date.now(),
                print: fingerprint(items),
                open: Boolean(plMeta.open),
                own: Boolean(plMeta.own),
                mixed,
                tracksById,
            };
            this.playlists.set(plMeta.uri, entry);
            indexStore.save(entry, savedMeta);
            this.failedPlaylists.delete(plMeta.uri);
        },

        hasPendingChanges() {
            return Array.from(this.dirtyPlaylists).some((uri) => this.playlists.has(uri));
        },

        // Spotify sends one event per edit; wait for the burst to end.
        scheduleSync() {
            clearTimeout(this.syncTimer);
            this.syncTimer = setTimeout(() => {
                this.sync({ concurrency: 2 }).catch(() => {});
            }, EVENT_SYNC_DELAY_MS);
        },

        markDirty(playlistUri) {
            this.dirtyPlaylists.add(playlistUri);
        },

        onLocalRemove(playlistUri, trackIds) {
            const pl = this.playlists.get(playlistUri);
            if (!pl) return;
            this.revision++;
            digests.delete(pl);
            indexStore.sizes.delete(pl);
            pl.print = null;
            const gone = this.findOccurrences(playlistUri, trackIds).length;
            pl.totalLength = Math.max(0, pl.totalLength - gone);
            for (const trackId of trackIds) {
                pl.tracksById.delete(trackId);
                const set = this.trackToPlaylists.get(trackId);
                if (set) {
                    set.delete(playlistUri);
                    if (set.size === 0) this.trackToPlaylists.delete(trackId);
                }
            }
            updateNowPlayingButton();
            // Read it once more, in case an older read was still on its way.
            this.markDirty(playlistUri);
            this.scheduleSync();
        },

        onLocalRestore(playlistUri) {
            this.markDirty(playlistUri);
            this.scheduleSync();
        },

        emitProgress(done, total) {
            for (const fn of this.progressListeners) {
                try {
                    fn(done, total);
                } catch {
                    // ignore
                }
            }
        },

        async sync({ force = false, concurrency = SCAN_CONCURRENCY, onProgress = null } = {}) {
            if (onProgress) this.progressListeners.add(onProgress);

            let waited = false;
            while (this.activeSyncPromise) {
                waited = true;
                try {
                    await this.activeSyncPromise;
                } catch {
                    // The run below retries
                }
            }
            if (waited && !force && this.initialized && !this.hasPendingChanges()) {
                if (onProgress) this.progressListeners.delete(onProgress);
                return;
            }

            const run = async () => {
                await this.hydrate();
                const currentPlaylists = await getAllEditablePlaylists();
                this.places = new Map(currentPlaylists.map(({ uri }, i) => [uri, i]));
                const currentUris = new Set(currentPlaylists.map((p) => p.uri));

                for (const existingUri of Array.from(this.playlists.keys())) {
                    if (!currentUris.has(existingUri)) {
                        this.removePlaylistFromReverseIndex(existingUri);
                        indexStore.remove(existingUri);
                    }
                }

                for (const uri of this.failedPlaylists) {
                    if (!currentUris.has(uri)) this.failedPlaylists.delete(uri);
                }

                const toFetch = [];

                for (const pl of currentPlaylists) {
                    const cached = this.playlists.get(pl.uri);
                    if (!cached) {
                        toFetch.push(pl);
                        continue;
                    }
                    cached.name = pl.name;
                    cached.open = pl.open;
                    if (cached.own !== pl.own) {
                        cached.own = pl.own;
                        this.revision++;
                    }
                    if (pl.imageUrl) cached.imageUrl = pl.imageUrl;

                    const lengthChanged =
                        typeof pl.totalLength === "number" && cached.totalLength !== pl.totalLength;
                    const isDirty = this.dirtyPlaylists.has(pl.uri);

                    if (force || lengthChanged || isDirty) {
                        toFetch.push(pl);
                    }
                }

                if (toFetch.length === 0) {
                    this.initialized = true;
                    return;
                }

                let completed = 0;
                const total = toFetch.length;
                this.emitProgress(0, total);

                let idx = 0;
                const worker = async () => {
                    while (idx < toFetch.length) {
                        const pl = toFetch[idx++];
                        // Cleared first, so an edit made during the fetch marks it again.
                        this.dirtyPlaylists.delete(pl.uri);
                        try {
                            const items = await getPlaylistItems(pl.uri);
                            this.storePlaylistContents(pl, items);
                        } catch (err) {
                            console.warn(
                                `[WhoAddedThis] Failed to index playlist (${pl.name}):`,
                                err
                            );
                            this.dirtyPlaylists.add(pl.uri);
                            this.failedPlaylists.add(pl.uri);
                        } finally {
                            completed++;
                            this.emitProgress(completed, total);
                        }
                    }
                };

                const workerCount = Math.min(concurrency, Math.max(1, toFetch.length));
                await Promise.all(Array.from({ length: workerCount }, () => worker()));
                this.initialized = true;
            };

            this.activeSyncPromise = run();
            try {
                await this.activeSyncPromise;
                this.checkedAt = Date.now();
            } finally {
                this.activeSyncPromise = null;
                if (onProgress) this.progressListeners.delete(onProgress);
                updateNowPlayingButton();
                cleanupCounts.prepare();
            }
        },

        getPlaylistCount(trackUri) {
            if (!trackUri) return 0;
            const trackId = getIdFromUri(trackUri);
            const uris = this.trackToPlaylists.get(trackId);
            return uris ? uris.size : 0;
        },

        // The entries of one or more tracks in a playlist, in order and each only once.
        findOccurrences(playlistUri, trackIds) {
            const { tracksById } = this.playlists.get(playlistUri);
            const found = new Set();
            for (const id of trackIds) for (const occ of tracksById.get(id) || []) found.add(occ);
            return [...found].sort((a, b) => a.index - b.index);
        },

        lookup(...trackUris) {
            const ids = trackUris.map(getIdFromUri);
            const uris = new Set(ids.flatMap((id) => [...(this.trackToPlaylists.get(id) || [])]));

            const matches = [];
            for (const uri of uris) {
                const pl = this.playlists.get(uri);
                if (!pl) continue;
                const occurrences = this.findOccurrences(uri, ids);
                if (occurrences.length > 0) {
                    matches.push({
                        uri: pl.uri,
                        id: pl.id,
                        name: pl.name,
                        imageUrl: pl.imageUrl || "",
                        occurrences,
                        totalLength: pl.totalLength,
                        count: occurrences.length,
                    });
                }
            }
            matches.sort((a, b) => a.name.localeCompare(b.name, activeLocaleTag || "en"));
            return matches;
        },
    };

    function subscribeToSpotifyEvents() {
        const listen = (api, type, handler) => {
            try {
                api?.getEvents?.()?.addListener?.(type, handler);
            } catch {
                // Optional internal API
            }
        };

        // "update" needs one subscription per playlist, so listen for finished
        // edits here and leave changes from other devices to the regular check.
        listen(Spicetify.Platform.PlaylistAPI, "operation_complete", (ev) => {
            if (!ev?.data?.uri || ev.data.error) return;
            playlistIndex.markDirty(ev.data.uri);
            playlistIndex.scheduleSync();
        });
        listen(Spicetify.Platform.RootlistAPI, "operation_complete", () => {
            playlistIndex.scheduleSync();
        });
        const onLibraryChange = () => {
            rowLikedAsked.clear();
            refreshCurrentTrackLiked();
        };
        listen(Spicetify.Platform.LibraryAPI, "update", onLibraryChange);
        listen(Spicetify.Platform.LibraryAPI, "operation_complete", onLibraryChange);

        try {
            Spicetify.Player.addEventListener("songchange", () => {
                refreshCurrentTrackLiked();
                updateNowPlayingButton();
            });
        } catch {
            // ignore
        }
    }

    // -------------------------------------------------------------------------
    // Left Now Playing Bar Button (Robust Mount Right Next to Add Button)
    // -------------------------------------------------------------------------
    let npButtonEl = null;
    let npLoadingText = null;
    let currentLikedUri = null;
    let currentLikedValue = false;

    async function refreshCurrentTrackLiked() {
        const uri = Spicetify.Player.data?.item?.uri;
        if (!isTrackUri(uri)) {
            currentLikedUri = null;
            currentLikedValue = false;
            updateNowPlayingButton();
            return;
        }
        if (currentLikedUri !== uri) currentLikedValue = false;
        currentLikedUri = uri;
        try {
            const liked = await isTrackLiked(uri);
            if (currentLikedUri === uri) {
                currentLikedValue = Boolean(liked);
                updateNowPlayingButton();
            }
        } catch {
            // ignore
        }
    }

    function createNowPlayingButton() {
        const btn = document.createElement("button");
        btn.id = NP_BTN_ID;
        btn.type = "button";
        btn.className = "tp-np-btn";
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (overlayState.open) {
                closeOverlay();
                return;
            }
            openPanelForCurrentTrack();
        });
        return btn;
    }

    function findLeftNowPlayingContainer() {
        const selectors = [
            '[data-testid="now-playing-widget"]',
            ".main-nowPlayingWidget-nowPlaying",
            ".main-nowPlayingBar-left",
            'footer[data-testid="now-playing-bar"] > div > div:first-child',
            'aside[data-testid="now-playing-bar"] > div > div:first-child',
        ];
        for (const sel of selectors) {
            const el = document.querySelector(sel);
            if (el) return el;
        }
        // Fallback: locate the footer containing the play/pause control and grab its left column
        const playBtn = document.querySelector('[data-testid="control-button-playpause"]');
        const footer = playBtn?.closest("footer");
        if (footer) {
            const left = footer.querySelector(":scope > div > div:first-child");
            if (left) return left;
        }
        return null;
    }

    function findAddButtonInLeftBar(container) {
        if (!container) return null;
        const direct =
            container.querySelector('button[data-testid="add-button"]') ||
            container.querySelector(".main-addButton-button") ||
            container.querySelector('button[aria-checked="true"]') ||
            container.querySelector('button[aria-checked="false"]');
        if (direct) return direct;

        // Match by aria-label keywords across locales (Add to Liked / Playlist / Library)
        const buttons = Array.from(container.querySelectorAll("button")).filter(
            (b) => b.id !== NP_BTN_ID
        );
        for (const btn of buttons) {
            const label = (btn.getAttribute("aria-label") || "").toLowerCase();
            if (
                label.includes("liked") ||
                label.includes("playlist") ||
                label.includes("library") ||
                label.includes("beğen") ||
                label.includes("çalma") ||
                label.includes("kitaplığ") ||
                label.includes("save") ||
                label.includes("kaydet")
            ) {
                return btn;
            }
        }

        // Last button in the widget (after cover & track info)
        if (buttons.length > 0) {
            return buttons[buttons.length - 1];
        }
        return null;
    }

    function mountNowPlayingButton() {
        const container = findLeftNowPlayingContainer();
        if (!container) return false;

        if (!npButtonEl) {
            npButtonEl = document.getElementById(NP_BTN_ID) || createNowPlayingButton();
        }

        const addBtn = findAddButtonInLeftBar(container);
        if (addBtn && addBtn.parentNode) {
            if (addBtn.nextElementSibling !== npButtonEl) {
                addBtn.insertAdjacentElement("afterend", npButtonEl);
            }
        } else if (!container.contains(npButtonEl)) {
            container.appendChild(npButtonEl);
        }

        updateNowPlayingButton();
        return true;
    }

    // Spotify wraps the add button differently from version to version, so measure
    // where its icon is instead of trusting the layout around it.
    function alignNowPlayingButton() {
        const icon = findAddButtonInLeftBar(findLeftNowPlayingContainer())?.querySelector("svg");
        if (!icon) return;
        const from = icon.getBoundingClientRect();
        const to = npButtonEl.getBoundingClientRect();
        if (!from.width || !to.width) return;
        const down = from.top + from.height / 2 - (to.top + to.height / 2);
        const gap = document.dir === "rtl" ? from.left - to.right : to.left - from.right;
        const nudge = (property, by) => {
            if (Math.abs(by) < 0.5) return;
            const now = parseFloat(getComputedStyle(npButtonEl)[property]) || 0;
            npButtonEl.style[property] = `${Math.round((now + by) * 2) / 2}px`;
        };
        nudge("top", down);
        nudge("marginInlineStart", NP_GAP - gap);
    }

    // Replaces the icon only when the mode changes, so the spinner keeps turning.
    function setNpContent(mode, icon, text) {
        if (npButtonEl.dataset.mode !== mode) {
            npButtonEl.dataset.mode = mode;
            npButtonEl.innerHTML = `${icon}<span class="tp-np-text"></span>`;
        }
        const label = npButtonEl.lastElementChild;
        if (label.textContent !== text) label.textContent = text;
    }

    function setNpLabel(label) {
        npButtonEl.title = label;
        npButtonEl.setAttribute("aria-label", label);
    }

    function updateNowPlayingButton() {
        queueRowCounts();
        if (!npButtonEl || !npButtonEl.isConnected) return;

        const currentUri = Spicetify.Player.data?.item?.uri;
        const hasTrack = isTrackUri(currentUri);
        // The song change event can arrive before the player data is updated.
        if (hasTrack && currentLikedUri !== currentUri) refreshCurrentTrackLiked();
        const playlistCount =
            hasTrack && playlistIndex.initialized
                ? playlistIndex.getPlaylistCount(currentUri)
                : null;
        const likedBonus =
            hasTrack &&
            userPrefs.includeLikedInCount &&
            currentLikedUri === currentUri &&
            currentLikedValue
                ? 1
                : 0;
        const count =
            playlistCount !== null
                ? playlistCount + likedBonus
                : likedBonus > 0
                  ? likedBonus
                  : null;

        npButtonEl.classList.toggle("tp-np-active", overlayState.open);
        npButtonEl.classList.toggle("tp-np-has-count", Boolean(count && count > 0));

        if (npLoadingText !== null) {
            setNpContent("loading", ICONS.spinner, npLoadingText);
            setNpLabel(
                npLoadingText !== "..."
                    ? t("scanningProgress", { progress: npLoadingText })
                    : t("scanning")
            );
        } else if (count !== null && count > 0) {
            setNpContent("count", ICONS.purge, String(count));
            setNpLabel(count === 1 ? t("playbarTooltipOne") : t("playbarTooltipCount", { count }));
        } else {
            setNpContent("idle", ICONS.purge, "");
            setNpLabel(t("contextRemove"));
        }
        alignNowPlayingButton();
    }

    // -------------------------------------------------------------------------
    // The number of places next to the add button of every row in a track list
    // -------------------------------------------------------------------------
    const ROW_SELECTOR = '.main-trackList-trackListRow, [data-testid="tracklist-row"]';
    // Quick Queue and Sort Play add buttons to a row that copy the classes of the add button.
    const NOT_FOREIGN = ":not(.queueControl-wrapper *, .likeControl-wrapper *)";
    const ROW_ADD_SELECTOR = `.main-trackList-rowAddToPlaylistButton${NOT_FOREIGN}`;
    const ROW_ADD_FALLBACK = `[data-testid="add-button"]${NOT_FOREIGN}, button[aria-checked]${NOT_FOREIGN}`;
    const rowLiked = new Map(); // uri -> is it in Liked Songs
    const rowLikedAsked = new Set(); // uris whose answer is on its way or up to date
    let rowCountsQueued = false;

    // Spotify Desktop shows the title of a track as plain text, so the page itself does
    // not say which track a row is for. React knows: the add button was given the uri.
    function getRowTrackUri(row, add) {
        const key = Object.keys(add).find((name) => name.startsWith("__reactFiber$"));
        let fiber = key && add[key];
        for (let depth = 0; fiber && depth < 30; depth++) {
            const uri = fiber.memoizedProps?.uri;
            if (isTrackUri(uri)) return uri;
            fiber = fiber.return;
        }
        // The web player links the title.
        const link = row.querySelector('a[href*="/track/"]');
        const id = link?.getAttribute("href").match(/\/track\/([^/?#]+)/)?.[1];
        return id ? `spotify:track:${id}` : null;
    }

    async function askRowLiked(uris) {
        for (const uri of uris) rowLikedAsked.add(uri);
        try {
            const answers = await Spicetify.Platform.LibraryAPI.contains(...uris);
            uris.forEach((uri, i) => rowLiked.set(uri, Boolean(answers[i])));
            queueRowCounts();
        } catch {
            // The numbers then leave out Liked Songs.
        }
    }

    function createRowCount() {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "tp-row-count";
        el.tabIndex = -1; // like Spotify's own buttons in a row
        // The row must not select, play or drag because of this button.
        for (const type of ["mousedown", "pointerdown", "dblclick"]) {
            el.addEventListener(type, (e) => e.stopPropagation());
        }
        el.addEventListener("click", (e) => {
            e.stopPropagation();
            startScanAndOpenPurge(el.dataset.uri, { openIfEmpty: true });
        });
        return el;
    }

    function updateRowCounts() {
        rowCountsQueued = false;
        const show = userPrefs.showRowCounts && playlistIndex.initialized;
        document.documentElement.classList.toggle("tp-row-counts", Boolean(show));
        const unknown = new Set();

        for (const row of document.querySelectorAll(ROW_SELECTOR)) {
            let el = row.querySelector(".tp-row-count");
            const add =
                row.querySelector(ROW_ADD_SELECTOR) || row.querySelector(ROW_ADD_FALLBACK);
            const uri = show && add ? getRowTrackUri(row, add) : null;
            let count = uri ? playlistIndex.getPlaylistCount(uri) : 0;
            if (count > 0 && userPrefs.includeLikedInCount) {
                if (!rowLikedAsked.has(uri)) unknown.add(uri);
                if (rowLiked.get(uri)) count++;
            }
            // One place is what the green check already says.
            if (count < 2) {
                el?.remove();
                continue;
            }

            const cell = add?.closest('.main-trackList-rowSectionEnd, [role="gridcell"]');
            if (!cell) {
                el?.remove();
                continue;
            }
            let item = add;
            while (item.parentElement !== cell) item = item.parentElement;
            el ||= createRowCount();
            // With buttons of other extensions in front, the number no longer fits and would
            // cover the next column. The styles then make room between the two buttons. In the
            // page it goes behind the add button, because Sort Play insists on the place before.
            const previous = item.previousElementSibling;
            const crowded = Boolean(previous && (previous !== el || el.previousElementSibling));
            el.classList.toggle("tp-row-count-between", crowded);
            const before = crowded ? item.nextElementSibling : item;
            const placed = el === before || el.nextElementSibling === before;
            if (el.parentElement !== cell || !placed) cell.insertBefore(el, before);
            if (el.dataset.uri !== uri || el.textContent !== String(count)) {
                el.dataset.uri = uri;
                el.textContent = String(count);
                el.title = t("rowCountTooltip", { count });
                el.setAttribute("aria-label", el.title);
            }
        }
        if (unknown.size > 0) askRowLiked([...unknown]);
    }

    function queueRowCounts() {
        if (rowCountsQueued) return;
        rowCountsQueued = true;
        requestAnimationFrame(updateRowCounts);
    }

    // -------------------------------------------------------------------------
    // The lock on the page of a locked playlist, next to "Public Playlist" or "Private Playlist"
    // -------------------------------------------------------------------------
    function getShownPlaylist() {
        const path = Spicetify.Platform?.History?.location?.pathname || "";
        if (path === "/collection/tracks") return LIKED_KEY;
        const id = path.match(/^\/playlist\/([^/?#]+)/)?.[1];
        return id ? `spotify:playlist:${id}` : null;
    }

    function updateLockMark() {
        const key = userPrefs.showLockMark ? getShownPlaylist() : null;
        const show = Boolean(key) && isProtected(key);
        for (const line of document.querySelectorAll(".main-entityHeader-pretitle")) {
            let el = line.querySelector(".tp-lock-mark");
            if (!show) {
                el?.remove();
                continue;
            }
            if (!el) {
                el = document.createElement("button");
                el.type = "button";
                el.className = "tp-lock-mark";
                el.innerHTML = ICONS.lockClosed;
                el.addEventListener("click", (e) => {
                    e.stopPropagation();
                    updateOverlay({ open: true, tab: "playlists", playlist: null });
                });
                line.append(el);
            }
            const label = t("lockMarkTooltip");
            if (el.title !== label) {
                el.title = label;
                el.setAttribute("aria-label", label);
            }
        }
    }

    function observeNowPlayingBar() {
        prefsListeners.add(updateLockMark);
        mountNowPlayingButton();

        // Retry briefly during Spotify's initial React hydration
        let retries = 0;
        const retryTimer = setInterval(() => {
            retries++;
            const ok = mountNowPlayingButton();
            if ((ok && findAddButtonInLeftBar(findLeftNowPlayingContainer())) || retries >= 20) {
                clearInterval(retryTimer);
            }
        }, 500);

        // Spotify mutates the page constantly: check at most once per frame.
        let checkQueued = false;
        const checkMount = () => {
            checkQueued = false;
            updateRowCounts();
            updateLockMark();
            const container = findLeftNowPlayingContainer();
            if (!container) return;
            const addBtn = findAddButtonInLeftBar(container);
            const needsMount =
                !npButtonEl ||
                !npButtonEl.isConnected ||
                (addBtn && addBtn.nextElementSibling !== npButtonEl);
            if (needsMount) {
                mountNowPlayingButton();
            }
        };
        const observer = new MutationObserver(() => {
            if (checkQueued) return;
            checkQueued = true;
            requestAnimationFrame(checkMount);
        });
        // A reused row only changes the address of its track link.
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["href"],
        });
    }

    // -------------------------------------------------------------------------
    // Unified Overlay Controller (Purge / History / Settings in ONE window)
    // -------------------------------------------------------------------------
    let overlayListener = null;
    let overlayState = {
        open: false,
        tab: "purge", // "purge" | "ticks" | "playlists" | "copies" | "history" | "stats" | "settings"
        purgeData: null, // { track, scanResult, refreshedAt }
        ticks: null, // { track, back, openedAt }: the tracks whose playlists are ticked
        kind: "copies", // "copies" | "versions" | "unplayable" | "forgotten" | "compare"
        copiesOf: null, // the one playlist whose duplicates are shown
        playlist: null, // the one that is open in the Playlists tab
        undo: null, // the entry that History undoes as soon as it opens
        power: false, // the search bar in the middle of the window
        news: null, // { from }: what is new, over the panel
        guide: null, // "first" on the first start, "again" from the settings
        support: null, // the support screen: "moment" when it opened by itself, "weekly" or "asked"
    };
    let isBusyLookup = false;

    function updateOverlay(patch) {
        overlayState = { ...overlayState, ...patch };
        if (overlayListener) overlayListener(overlayState);
        updateNowPlayingButton();
    }

    function openStats() {
        if (overlayState.tab === "stats") return;
        updateOverlay({ tab: "stats", support: supportNote.takeWeekly() ? "weekly" : null });
    }

    function closeOverlay() {
        if (overlayState.support === "moment") supportNote.close();
        updateOverlay({ open: false, guide: null, news: null, support: null });
    }

    function setTriggerLoading(loading, text = "...") {
        npLoadingText = loading ? text : null;
        updateNowPlayingButton();
    }

    function getInitialPanelRect(size) {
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

    // Several tracks are shown and undone as one.
    async function describeTracks(uris, likedUris) {
        const first = await getTrackMetadata(uris[0]);
        if (uris.length === 1) return first;
        const names = uris.map((uri) => playlistIndex.trackMeta.get(getIdFromUri(uri))?.name);
        names[0] = first.name;
        return {
            ...first,
            first: first.name,
            name: `${first.name} +${uris.length - 1}`,
            artists: names.filter(Boolean).slice(0, 20).join(", "),
            uris,
            likedUris,
        };
    }

    async function startScanAndOpenPurge(trackUris, { force = false, openIfEmpty = false } = {}) {
        const uris = [...new Set([trackUris].flat())].filter(isTrackUri);
        if (uris.length === 0) {
            if (openIfEmpty) {
                updateOverlay({ open: true, tab: "history" });
            } else {
                Spicetify.showNotification(t("invalidTrack"), true);
            }
            return;
        }
        if (isBusyLookup) {
            Spicetify.showNotification(t("scanningAlready"));
            return;
        }

        isBusyLookup = true;
        let loaderShown = false;
        const loaderTimer = setTimeout(() => {
            if (isBusyLookup) {
                loaderShown = true;
                setTriggerLoading(true, "...");
            }
        }, 120);

        try {
            const [likedUris] = await Promise.all([
                filterLiked(uris),
                playlistIndex.sync({
                    force,
                    concurrency: SCAN_CONCURRENCY,
                    onProgress: (done, total) => {
                        if (total > 0) {
                            clearTimeout(loaderTimer);
                            loaderShown = true;
                            setTriggerLoading(true, `${done}/${total}`);
                        }
                    },
                }),
            ]);
            // After the sync, so the index can answer without a network request.
            const track = await describeTracks(uris, likedUris);

            clearTimeout(loaderTimer);
            if (loaderShown) setTriggerLoading(false);
            isBusyLookup = false;

            // The badge and the panel must agree.
            const currentUri = Spicetify.Player.data?.item?.uri;
            if (uris.includes(currentUri)) {
                currentLikedUri = currentUri;
                currentLikedValue = likedUris.includes(currentUri);
                updateNowPlayingButton();
            }

            const playlists = playlistIndex.lookup(...uris);
            await learnShared(playlists);
            const scanResult = {
                liked: likedUris.length > 0,
                playlists,
                unreadable: playlistIndex.failedPlaylists.size,
            };

            const foundAnywhere = scanResult.liked || scanResult.playlists.length > 0;
            if (!foundAnywhere && !scanResult.unreadable && !openIfEmpty) {
                Spicetify.showNotification(t("notFound", { name: track.name }));
                return;
            }

            updateOverlay({
                open: true,
                tab: "purge",
                purgeData: { track, scanResult, refreshedAt: Date.now() },
            });
        } catch (err) {
            clearTimeout(loaderTimer);
            if (loaderShown) setTriggerLoading(false);
            isBusyLookup = false;
            console.error("[WhoAddedThis] Scan error:", err);
            Spicetify.showNotification(t("scanError"), true);
        }
    }

    // The tick boxes. With a saved index they open at once, and the view catches up with
    // what changed in the meantime. back: came from the panel of these tracks.
    // back: true for the page of the track, or what the overlay goes back to.
    async function openTicks(trackUris, { back = false } = {}) {
        const uris = [...new Set([trackUris].flat())].filter(isTrackUri);
        if (uris.length === 0) {
            Spicetify.showNotification(t("invalidTrack"), true);
            return;
        }
        if (isBusyLookup) {
            Spicetify.showNotification(t("scanningAlready"));
            return;
        }
        isBusyLookup = true;
        try {
            await playlistIndex.hydrate();
            if (!playlistIndex.initialized) {
                setTriggerLoading(true, "...");
                await playlistIndex.sync({
                    onProgress: (done, total) => {
                        if (total > 0) setTriggerLoading(true, `${done}/${total}`);
                    },
                });
            }
            const likedUris = await filterLiked(uris);
            const track = { ...(await describeTracks(uris, likedUris)), likedUris };
            updateOverlay({
                open: true,
                tab: "ticks",
                ticks: { track, back, openedAt: Date.now() },
            });
        } catch (err) {
            console.error("[WhoAddedThis] Scan error:", err);
            Spicetify.showNotification(t("scanError"), true);
        } finally {
            isBusyLookup = false;
            if (npLoadingText) setTriggerLoading(false);
        }
    }

    function openPanelForCurrentTrack() {
        const currentUri = Spicetify.Player.data?.item?.uri;
        if (currentUri && isTrackUri(currentUri)) {
            startScanAndOpenPurge(currentUri, { openIfEmpty: true });
        } else {
            updateOverlay({ open: true, tab: "history" });
        }
    }

    // -------------------------------------------------------------------------
    // React Unified Floating Window (Left Sidebar + Purge / History / Settings)
    // -------------------------------------------------------------------------
    function createOverlayApp() {
        const { React } = Spicetify;
        const { useState, useEffect, useRef } = React;
        const h = React.createElement;

        function svgNode(svgString) {
            return h("span", {
                style: { display: "inline-flex", alignItems: "center", justifyContent: "center" },
                dangerouslySetInnerHTML: { __html: svgString },
            });
        }

        function useDraggableResizable({
            storageKey,
            defaultSize,
            minSize,
            maxSize,
            interactingRef,
        }) {
            function fitSize({ width, height }) {
                return {
                    width: Math.min(Math.max(width, minSize.width), window.innerWidth - 20),
                    height: Math.min(Math.max(height, minSize.height), window.innerHeight - 20),
                };
            }

            const [size, setSize] = useState(() => fitSize(loadSavedSize(storageKey, defaultSize)));
            const [pos, setPos] = useState(() => getInitialPanelRect(size));
            const [interacting, setInteracting] = useState(false);

            const posRef = useRef(pos);
            const sizeRef = useRef(size);
            posRef.current = pos;
            sizeRef.current = size;

            // What the user chose, not what a small window made of it. spot: how far from the
            // nearest edges it was put, or null while it stands over its button.
            const homeRef = useRef({ size, spot: null });
            function remember() {
                const { width, height } = sizeRef.current;
                const { left, top } = posRef.current;
                const right = window.innerWidth - left - width;
                const bottom = window.innerHeight - top - height;
                homeRef.current = {
                    size: { width, height },
                    spot: {
                        ...(right < left ? { right } : { left }),
                        ...(bottom < top ? { bottom } : { top }),
                    },
                };
            }

            // The panel stays reachable in a small window, and goes back to its place and
            // size when there is room again.
            useEffect(() => {
                const place = () => {
                    if (interactingRef.current) return;
                    const { size: wanted, spot } = homeRef.current;
                    const next = fitSize(wanted);
                    const room = {
                        x: window.innerWidth - next.width,
                        y: window.innerHeight - next.height,
                    };
                    const clamp = (at, most) => Math.max(10, Math.min(at, most - 10));
                    setSize(next);
                    const at = spot
                        ? {
                              left: spot.left ?? room.x - spot.right,
                              top: spot.top ?? room.y - spot.bottom,
                          }
                        : getInitialPanelRect(next);
                    setPos({ left: clamp(at.left, room.x), top: clamp(at.top, room.y) });
                };
                let timer;
                const onWindowResize = () => {
                    place();
                    // Spotify moves its own bar a moment later.
                    clearTimeout(timer);
                    timer = setTimeout(place, 200);
                };
                window.addEventListener("resize", onWindowResize);
                return () => {
                    clearTimeout(timer);
                    window.removeEventListener("resize", onWindowResize);
                };
            }, []);

            function onDragStart(e) {
                if (e.button !== 0) return;
                if (e.target.closest("button, input, a")) return;
                e.preventDefault();

                const startX = e.clientX;
                const startY = e.clientY;
                const origLeft = posRef.current.left;
                const origTop = posRef.current.top;
                let moved = false;

                setInteracting(true);
                interactingRef.current = true;

                const onMove = (ev) => {
                    const margin = 10;
                    const maxLeft = Math.max(
                        margin,
                        window.innerWidth - sizeRef.current.width - margin
                    );
                    const maxTop = Math.max(
                        margin,
                        window.innerHeight - sizeRef.current.height - margin
                    );
                    const nextLeft = Math.max(
                        margin,
                        Math.min(origLeft + (ev.clientX - startX), maxLeft)
                    );
                    const nextTop = Math.max(
                        margin,
                        Math.min(origTop + (ev.clientY - startY), maxTop)
                    );
                    setPos({ left: Math.round(nextLeft), top: Math.round(nextTop) });
                    moved = true;
                };

                const onUp = () => {
                    setInteracting(false);
                    if (moved) remember();
                    setTimeout(() => {
                        interactingRef.current = false;
                    }, 50);
                    window.removeEventListener("mousemove", onMove);
                    window.removeEventListener("mouseup", onUp);
                };

                window.addEventListener("mousemove", onMove);
                window.addEventListener("mouseup", onUp);
            }

            // side: one or two of n, s, e, w. The opposite side stays where it is.
            function onResizeStart(e, side) {
                if (e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();

                const [startX, startY] = [e.clientX, e.clientY];
                const { left, top } = posRef.current;
                const { width, height } = sizeRef.current;
                const [right, bottom] = [left + width, top + height];

                setInteracting(true);
                interactingRef.current = true;

                const fit = (value, min, max, room) =>
                    Math.round(Math.max(min, Math.min(value, max, room)));
                const onMove = (ev) => {
                    const [dx, dy] = [ev.clientX - startX, ev.clientY - startY];
                    const next = { left, top, width, height };
                    const { width: maxW, height: maxH } = maxSize;
                    if (side.includes("e")) {
                        const room = window.innerWidth - left - 10;
                        next.width = fit(width + dx, minSize.width, maxW, room);
                    }
                    if (side.includes("s")) {
                        const room = window.innerHeight - top - 10;
                        next.height = fit(height + dy, minSize.height, maxH, room);
                    }
                    if (side.includes("w")) {
                        next.width = fit(width - dx, minSize.width, maxW, right - 10);
                        next.left = right - next.width;
                    }
                    if (side.includes("n")) {
                        next.height = fit(height - dy, minSize.height, maxH, bottom - 10);
                        next.top = bottom - next.height;
                    }
                    setPos({ left: next.left, top: next.top });
                    setSize({ width: next.width, height: next.height });
                };

                const onUp = () => {
                    setInteracting(false);
                    savePanelSize(storageKey, sizeRef.current);
                    remember();
                    setTimeout(() => {
                        interactingRef.current = false;
                    }, 50);
                    window.removeEventListener("mousemove", onMove);
                    window.removeEventListener("mouseup", onUp);
                };

                window.addEventListener("mousemove", onMove);
                window.addEventListener("mouseup", onUp);
            }

            function onResetSize(e) {
                e.stopPropagation();
                setSize(defaultSize);
                homeRef.current = { ...homeRef.current, size: defaultSize };
                savePanelSize(storageKey, defaultSize);
            }

            // Makes the panel as large as a screen needs, up from its lower edge, without
            // saving that size. Returns what brings the old one back.
            function fitContent(scroller, width) {
                const before = { ...sizeRef.current, ...posRef.current };
                const panel = scroller.closest(".tp-panel");
                const next = {
                    width: Math.min(Math.max(before.width, width), window.innerWidth - 20),
                    height: before.height,
                };
                // More room can make the content larger too: some styles depend on it.
                for (let i = 0; i < 3; i++) {
                    panel.style.width = `${next.width}px`;
                    panel.style.height = `${next.height}px`;
                    const more = scroller.scrollHeight - scroller.clientHeight;
                    if (more <= 0) break;
                    next.height = Math.min(next.height + more, window.innerHeight - 20);
                }
                const clamp = (at, room) => Math.max(10, Math.min(at, room - 10));
                const bottom = Math.min(before.top + before.height, window.innerHeight - 10);
                const at = {
                    left: clamp(before.left, window.innerWidth - next.width),
                    top: Math.max(10, bottom - next.height),
                };
                panel.style.left = `${at.left}px`;
                panel.style.top = `${at.top}px`;
                setSize(next);
                setPos(at);
                return () => {
                    const { width: w, height: h } = sizeRef.current;
                    if (w !== next.width || h !== next.height) return; // resized by hand
                    setSize({ width: before.width, height: before.height });
                    // Dragged in the meantime: the same distance from there.
                    setPos(({ left, top }) => ({
                        left: left + before.left - at.left,
                        top: top + before.top - at.top,
                    }));
                };
            }

            return {
                size,
                pos,
                interacting,
                onDragStart,
                onResizeStart,
                onResetSize,
                fitContent,
            };
        }

        function CloseButton() {
            return h(
                "button",
                {
                    type: "button",
                    className: "tp-icon-btn",
                    title: t("close"),
                    "aria-label": t("close"),
                    onClick: closeOverlay,
                },
                svgNode(ICONS.close)
            );
        }

        // A small "i" with an explanation, on hover, focus or a click. Inside a button it
        // is only a mark for the pointer; the button then describes itself.
        function Info({ text, inButton }) {
            const ref = useRef(null);
            const [spot, setSpot] = useState(null);
            const show = () => {
                const panel = ref.current.closest(".tp-panel");
                const [box, icon] = [panel, ref.current].map((el) => el.getBoundingClientRect());
                const width = Math.min(270, box.width - 24);
                const middle = icon.left + icon.width / 2 - box.left;
                const below = box.bottom - icon.bottom > 120;
                setSpot({
                    panel,
                    style: {
                        maxWidth: `${width}px`,
                        left: `${Math.max(12, Math.min(middle - 22, box.width - width - 12))}px`,
                        ...(below
                            ? { top: `${icon.bottom - box.top + 7}px` }
                            : { bottom: `${box.bottom - icon.top + 7}px` }),
                    },
                });
            };
            const hide = () => setSpot(null);
            return h(
                inButton ? "span" : "button",
                {
                    ref,
                    className: "tp-info",
                    ...(inButton
                        ? { "aria-hidden": true }
                        : { type: "button", "aria-label": text }),
                    onMouseEnter: show,
                    onMouseLeave: hide,
                    onFocus: show,
                    onBlur: hide,
                    onMouseDown: (e) => e.stopPropagation(),
                    onClick: (e) => {
                        e.stopPropagation();
                        show();
                    },
                },
                svgNode(ICONS.info),
                spot
                    ? Spicetify.ReactDOM.createPortal(
                          h("span", { className: "tp-info-bubble", style: spot.style }, text),
                          spot.panel
                      )
                    : null
            );
        }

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
        const songsOf = (track) =>
            track?.uris?.length > 1
                ? h(Songs, { uris: track.uris, label: track.first ? `+${track.uris.length - 1}` : null })
                : null;

        function Header({ title, tabs, subtitle, info, track, onDragStart }) {
            return h(
                "div",
                { className: "tp-header", onMouseDown: onDragStart },
                track
                    ? track.imageUrl
                        ? h("img", {
                              className: "tp-cover",
                              src: track.imageUrl,
                              alt: "",
                              draggable: false,
                          })
                        : h("div", { className: "tp-cover" })
                    : null,
                h(
                    "div",
                    { className: "tp-title-wrap" },
                    h(
                        "div",
                        { className: "tp-title-line" },
                        tabs || h("div", { className: "tp-title", title }, track?.first || title),
                        songsOf(track),
                        info ? h(Info, { text: info }) : null
                    ),
                    subtitle
                        ? h("div", { className: "tp-subtitle", title: subtitle }, subtitle)
                        : null
                ),
                h(CloseButton)
            );
        }

        function Footer({ slim, children }) {
            // Nothing in it: no empty bar.
            if (!React.Children.toArray(children).length) return null;
            return h("div", { className: `tp-footer${slim ? " tp-footer-slim" : ""}` }, children);
        }

        function LockButton({ on, onToggle }) {
            const label = on ? t("unprotect") : t("protect");
            return h(
                "button",
                {
                    type: "button",
                    // The row itself answers to P, so Tab goes from row to row.
                    tabIndex: -1,
                    className: `tp-lock${on ? " tp-lock-on" : ""}`,
                    title: label,
                    "aria-label": label,
                    onClick: (e) => {
                        e.stopPropagation();
                        onToggle();
                    },
                },
                svgNode(on ? ICONS.lockClosed : ICONS.lockOpen)
            );
        }

        function focusRow({ currentTarget: row }) {
            if (row.contains(document.activeElement)) return;
            row.focus({ preventScroll: true, focusVisible: false });
        }

        // Click or Space ticks a playlist, the middle button or P protects it.
        function rowHandlers(locked, onToggle, onProtect, onOpen) {
            return {
                "aria-keyshortcuts": "P O",
                // The keys work on the row under the pointer, without a click first.
                onMouseEnter: locked ? undefined : focusRow,
                onClick: () => {
                    if (!locked) onToggle();
                },
                onMouseDown: (e) => {
                    // No autoscroll on Windows
                    if (e.button === 1) e.preventDefault();
                },
                onAuxClick: (e) => {
                    if (e.button !== 1) return;
                    e.preventDefault();
                    if (!locked) onProtect();
                },
                onKeyDown: (e) => {
                    const letter = e.ctrlKey || e.metaKey || e.altKey ? "" : e.key.toLowerCase();
                    const protect = letter === "p";
                    if (e.key !== " " && e.key !== "Enter" && !protect && letter !== "o") return;
                    // Keep Space from also toggling playback.
                    e.preventDefault();
                    e.stopPropagation();
                    if (letter === "o") onOpen();
                    else if (locked) return;
                    else if (protect) onProtect();
                    else onToggle();
                },
            };
        }

        // Waits until the result has been seen, then opens the support screen.
        // An undo or a closed panel in the meantime takes it away.
        function SupportCue({ delay = 1400 }) {
            useEffect(() => {
                const timer = setTimeout(() => {
                    if (supportNote.isQuiet()) return;
                    supportNote.opened();
                    updateOverlay({ support: "moment" });
                }, delay);
                return () => clearTimeout(timer);
            }, []);
            return null;
        }

        // Artwork that opens its page. Not a button of its own inside a row: the
        // row answers to O instead.
        function openProps(key, trackUri) {
            const label = key.includes(":track:") ? t("openTrack") : t("openPlaylist");
            return {
                title: label,
                onMouseDown: (e) => {
                    if (e.button === 0) e.stopPropagation();
                },
                onClick: (e) => {
                    e.stopPropagation();
                    openInSpotify(key, trackUri);
                },
            };
        }

        function OpenHint() {
            return h(
                "span",
                { className: "tp-open-hint", "aria-hidden": true },
                svgNode(ICONS.open)
            );
        }

        function LockQuestion({ onAnswer }) {
            const answer = (yes) => (e) => {
                e.stopPropagation();
                onAnswer(yes);
            };
            return h(
                "span",
                {
                    className: "tp-ask",
                    role: "alertdialog",
                    "aria-label": t("lockedAsk"),
                    onClick: (e) => e.stopPropagation(),
                    onKeyDown: (e) => {
                        e.stopPropagation();
                        if (e.key === "Escape") onAnswer(false);
                    },
                },
                h("span", null, t("lockedAsk")),
                h(
                    "button",
                    { type: "button", className: "tp-ask-yes", onClick: answer(true) },
                    t("yes")
                ),
                h("button", { type: "button", autoFocus: true, onClick: answer(false) }, t("no"))
            );
        }

        function PlaceRow({
            id,
            away,
            label,
            art,
            count,
            checked,
            step,
            locked,
            guarded,
            asking,
            onAnswer,
            openKey,
            trackUri,
            adder,
            shared,
            onToggle,
            onProtect,
        }) {
            return h(
                "div",
                {
                    className: `tp-row${away ? " tp-row-away" : ""}`,
                    "data-place": id,
                    role: "checkbox",
                    tabIndex: locked ? -1 : 0,
                    "aria-checked": checked,
                    "aria-disabled": locked,
                    ...rowHandlers(locked, onToggle, onProtect, () =>
                        openInSpotify(openKey, trackUri)
                    ),
                },
                h(
                    "span",
                    { className: "tp-open", ...openProps(openKey, trackUri) },
                    art,
                    h(OpenHint)
                ),
                asking
                    ? h(LockQuestion, { onAnswer })
                    : h(
                          "span",
                          { className: "tp-row-label", title: label },
                          label,
                          adder ? h(Adder, { entry: adder }) : null
                      ),
                shared ? h(SharedMark) : null,
                h(LockButton, { on: guarded, onToggle: onProtect }),
                count > 1 ? h("span", { className: "tp-pill" }, `×${count}`) : null,
                step === "working"
                    ? h("span", { className: "tp-check tp-check-busy" }, svgNode(ICONS.spinner))
                    : h(
                          "span",
                          { className: `tp-check${checked ? " tp-check-on" : ""}` },
                          checked ? svgNode(ICONS.check) : null
                      )
            );
        }

        function EmptyState({ icon, text, children }) {
            return h(
                "div",
                { className: "tp-empty", role: "status" },
                h("span", { className: "tp-empty-icon" }, svgNode(icon)),
                text,
                children
            );
        }

        // The track is nowhere yet, so the next thing to do is to add it.
        function EmptyTrack({ track }) {
            return h(
                EmptyState,
                { icon: ICONS.emptyTrack, text: t("notFound", { name: track.name }) },
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-primary tp-ticks-open tp-empty-add",
                        "data-key": "a",
                        onClick: () => openTicks(urisOf(track), { back: true }),
                    },
                    svgNode(ICONS.plus),
                    t("emptyAdd")
                )
            );
        }

        // Draws again when the name of someone who added a track arrives.
        function usePeople(uris) {
            const [version, setVersion] = useState(0);
            const key = [...new Set(uris)].join();
            useEffect(() => {
                const listener = () => setVersion((n) => n + 1);
                people.listeners.add(listener);
                people.want(key.split(","));
                return () => people.listeners.delete(listener);
            }, [key]);
            return version;
        }

        // Only for tracks that someone else added: who it was, and when.
        function Adder({ entry }) {
            const { name, image } = people.get(entry.addedBy);
            const date = entry.addedAt ? formatDay(entry.addedAt) : null;
            const label = date ? t("addedByName", { name, date }) : name;
            return h(
                "span",
                { className: "tp-adder", title: label },
                h(Face, { name, image }),
                h("b", null, name),
                date ? h("span", { className: "tp-adder-date" }, date) : null
            );
        }

        function Face({ name, image }) {
            return image
                ? h("img", { className: "tp-face", src: image, alt: "", draggable: false })
                : h(
                      "span",
                      { className: "tp-face", "aria-hidden": true },
                      Array.from(name)[0]?.toLocaleUpperCase()
                  );
        }

        function SharedMark() {
            return h(
                "span",
                { className: "tps-shared", title: t("sharedMark"), "aria-label": t("sharedMark") },
                svgNode(ICONS.people)
            );
        }

        // Next to the slider, while a shared playlist is ticked.
        function SharedNote({ playlists }) {
            if (playlists.length === 0) return null;
            return h(
                "span",
                {
                    className: "tp-shared-note",
                    role: "status",
                    title: playlists.map((pl) => pl.name).join(", "),
                },
                svgNode(ICONS.people),
                h("b", null, t("sharedNote"))
            );
        }

        const CLEANUP_KINDS = [
            ["copies", ICONS.copies, "tabCopies"],
            ["versions", ICONS.versions, "kindVersions"],
            ["unplayable", ICONS.blocked, "kindUnplayable"],
            ["forgotten", ICONS.clock, "kindForgotten"],
            ["others", ICONS.people, "kindOthers"],
            ["compare", ICONS.compare, "kindCompare"],
        ];

        // The same row at the same place for every kind, so nothing moves on a click.
        function CleanupPills({ active, prefs = userPrefs }) {
            const [, redraw] = useState(null);
            const ready = playlistIndex.initialized && cleanupCounts.isReady();
            const counts = ready ? cleanupCounts.read() : {};
            useEffect(() => {
                if (ready || !playlistIndex.initialized) return;
                let alive = true;
                cleanupCounts.prepare().then(() => alive && redraw({}));
                return () => {
                    alive = false;
                };
            });
            const short = new Intl.NumberFormat(activeLocaleTag || "en", { notation: "compact" });
            const shown = CLEANUP_KINDS.filter(
                ([kind]) => kind !== "versions" || prefs.findVersions
            );
            return h(
                "div",
                {
                    className: "tp-kinds",
                    role: "group",
                    "aria-label": t("tabCleanup"),
                    style: { "--kinds": shown.length },
                },
                ...shown.map(([kind, icon, label]) =>
                    h(
                        "button",
                        {
                            key: kind,
                            type: "button",
                            className: `tp-kind${counts[kind] === 0 ? " tp-kind-none" : ""}`,
                            "data-kind": kind,
                            title: counts[kind] ? `${t(label)}: ${counts[kind]}` : t(label),
                            "aria-pressed": kind === active,
                            onClick: () => updateOverlay({ tab: "copies", kind, copiesOf: null }),
                        },
                        svgNode(icon),
                        h("span", null, t(label)),
                        counts[kind] > 0 ? h("b", null, short.format(counts[kind])) : null
                    )
                )
            );
        }

        // A tick for the whole list, in line with the ticks of the rows.
        function MasterTick({ total, picked, disabled, onPick }) {
            const label = picked === total && total > 0 ? t("deselectAll") : t("selectAll");
            return h(
                "button",
                {
                    type: "button",
                    className: "tp-master",
                    "data-key": "all",
                    role: "checkbox",
                    "aria-checked": picked === 0 ? false : picked >= total ? true : "mixed",
                    title: label,
                    "aria-label": label,
                    disabled: disabled || total === 0,
                    onClick: onPick,
                },
                h(
                    "span",
                    { className: `tps-tick${picked > 0 ? " tps-tick-on" : ""}` },
                    picked > 0 ? svgNode(picked >= total ? ICONS.check : ICONS.minus) : null
                )
            );
        }

        // A button that opens its choices over the list.
        function Menu({ className = "", icon, label, bare, on, disabled, children }) {
            const [open, setOpen] = useState(false);
            const rootRef = useRef(null);
            const buttonRef = useRef(null);
            useEffect(() => {
                if (!open) return;
                const onDown = (e) => {
                    if (!rootRef.current?.contains(e.target)) setOpen(false);
                };
                window.addEventListener("mousedown", onDown, true);
                return () => window.removeEventListener("mousedown", onDown, true);
            }, [open]);
            const close = () => {
                setOpen(false);
                buttonRef.current?.focus();
            };
            return h(
                "div",
                {
                    className: `tp-menu ${className}${bare ? " tp-menu-bare" : ""}`,
                    ref: rootRef,
                    onKeyDown: (e) => {
                        if (!open || e.key !== "Escape") return;
                        e.stopPropagation(); // Only the menu closes
                        close();
                    },
                },
                h(
                    "button",
                    {
                        ref: buttonRef,
                        type: "button",
                        className: `tp-option${on ? " tp-option-on" : ""}`,
                        "aria-haspopup": "dialog",
                        "aria-expanded": open,
                        title: label,
                        "aria-label": label,
                        disabled,
                        onClick: () => setOpen(!open),
                    },
                    svgNode(icon),
                    bare ? null : h("b", null, label),
                    svgNode(ICONS.chevron)
                ),
                open
                    ? h("div", { className: "tp-menu-panel", role: "dialog", "aria-label": label }, children(close))
                    : null
            );
        }

        // Which tracks count as forgotten: older than some years, or from one year.
        function PeriodMenu({ prefs, joined, disabled, onChange }) {
            const { forgottenYears: count, forgottenIn: year } = prefs;
            const label =
                year === null
                    ? t("periodOlder", { years: formatYears(count) })
                    : t("periodIn", { year });
            const older = (years) =>
                onChange({ forgottenYears: clampYears(years), forgottenIn: null });
            const chip = (text, active, onClick) =>
                h(
                    "button",
                    { key: text, type: "button", "aria-pressed": active, onClick },
                    text
                );
            return h(
                Menu,
                { className: "tp-period", icon: ICONS.clock, label, disabled },
                (close) => {
                    const pick = (change) => () => {
                        change();
                        close();
                    };
                    return [
                        h("div", { key: "a", className: "tp-menu-title" }, t("periodOlderTitle")),
                        h(
                            "div",
                            { key: "b", className: "tp-chips" },
                            ...FORGOTTEN_YEARS.map((years) =>
                                chip(
                                    formatYears(years),
                                    year === null && years === count,
                                    pick(() => older(years))
                                )
                            ),
                            h(
                                "span",
                                { className: "tp-stepper" },
                                h(
                                    "button",
                                    {
                                        type: "button",
                                        "aria-label": t("yearsLess"),
                                        disabled: count <= 1,
                                        onClick: () => older(count - 1),
                                    },
                                    svgNode(ICONS.minus)
                                ),
                                h("input", {
                                    // Starts over when a button changes the number.
                                    key: count,
                                    type: "text",
                                    inputMode: "numeric",
                                    maxLength: 2,
                                    defaultValue: count,
                                    title: t("periodOwn"),
                                    "aria-label": t("periodOwn"),
                                    onFocus: (e) => e.target.select(),
                                    onBlur: (e) => {
                                        const next = parseInt(e.target.value, 10);
                                        if (next > 0 && next !== count) older(next);
                                        else e.target.value = count;
                                    },
                                    onKeyDown: (e) => {
                                        if (e.key !== "Enter") return;
                                        // Else it presses the button that gets the focus.
                                        e.preventDefault();
                                        const next = parseInt(e.target.value, 10);
                                        if (next > 0) older(next);
                                        close();
                                    },
                                }),
                                h(
                                    "button",
                                    {
                                        type: "button",
                                        "aria-label": t("yearsMore"),
                                        disabled: count >= MAX_YEARS,
                                        onClick: () => older(count + 1),
                                    },
                                    svgNode(ICONS.plus)
                                )
                            )
                        ),
                        h("div", { key: "c", className: "tp-menu-title" }, t("periodInTitle")),
                        h(
                            "div",
                            { key: "d", className: "tp-chips" },
                            ...yearsAdded(joined).map((one) =>
                                chip(
                                    String(one),
                                    year === one,
                                    pick(() => onChange({ forgottenIn: one }))
                                )
                            )
                        ),
                    ];
                }
            );
        }

        // One choice from a list: [id, label, icon, count]
        // more: a switch below the choices, { label, icon, on, onToggle }
        function PickMenu({
            className,
            icon,
            title,
            choices,
            value,
            bare,
            on,
            disabled,
            more,
            onChange,
        }) {
            const [, label] = choices.find(([id]) => id === value);
            return h(
                Menu,
                { className, icon, label: bare ? `${title}: ${label}` : label, bare, on, disabled },
                (close) => [
                    h("div", { key: "title", className: "tp-menu-title" }, title),
                    ...choices.map(([id, text, mark, count]) =>
                        h(
                            "button",
                            {
                                key: id,
                                type: "button",
                                className: "tp-menu-row",
                                "aria-pressed": id === value,
                                disabled: count === 0 && id !== value,
                                onClick: () => {
                                    onChange(id);
                                    close();
                                },
                            },
                            h("span", { className: "tp-face" }, svgNode(mark)),
                            h("span", null, text),
                            count === undefined ? null : h("small", null, count),
                            id === value ? svgNode(ICONS.check) : null
                        )
                    ),
                    more
                        ? h(
                              "button",
                              {
                                  key: "more",
                                  type: "button",
                                  className: "tp-menu-row tp-menu-more",
                                  "aria-pressed": more.on,
                                  onClick: more.onToggle,
                              },
                              h("span", { className: "tp-face" }, svgNode(more.icon)),
                              h("span", null, more.label),
                              more.on ? svgNode(ICONS.check) : null
                          )
                        : null,
                ]
            );
        }

        const adderName = (id) =>
            ({ all: t("byAnyone"), others: t("byOthers"), me: t("byMe") })[id] ||
            t("byName", { name: people.get(id).name });

        // value: "all", "others", "me", or the address of one person. joined: true shows
        // the playlists of others, undefined means there are none.
        function AdderMenu({ value, choices, joined, disabled, onChange, onScope }) {
            const names = [adderName(value), joined ? t("scopeJoined") : null].filter(Boolean);
            return h(
                Menu,
                {
                    className: "tp-by",
                    icon: ICONS.people,
                    label: names.join(" • "),
                    bare: value === "all" && !joined, // nothing is filtered
                    on: value !== choices[0] || Boolean(joined),
                    disabled,
                },
                (close) => h(AdderChoices, { value, choices, joined, onChange, onScope, close })
            );
        }

        function AdderChoices({ value, choices, joined, onChange, onScope, close }) {
            const [asking, setAsking] = useState(false);
            const scope = (next) => {
                onScope(next);
                close();
            };
            if (asking) {
                return h(
                    "div",
                    { className: "tp-joined-ask", role: "alertdialog", "aria-label": t("joinedAsk") },
                    h("p", null, svgNode(ICONS.people), h("span", null, t("joinedAsk"))),
                    h(
                        "div",
                        null,
                        h(
                            "button",
                            {
                                type: "button",
                                className: "tp-btn tp-btn-ghost tp-btn-xs",
                                autoFocus: true,
                                onClick: () => setAsking(false),
                            },
                            t("cancel")
                        ),
                        h(
                            "button",
                            {
                                type: "button",
                                className: "tp-btn tp-btn-primary tp-btn-xs",
                                onClick: () => scope(true),
                            },
                            t("joinedShow")
                        )
                    )
                );
            }
            const chip = (label, active, onClick) =>
                h("button", { type: "button", "aria-pressed": active, onClick }, label);
            return [
                joined === undefined
                    ? null
                    : h("div", { key: "title", className: "tp-menu-title" }, t("scopeTitle")),
                joined === undefined
                    ? null
                    : h(
                          "div",
                          { key: "scope", className: "tp-chips tp-scope" },
                          chip(t("scopeMine"), !joined, () => scope(false)),
                          chip(t("scopeJoined"), joined, () => (joined ? close() : setAsking(true)))
                      ),
                ...choices.map((id) =>
                    h(
                        "button",
                        {
                            key: id,
                            type: "button",
                            className: "tp-menu-row",
                            "aria-pressed": id === value,
                            onClick: () => {
                                onChange(id);
                                close();
                            },
                        },
                        id.includes(":")
                            ? h(Face, people.get(id))
                            : h("span", { className: "tp-face" }, svgNode(ICONS.people)),
                        h("span", null, id.includes(":") ? people.get(id).name : adderName(id)),
                        id === value ? svgNode(ICONS.check) : null
                    )
                ),
            ];
        }

        // Reads when the playlists were played, if they are sorted by that.
        function useLastPlayed(on) {
            const [, redraw] = useState(null);
            useEffect(() => {
                if (!on) return;
                let alive = true;
                lastPlayed
                    .load()
                    .then(() => alive && redraw({}))
                    .catch((err) => console.warn("[WhoAddedThis] No play dates:", err));
                return () => {
                    alive = false;
                };
            }, [on]);
            return lastPlayed.times;
        }

        const listSortMenu = (disabled) =>
            h(PickMenu, {
                className: "tp-sort",
                icon: ICONS.sort,
                title: t("sortLabel"),
                choices: [
                    ["name", t("listSortName"), ICONS.list],
                    ["own", t("listSortOwn"), ICONS.grip],
                    ["spotify", t("listSortSpotify"), ICONS.library],
                    ["played", t("listSortPlayed"), ICONS.history],
                    ["added", t("listSortAdded"), ICONS.plus],
                    ["size", t("listSortSize"), ICONS.note],
                ],
                value: userPrefs.listSort,
                bare: true,
                on: userPrefs.listSort !== "name" || userPrefs.listReverse,
                more:
                    userPrefs.listSort === "own"
                        ? null
                        : {
                              label: t("listReverse"),
                              icon: ICONS.swap,
                              on: userPrefs.listReverse,
                              onToggle: () => updatePrefs({ listReverse: !userPrefs.listReverse }),
                          },
                disabled,
                onChange: (listSort) => updatePrefs({ listSort }),
            });

        // What a playlist is sorted by, below its name.
        function sortedBy(key) {
            const { listSort } = userPrefs;
            const { totalLength } = playlistIndex.playlists.get(key) || {};
            const fact = {
                played: () => listFacts.played(key) || { text: t("neverPlayed") },
                added: () => listFacts.added(key),
                size: () =>
                    Number.isInteger(totalLength)
                        ? { text: t("tracksFound", { count: totalLength }) }
                        : null,
            }[listSort]?.();
            // Without any play dates nothing is known about one of them either.
            if (!fact || (listSort === "played" && lastPlayed.times.size === 0)) return null;
            return h("small", { className: "tp-row-fact", title: fact.title }, fact.text);
        }

        // Rows with data-drag (their key) and data-group can be dragged with the mouse, each
        // within its group. The row itself follows the pointer and the others make room.
        function useReorder({ listRef, enabled, onDrop }) {
            const [drag, setDrag] = useState(null); // { key, group, order }
            const session = useRef(null);
            const latest = useRef(null);
            latest.current = onDrop;
            const rowsOf = (group) =>
                [...listRef.current.querySelectorAll("[data-drag]")].filter(
                    (el) => el.dataset.group === group
                );
            const keysOf = (rows) => rows.map((el) => el.dataset.drag);

            useEffect(() => () => session.current?.stop(false), []);

            React.useLayoutEffect(() => {
                const now = session.current;
                if (!drag || !now) return;
                if (!isStill()) {
                    for (const el of rowsOf(drag.group)) {
                        const old = now.spots.get(el.dataset.drag);
                        if (!old || el.dataset.drag === drag.key) continue;
                        const [x, y] = [old[0] - el.offsetLeft, old[1] - el.offsetTop];
                        if (!x && !y) continue;
                        el.animate(
                            [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
                            { duration: 160, easing: "ease" }
                        );
                    }
                }
                now.hold();
            }, [drag]);

            function start(e, key, group) {
                if (!enabled || e.button !== 0 || session.current) return;
                if (e.target.closest("button, input, .tp-ask")) return;
                const row = e.currentTarget;
                const list = listRef.current;
                const box = row.getBoundingClientRect();
                const grab = [e.clientX - box.left, e.clientY - box.top];
                let [x, y] = [e.clientX, e.clientY];
                let order = null; // set once the row has left its place
                let frame = 0;

                // Where the row would lie in the list if it was let go here.
                const at = () => {
                    const view = list.getBoundingClientRect();
                    return [
                        x - view.left + list.scrollLeft - grab[0],
                        y - view.top + list.scrollTop - grab[1],
                    ];
                };
                const now = {
                    spots: new Map(),
                    hold() {
                        const [left, top] = at();
                        row.style.translate = `${left - row.offsetLeft}px ${top - row.offsetTop}px`;
                    },
                    stop(done) {
                        cancelAnimationFrame(frame);
                        window.removeEventListener("mousemove", onMove, true);
                        window.removeEventListener("mouseup", onUp, true);
                        window.removeEventListener("keydown", onKey, true);
                        session.current = null;
                        if (!order) return;
                        const from = row.style.translate;
                        row.style.translate = "";
                        // The end of a drag is not a click.
                        const skip = (click) => {
                            click.stopPropagation();
                            click.preventDefault();
                        };
                        window.addEventListener("click", skip, true);
                        setTimeout(() => window.removeEventListener("click", skip, true), 0);
                        if (done) latest.current(order, key);
                        setDrag(null);
                        if (!isStill()) {
                            row.animate([{ translate: from }, { translate: "none" }], {
                                duration: 140,
                                easing: "ease-out",
                            });
                        }
                    },
                };
                session.current = now;

                function settle() {
                    const [left, top] = at();
                    const rows = rowsOf(group);
                    let best = null;
                    for (const el of rows) {
                        const far = Math.hypot(el.offsetLeft - left, el.offsetTop - top);
                        if (!best || far < best.far) best = { far, key: el.dataset.drag };
                    }
                    if (best && best.key !== key) {
                        const next = order.filter((other) => other !== key);
                        next.splice(order.indexOf(best.key), 0, key);
                        order = next;
                        for (const el of rows) {
                            now.spots.set(el.dataset.drag, [el.offsetLeft, el.offsetTop]);
                        }
                        setDrag({ key, group, order });
                    } else now.hold();
                }

                // Near the edges the list scrolls along.
                function tick() {
                    const view = list.getBoundingClientRect();
                    const over = Math.min(0, y - view.top - 34) + Math.max(0, y - view.bottom + 34);
                    if (over) list.scrollTop += Math.max(-14, Math.min(14, over / 3));
                    settle();
                    frame = requestAnimationFrame(tick);
                }

                function onMove(move) {
                    [x, y] = [move.clientX, move.clientY];
                    if (order || Math.hypot(x - e.clientX, y - e.clientY) < 5) return;
                    order = keysOf(rowsOf(group));
                    setDrag({ key, group, order });
                    frame = requestAnimationFrame(tick);
                }
                function onUp() {
                    if (order) settle();
                    now.stop(true);
                }
                function onKey(press) {
                    if (press.key !== "Escape" || !order) return;
                    press.preventDefault();
                    press.stopImmediatePropagation(); // Only the drag is given up
                    now.stop(false);
                }
                window.addEventListener("mousemove", onMove, true);
                window.addEventListener("mouseup", onUp, true);
                window.addEventListener("keydown", onKey, true);
            }

            // The same with the keyboard, one place at a time.
            function nudge(key, group, step) {
                const order = keysOf(rowsOf(group));
                const from = order.indexOf(key);
                const to = from + step;
                if (!enabled || from < 0 || to < 0 || to >= order.length) return;
                order.splice(from, 1);
                order.splice(to, 0, key);
                latest.current(order, key);
            }

            // The rows as they lie during a drag.
            function arrange(rows, keyOf, groupOf) {
                if (!drag) return rows;
                const known = new Map(rows.map((row) => [keyOf(row), row]));
                let i = 0;
                const next = rows.map((row) =>
                    groupOf(row) === drag.group ? known.get(drag.order[i++]) : row
                );
                return next.includes(undefined) || i !== drag.order.length ? rows : next;
            }

            return { dragged: drag?.key, start, nudge, arrange };
        }

        // The first row where a playlist is chosen. What was searched for is the name, else
        // it asks for one.
        function NewPlaylistRow({ name, active, onCreate, onCancel }) {
            const [asking, setAsking] = useState(false);
            const [text, setText] = useState("");
            const create = () => {
                if (!text.trim()) return;
                onCreate(text.trim());
                setAsking(false);
                setText("");
            };
            if (asking && !name) {
                return h(
                    "div",
                    { className: "tp-row tp-new-row tp-new-asking" },
                    h("span", { className: "tp-row-art tp-new-art" }, svgNode(ICONS.plus)),
                    h("input", {
                        type: "text",
                        autoFocus: true,
                        maxLength: 100,
                        placeholder: t("newPlaylistName"),
                        "aria-label": t("newPlaylistName"),
                        value: text,
                        onChange: (e) => setText(e.target.value),
                        onKeyDown: (e) => {
                            if (e.nativeEvent.isComposing) return;
                            if (e.key === "Enter") create();
                            else if (e.key === "Escape") {
                                setAsking(false);
                                setText("");
                                onCancel();
                            } else return;
                            e.preventDefault();
                            e.stopPropagation(); // Only the name is given up
                        },
                    }),
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-btn tp-btn-primary tp-btn-xs",
                            disabled: !text.trim(),
                            onClick: create,
                        },
                        t("newPlaylistAdd")
                    )
                );
            }
            return h(
                "button",
                {
                    type: "button",
                    id: "tp-tick-new",
                    className: `tp-row tp-new-row${active ? " tp-tick-active" : ""}`,
                    title: t("newPlaylistHint"),
                    onClick: () => (name ? onCreate(name) : setAsking(true)),
                },
                h("span", { className: "tp-row-art tp-new-art" }, svgNode(ICONS.plus)),
                h(
                    "span",
                    { className: "tp-row-label" },
                    name ? t("newPlaylistNamed", { name }) : t("newPlaylist")
                )
            );
        }

        // Takes the place of a view while a playlist is chosen. has: already in there.
        // fresh: a new playlist can be chosen too.
        function PlaylistPicker({
            title,
            has = [],
            without = null,
            fresh = false,
            onPick,
            onBack,
            onDragStart,
        }) {
            const [query, setQuery] = useState("");
            const [active, setActive] = useState(null); // a row, or -1: the new playlist
            const inputRef = useRef(null);
            const listRef = useRef(null);
            useLastPlayed(userPrefs.listSort === "played");
            useEffect(() => showActive(listRef.current), [active]);
            const locale = activeLocaleTag || "en";
            const needle = query.trim().toLocaleLowerCase(locale);
            const shown = sortLists(playlistIndex.playlists.values()).filter(
                (pl) => pl.uri !== without && pl.name.toLocaleLowerCase(locale).includes(needle)
            );
            return h(
                "div",
                {
                    className: "tp-main tp-copies-one",
                    onKeyDown: (e) => {
                        if (e.key !== "Escape") return;
                        e.stopPropagation(); // Only the picker closes
                        onBack();
                    },
                },
                h(
                    "div",
                    { className: "tp-header", onMouseDown: onDragStart },
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-back",
                            title: t("back"),
                            "aria-label": t("back"),
                            onClick: onBack,
                        },
                        svgNode(ICONS.chevron)
                    ),
                    h(
                        "div",
                        { className: "tp-title-wrap" },
                        h("div", { className: "tp-title", title }, title)
                    ),
                    h(CloseButton)
                ),
                h(
                    "div",
                    { className: "tp-search-wrap" },
                    h(
                        "div",
                        { className: "tp-search-box" },
                        svgNode(ICONS.search),
                        h("input", {
                            ref: inputRef,
                            className: "tp-search-input",
                            type: "text",
                            role: "combobox",
                            "aria-expanded": true,
                            "aria-controls": "tp-pick-list",
                            "aria-activedescendant":
                                active === -1 ? "tp-tick-new" : active !== null ? `tp-pick-${active}` : undefined,
                            autoFocus: true,
                            placeholder: t("playlistsSearch"),
                            "aria-label": t("playlistsSearch"),
                            value: query,
                            onChange: (e) => {
                                setQuery(e.target.value);
                                setActive(null);
                            },
                            onKeyDown: (e) => {
                                if (e.nativeEvent.isComposing || e.repeat && e.key === "Enter") return;
                                const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
                                if (step) {
                                    e.preventDefault();
                                    const next = active === null ? (step > 0 ? 0 : -1) : active + step;
                                    const first = fresh ? -1 : 0;
                                    setActive(Math.max(first, Math.min(shown.length - 1, next)));
                                    return;
                                }
                                if (e.key !== "Enter" && (e.key !== " " || active === null)) return;
                                if (active === null && !needle) return;
                                e.preventDefault();
                                if (active === -1) pressNew(listRef.current);
                                else if (shown[active ?? 0]) onPick(shown[active ?? 0]);
                                else if (fresh) onPick(newTarget(query.trim()));
                            },
                        })
                    )
                ),
                h(
                    "div",
                    { className: "tp-scroll", ref: listRef, id: "tp-pick-list" },
                    fresh
                        ? h(NewPlaylistRow, {
                              name: query.trim(),
                              active: active === -1,
                              onCancel: () => inputRef.current.focus(),
                              onCreate: (name) => onPick(newTarget(name)),
                          })
                        : null,
                    shown.length === 0
                        ? h(EmptyState, { icon: ICONS.emptySearch, text: t("historyNoMatch") })
                        : shown.map((pl, i) =>
                              h(
                                  "button",
                                  {
                                      key: pl.uri,
                                      type: "button",
                                      id: `tp-pick-${i}`,
                                      className: `tp-row tp-pick${i === active ? " tp-tick-active" : ""}`,
                                      onClick: () => onPick(pl),
                                  },
                                  pl.imageUrl
                                      ? h("img", {
                                            className: "tp-row-art",
                                            src: pl.imageUrl,
                                            alt: "",
                                            loading: "lazy",
                                        })
                                      : h(
                                            "span",
                                            { className: "tp-row-art" },
                                            svgNode(ICONS.playlist)
                                        ),
                                  h("span", { className: "tp-row-label", title: pl.name }, pl.name),
                                  isShared(pl.uri) ? h(SharedMark) : null,
                                  has.includes(pl.uri)
                                      ? h("span", { className: "tp-pill" }, t("moveHas"))
                                      : null
                              )
                          )
                )
            );
        }

        // The row the arrow keys are on.
        const showActive = (list) => {
            list?.querySelector(".tp-tick-active")?.scrollIntoView({ block: "nearest" });
        };
        const pressNew = (list) => list.querySelector(".tp-new-row").click();

        const TICKS_SHOWN = 80; // rows at first, so a filter stays fast with many playlists

        // Every playlist with a tick box: ticked means the tracks are in it. Nothing
        // happens before Save.
        function TicksView({ ticks, prefs, refreshing, onDragStart }) {
            const [track, setTrack] = useState(ticks.track);
            const [places, setPlaces] = useState(() => placesOf(ticks.track));
            const [changes, setChanges] = useState({}); // key: true (add) or false (remove)
            const [query, setQuery] = useState("");
            // The row that the keys tick. -1: the new playlist, null: none
            const [active, setActive] = useState(null);
            const [moving, setMoving] = useState(false); // with the arrows, so Space ticks
            const [limit, setLimit] = useState(TICKS_SHOWN);
            const [asking, setAsking] = useState(null);
            const [steps, setSteps] = useState({});
            const [phase, setPhase] = useState("select"); // select | saving | saved | undoing | undone
            const [outcome, setOutcome] = useState(null);
            const [rows, setRows] = useState(() => readPlaces(placesOf(ticks.track)));
            const toss = useToss();
            const mainRef = useRef(null);
            const inputRef = useRef(null);
            const listRef = useRef(null);
            const mountedRef = useRef(true);
            const madeRef = useRef(new Map()); // the playlists that come with Save
            const busy = phase === "saving" || phase === "undoing";
            const latest = useRef(null);
            latest.current = { track, busy, idle: !query && Object.keys(changes).length === 0 };

            // The rows keep their places while you work, so nothing jumps under the pointer.
            function readPlaces(now) {
                const locale = activeLocaleTag || "en";
                const recent = recentPlaylists()
                    .filter((uri) => !now.has(uri))
                    .slice(0, 5);
                const list = [...playlistIndex.playlists.values()].map((pl) => ({
                    key: pl.uri,
                    name: pl.name,
                    imageUrl: pl.imageUrl,
                    group: now.has(pl.uri) ? 0 : recent.includes(pl.uri) ? 1 : 2,
                    recent: recent.indexOf(pl.uri),
                }));
                list.push({
                    key: LIKED_KEY,
                    name: t("likedSongs"),
                    group: now.has(LIKED_KEY) ? 0 : 2,
                });
                for (const row of list) row.search = row.name.toLocaleLowerCase(locale);
                return list;
            }

            const grid = prefs.ticksView === "grid";
            const played = useLastPlayed(prefs.listSort === "played");
            // Closed, the ones used last lie between the others, at their own places.
            const groupOf = ({ group }) => (group === 1 && !prefs.ticksRecent ? 2 : group);
            const order = React.useMemo(
                () =>
                    sortLists(rows, ({ key }) => key).sort(
                        (a, b) =>
                            groupOf(a) - groupOf(b) ||
                            (groupOf(a) === 1 ? a.recent - b.recent : 0)
                    ),
                [rows, prefs.listSort, prefs.listReverse, prefs.listOrder, prefs.ticksRecent, played]
            );

            function readAgain() {
                if (!mountedRef.current || latest.current.busy) return;
                const now = placesOf(latest.current.track);
                setPlaces(now);
                if (latest.current.idle) setRows(readPlaces(now));
            }

            useEffect(() => {
                mountedRef.current = true;
                return () => {
                    mountedRef.current = false;
                };
            }, []);

            // Opened from the saved index: look for changes behind it. After a save the view
            // knows more than an index that was still being read. Rescan always counts.
            const savedRef = useRef(false);
            const rescanRef = useRef(false);
            useEffect(() => {
                if (refreshing) {
                    rescanRef.current = true;
                    return;
                }
                if (rescanRef.current) {
                    readAgain();
                    return;
                }
                const before = playlistIndex.revision;
                playlistIndex
                    .sync()
                    .then(() => learnShared(playlistIndex.lookup(...urisOf(ticks.track))))
                    .then(() => {
                        if (playlistIndex.revision !== before && !savedRef.current) readAgain();
                    })
                    .catch(() => {});
            }, [refreshing]);

            useEffect(() => showActive(listRef.current), [active, order]);

            const needle = query.trim().toLocaleLowerCase(activeLocaleTag || "en");
            const reorder = useReorder({
                listRef,
                enabled: !busy && !needle,
                onDrop: (keys, key) => moveList(allLists().map(({ uri }) => uri), keys, key),
            });
            const arranged = reorder.arrange(order, ({ key }) => key, (row) => String(groupOf(row)));
            const found = needle ? order.filter((row) => row.search.includes(needle)) : arranged;
            const shown = found.slice(0, limit);
            const keys = Object.keys(changes);
            const adds = keys.filter((key) => changes[key]).length;
            const removes = keys.length - adds;
            const signed = (plus, minus) =>
                [plus && `+${plus}`, minus && `−${minus}`].filter(Boolean).join(" ");
            const summary = signed(adds, removes);

            const stateOf = (key) =>
                key in changes ? (changes[key] ? "all" : "none") : places.get(key) || "none";

            function setChange(key, value) {
                setChanges((prev) => {
                    const next = { ...prev };
                    if (value === undefined) delete next[key];
                    else next[key] = value;
                    return next;
                });
                if (phase !== "select") {
                    setPhase("select");
                    setOutcome(null);
                    setSteps({});
                }
            }

            // Ticked, unticked, and with several tracks also back to "some of them".
            function toggle(key) {
                if (busy) return;
                setAsking(null);
                const was = places.get(key) || "none";
                const now = stateOf(key);
                if (now === "all") {
                    if (was === "none") setChange(key, undefined);
                    else if (isProtected(key)) setAsking(key);
                    else setChange(key, false);
                } else if (now === "some") setChange(key, true);
                else setChange(key, was === "none" ? true : undefined);
            }

            function answer(yes) {
                if (yes && asking) setChange(asking, false);
                setAsking(null);
                inputRef.current?.focus();
            }

            function addNew(name) {
                const target = newTarget(name);
                madeRef.current.set(target.uri, target);
                const search = name.toLocaleLowerCase(activeLocaleTag || "en");
                setRows((prev) => [{ key: target.uri, name, group: -1, search }, ...prev]);
                setChange(target.uri, true);
                setQuery("");
                setActive(null);
                setMoving(false);
                listRef.current.scrollTop = 0;
                inputRef.current.focus();
            }

            function onSearchKey(e) {
                if (e.nativeEvent.isComposing) return;
                const { key } = e;
                const row = shown[active];
                const up = key === "ArrowUp" || key === "ArrowLeft";
                const sideways = key === "ArrowLeft" || key === "ArrowRight";
                if ((e.ctrlKey || e.metaKey) && key.toLowerCase() === "z") {
                    if (query || !outcome?.entry || phase === "undone") return;
                    e.preventDefault();
                    undo();
                } else if (e.altKey && (key === "ArrowUp" || key === "ArrowDown")) {
                    e.preventDefault();
                    if (row) reorder.nudge(row.key, String(groupOf(row)), up ? -1 : 1);
                } else if (/^Arrow/.test(key)) {
                    // In the search the cursor moves sideways, in the grid the row does.
                    if (sideways && !(grid && moving)) return;
                    e.preventDefault();
                    step(key, up);
                } else if (key === " " && moving && active !== null && !busy) {
                    e.preventDefault();
                    if (row) toggle(row.key);
                    else pressNew(listRef.current);
                } else if (key === "Enter" && !e.repeat && !busy) {
                    e.preventDefault();
                    if (active === -1) pressNew(listRef.current);
                    else if (row && (needle || keys.length === 0)) {
                        toggle(row.key);
                        // On to the next name, or Enter once more to save.
                        if (needle && !(stateOf(row.key) === "all" && isProtected(row.key))) {
                            setQuery("");
                            setActive(null);
                            setMoving(false);
                        }
                    } else if (needle && shown.length === 0) addNew(query.trim());
                    else save();
                }
            }

            // From nowhere down to the first playlist, and up to the new one.
            function step(key, up) {
                setMoving(true);
                const last = shown.length - 1;
                if (active === null || active < 0) {
                    setActive(up || last < 0 ? -1 : 0);
                    return;
                }
                const els = [...listRef.current.querySelectorAll(".tp-tick")];
                const next = els.indexOf(rowBeside(els, els[active], key));
                if (next >= 0) setActive(next);
                else if (up) setActive(-1);
                else if (found.length > shown.length) setLimit(limit + 200);
            }

            // What flies on Save: the song into each playlist, or out of one into the bin.
            function flightOf(made) {
                const goes = Object.keys(changes);
                const adding = goes.filter((key) => changes[key]);
                const off = goes.filter((key) => !changes[key]);
                const room = off.length > 0 ? 3 : 4;
                const single = adding.length > room ? room - 1 : adding.length;
                const goals = adding.slice(0, single).map((key) => goalOf(key, made.get(key)));
                if (adding.length > single) goals.push({ more: adding.length - single });
                if (off.length > 0) goals.push(null);
                const did = new Set();
                return {
                    keys: [...adding, ...off],
                    did, // what really happened, for the way back
                    goals,
                    goalOf: (key) =>
                        off.includes(key) ? goals.length - 1 : Math.min(adding.indexOf(key), single),
                    coverOf: () => track.imageUrl,
                    onPiece: (key) => did.add(key),
                    // Into a playlist from the song above, out of one from its row.
                    findFrame: (key) => {
                        const main = mainRef.current;
                        const list = listRef.current.getBoundingClientRect();
                        const row = off.includes(key) && findByKey(main, "tick", key);
                        const box = row && row.getBoundingClientRect();
                        const seen = box && box.top >= list.top && box.bottom <= list.bottom;
                        return (
                            (seen && row.querySelector(".tp-row-art")) ||
                            main.querySelector(".tp-header .tp-cover") ||
                            "air"
                        );
                    },
                };
            }

            const applied = (from, done) => {
                const next = new Map(from);
                for (const [key, on] of Object.entries(done)) {
                    if (on) next.set(key, "all");
                    else next.delete(key);
                }
                return next;
            };

            function report(result) {
                if (result.failures.length === 0) {
                    return t("ticksSaved", { changes: signed(result.added, result.removed) });
                }
                const list = result.failures.join(", ");
                return result.addFailed
                    ? t("moveFailed", { name: list })
                    : t("ticksFailed", { list });
            }

            async function save() {
                if (busy || keys.length === 0) return;
                setAsking(null);
                savedRef.current = true;
                setPhase("saving");
                const done = {};
                const made = madeRef.current;
                const flight = flightOf(made);
                toss.start("in", flight.keys, flight);
                const result = await saveTicks(
                    track,
                    changes,
                    (key, step) => {
                        if (step === "done") done[key] = changes[key];
                        if (step !== "working") toss.land(key, step === "done");
                        if (mountedRef.current) setSteps((prev) => ({ ...prev, [key]: step }));
                    },
                    made
                );
                await toss.settle();
                if (!mountedRef.current) {
                    Spicetify.showNotification(report(result), result.failures.length > 0);
                    return;
                }
                toss.clear();
                const left = Object.fromEntries(
                    Object.entries(changes).filter(([key]) => !(key in done))
                );
                // From here on a new playlist is one like the others.
                for (const [key, target] of made) {
                    if (!(key in done)) continue;
                    const { uri } = target;
                    done[uri] = done[key];
                    delete done[key];
                    made.delete(key);
                    setRows((prev) =>
                        prev.map((row) => (row.key === key ? { ...row, key: uri } : row))
                    );
                }
                setOutcome({ ...result, places, likedUris: track.likedUris, flight, done });
                setPlaces(applied(places, done));
                if (LIKED_KEY in done) {
                    setTrack({ ...track, likedUris: done[LIKED_KEY] ? urisOf(track) : [] });
                }
                setChanges(left); // what failed stays as you set it
                setSteps({});
                setPhase("saved");
                inputRef.current?.focus();
            }

            async function undo() {
                if (busy || !outcome?.entry) return;
                setPhase("undoing");
                const { flight } = outcome;
                const back = flight.keys.filter((key) => flight.did.has(key)).reverse();
                toss.start("out", back, flight);
                const failures = await restoreEntry(outcome.entry);
                for (const key of back) toss.land(key, failures?.length === 0);
                await toss.settle();
                toss.clear();
                if (failures === null) return;
                if (!mountedRef.current || failures.length > 0) {
                    notifyRestored(outcome.entry, failures);
                }
                if (!mountedRef.current) return;
                if (failures.length > 0) {
                    setPhase("saved");
                    return;
                }
                setPlaces(outcome.places);
                setTrack({ ...track, likedUris: outcome.likedUris });
                setChanges({});
                setPhase("undone");
            }

            const goesFor = keys
                .filter((key) => !changes[key] && isShared(key))
                .map((key) => playlistIndex.playlists.get(key));
            const message =
                phase === "undone" ? t("ticksUndone") : outcome && !busy ? report(outcome) : null;
            const headings = {
                [-1]: t("newPlaylist"),
                0: t("ticksHere"),
                1: t("ticksRecent"),
                2: t("ticksRest"),
            };
            const heading = (group) =>
                group === 1
                    ? h(
                          "button",
                          {
                              key: "recent",
                              type: "button",
                              className: "tp-tick-heading tp-tick-fold",
                              "aria-expanded": prefs.ticksRecent,
                              onMouseDown: (e) => e.preventDefault(), // The search keeps the focus.
                              onClick: () => {
                                  setActive(null);
                                  updatePrefs({ ticksRecent: !prefs.ticksRecent });
                              },
                          },
                          svgNode(ICONS.chevron),
                          headings[1]
                      )
                    : h(
                          "div",
                          { key: group, className: "tp-tick-heading", role: "presentation" },
                          headings[group]
                      );
            const hasRecent = rows.some(({ group }) => group === 1);
            const unreadable = playlistIndex.failedPlaylists.size;

            return h(
                "div",
                { className: "tp-main tp-copies-one tp-ticks", ref: mainRef },
                h(
                    "div",
                    { className: "tp-header", onMouseDown: onDragStart },
                    ticks.back
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-back",
                                  title: t("back"),
                                  "aria-label": t("back"),
                                  disabled: busy,
                                  onClick: () =>
                                      ticks.back === true
                                          ? startScanAndOpenPurge(urisOf(track), {
                                                openIfEmpty: true,
                                            })
                                          : updateOverlay(ticks.back),
                              },
                              svgNode(ICONS.chevron)
                          )
                        : null,
                    track.imageUrl
                        ? h("img", {
                              className: "tp-cover",
                              src: track.imageUrl,
                              alt: "",
                              draggable: false,
                          })
                        : null,
                    h(
                        "div",
                        { className: "tp-title-wrap" },
                        h(
                            "div",
                            { className: "tp-title-line" },
                            h(
                                "div",
                                { className: "tp-title", title: track.name },
                                track.first || track.name
                            ),
                            songsOf(track),
                            h(Info, { text: `${t("ticksHint")} ${t("listDragHint")}` })
                        ),
                        h(
                            "div",
                            { className: "tp-subtitle", title: track.artists },
                            track.artists
                        )
                    ),
                    h(CloseButton)
                ),
                h(
                    "div",
                    { className: "tp-lists-tools" },
                    h(
                        "div",
                        { className: "tp-search-box" },
                        svgNode(ICONS.search),
                        h("input", {
                            ref: inputRef,
                            className: "tp-search-input",
                            type: "text",
                            autoFocus: true,
                            role: "combobox",
                            "aria-expanded": true,
                            "aria-controls": "tp-ticks-list",
                            "aria-activedescendant":
                                active === -1
                                    ? "tp-tick-new"
                                    : shown[active]
                                      ? `tp-tick-${active}`
                                      : undefined,
                            placeholder: t("playlistsSearch"),
                            "aria-label": t("playlistsSearch"),
                            value: query,
                            onChange: (e) => {
                                setQuery(e.target.value);
                                setActive(e.target.value.trim() ? 0 : null);
                                setMoving(false);
                                setLimit(TICKS_SHOWN);
                                listRef.current.scrollTop = 0;
                            },
                            onKeyDown: onSearchKey,
                        })
                    ),
                    listSortMenu(busy),
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-tool tp-ticks-view",
                            title: grid ? t("viewList") : t("viewGrid"),
                            "aria-label": grid ? t("viewList") : t("viewGrid"),
                            onMouseDown: (e) => e.preventDefault(),
                            onClick: () => updatePrefs({ ticksView: grid ? "list" : "grid" }),
                        },
                        svgNode(grid ? ICONS.list : ICONS.grid)
                    )
                ),
                unreadable > 0
                    ? h(
                          "div",
                          { className: "tp-warning", role: "status" },
                          t("unreadable", { count: unreadable })
                      )
                    : null,
                h(
                    "div",
                    {
                        className: `tp-scroll tp-sortable${grid ? " tp-ticks-grid" : ""}`,
                        ref: listRef,
                        id: "tp-ticks-list",
                        role: "listbox",
                        "aria-multiselectable": true,
                        "aria-label": t("tabPlaylists"),
                    },
                    busy ? null : h(NewPlaylistRow, {
                              name: query.trim(),
                              active: active === -1,
                              onCreate: addNew,
                              onCancel: () => inputRef.current.focus(),
                          }),
                    shown.length === 0
                        ? h(EmptyState, { icon: ICONS.emptySearch, text: t("historyNoMatch") })
                        : null,
                    shown.map((row, i) => {
                        const state = stateOf(row.key);
                        const change = changes[row.key];
                        const step = steps[row.key];
                        const group = groupOf(row);
                        const isFirst = !needle && (i === 0 || group !== groupOf(shown[i - 1]));
                        const canDrag = group === 0 || group === 2;
                        return h(
                            React.Fragment,
                            { key: row.key },
                            // Closed, only its title is left.
                            isFirst && group === 2 && hasRecent && !prefs.ticksRecent
                                ? heading(1)
                                : null,
                            isFirst ? heading(group) : null,
                            h(
                                "div",
                                {
                                    id: `tp-tick-${i}`,
                                    className: `tp-row tp-tick${i === active ? " tp-tick-active" : ""}${reorder.dragged === row.key ? " tp-dragged" : ""}`,
                                    "data-tick": row.key,
                                    ...(canDrag ? { "data-drag": row.key, "data-group": group } : null),
                                    role: "option",
                                    "aria-selected": state === "all",
                                    "aria-label": `${row.name}${state === "some" ? ` (${t("ticksSome")})` : ""}`,
                                    "aria-disabled": busy,
                                    "data-change":
                                        change === undefined ? undefined : change ? "add" : "remove",
                                    // The search keeps the focus.
                                    onMouseDown: (e) => {
                                        if (!e.target.closest(".tp-ask")) e.preventDefault();
                                        if (canDrag) reorder.start(e, row.key, String(group));
                                    },
                                    onClick: () => {
                                        inputRef.current.focus();
                                        setMoving(true);
                                        setActive(i);
                                        toggle(row.key);
                                    },
                                },
                                row.key === LIKED_KEY
                                    ? h(
                                          "span",
                                          { className: "tp-row-art tp-row-art-liked" },
                                          svgNode(ICONS.heart)
                                      )
                                    : row.imageUrl
                                      ? h("img", {
                                            className: "tp-row-art",
                                            src: row.imageUrl,
                                            alt: "",
                                            loading: "lazy",
                                            draggable: false,
                                        })
                                      : h(
                                            "span",
                                            { className: "tp-row-art" },
                                            svgNode(ICONS.playlist)
                                        ),
                                asking === row.key
                                    ? h(LockQuestion, { onAnswer: answer })
                                    : h(
                                          "span",
                                          { className: "tp-row-label", title: row.name },
                                          row.name,
                                          sortedBy(row.key)
                                      ),
                                change === undefined || asking === row.key || step
                                    ? null
                                    : h(
                                          "span",
                                          { className: "tp-tick-will" },
                                          svgNode(change ? ICONS.plus : ICONS.minus),
                                          change ? t("ticksWillAdd") : t("ticksWillRemove")
                                      ),
                                isProtected(row.key)
                                    ? h(
                                          "span",
                                          { className: "tps-shared" },
                                          svgNode(ICONS.lockClosed)
                                      )
                                    : null,
                                isShared(row.key) ? h(SharedMark) : null,
                                step === "working"
                                    ? h(
                                          "span",
                                          { className: "tp-check tp-check-busy" },
                                          svgNode(ICONS.spinner)
                                      )
                                    : h(
                                          "span",
                                          {
                                              className: `tp-check${state === "none" ? "" : " tp-check-in"}`,
                                          },
                                          state === "none"
                                              ? null
                                              : svgNode(
                                                    state === "all" ? ICONS.check : ICONS.minus
                                                )
                                      )
                            )
                        );
                    }),
                    found.length > shown.length
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-text-btn tp-more",
                                  onClick: () => setLimit(limit + 200),
                              },
                              t("showMore")
                          )
                        : null
                ),
                toss.tray,
                h(
                    Footer,
                    null,
                    message
                        ? h("span", { className: "tp-ticks-note", role: "status" }, message)
                        : goesFor.length > 0
                          ? h(SharedNote, { playlists: goesFor })
                          : active === null && keys.length === 0
                            ? h("span", { className: "tp-ticks-note tp-ticks-how" }, t("ticksHow"))
                            : h(
                                  "span",
                                  { className: "tp-ticks-note tp-ticks-how tp-ticks-keys" },
                                  moving
                                      ? h("span", null, h(Keys, { keys: [t("keySpace")] }), t("ticksKey"))
                                      : null,
                                  h(
                                      "span",
                                      null,
                                      h(Keys, { keys: ["Enter"] }),
                                      needle || keys.length === 0 ? t("ticksKey") : t("ticksSave")
                                  )
                              ),
                    h(
                        "div",
                        { className: "tp-footer-end" },
                        outcome?.entry && phase !== "undone"
                            ? h(
                                  "button",
                                  {
                                      type: "button",
                                      className: "tp-btn tp-btn-ghost tp-ticks-undo",
                                      "data-key": "undo",
                                      title: t("undo"),
                                      "aria-label": t("undo"),
                                      disabled: busy,
                                      onClick: undo,
                                  },
                                  svgNode(phase === "undoing" ? ICONS.spinner : ICONS.undo),
                                  h("span", null, t("undo"))
                              )
                            : null,
                        h(
                            "button",
                            {
                                type: "button",
                                className: "tp-btn tp-btn-primary tp-ticks-save",
                                "data-key": "save",
                                disabled: busy || keys.length === 0,
                                onClick: save,
                            },
                            phase === "saving" ? svgNode(ICONS.spinner) : null,
                            phase === "saving"
                                ? t("ticksSaving")
                                : summary
                                  ? `${t("ticksSave")}: ${summary}`
                                  : t("ticksSave")
                        )
                    )
                )
            );
        }

        // Between the list and the slider: move instead of remove, and who else it affects.
        function PurgeOptions({ purge, track, onMove }) {
            const { target } = purge;
            if (purge.totalFound === 0) return null;
            const label = target ? t("movingTo", { name: target.name }) : t("moveTo");
            return h(
                "div",
                { className: "tp-options" },
                target
                    ? null
                    : h(
                          "button",
                          {
                              type: "button",
                              className: "tp-option tp-ticks-open",
                              "data-key": "a",
                              disabled: purge.phase !== "select",
                              title: t("ticksMenu"),
                              "aria-label": t("ticksMenu"),
                              onClick: () => openTicks(urisOf(track), { back: true }),
                          },
                          svgNode(ICONS.plus),
                          h("b", null, t("ticksShort"))
                      ),
                h(
                    "button",
                    {
                        type: "button",
                        "data-key": "m",
                        className: `tp-option tp-move${target ? " tp-option-on" : ""}`,
                        disabled: purge.phase !== "select",
                        title: target ? t("moveStop") : label,
                        "aria-label": target ? `${label}. ${t("moveStop")}` : label,
                        onClick: () => (target ? purge.moveTo(null) : onMove()),
                    },
                    svgNode(ICONS.move),
                    h("b", null, label),
                    target ? svgNode(ICONS.close) : null
                ),
                h(SharedNote, { playlists: purge.shared })
            );
        }

        const pickerFor = (purge, scanResult, onDragStart, close) => ({
            title: t("moveTitle"),
            fresh: true,
            has: scanResult.playlists.map((pl) => pl.uri),
            onPick: (pl) => {
                purge.moveTo({ uri: pl.uri, id: pl.id, name: pl.name, isNew: pl.isNew });
                close();
            },
            onBack: close,
            onDragStart,
        });

        const addersOf = (playlists) =>
            playlists
                .flatMap((pl) => pl.occurrences)
                .filter(isByOther)
                .map((occ) => occ.addedBy);

        // Selection, removal and undo, shared by every layout.
        function usePurge(purgeData) {
            const { track, scanResult } = purgeData;
            const [removeLiked, setRemoveLiked] = useState(
                Boolean(scanResult.liked) && !isProtected(LIKED_KEY)
            );
            const [target, setTarget] = useState(null); // the playlist to move to
            const [selectedMap, setSelectedMap] = useState(() => {
                const map = {};
                for (const pl of scanResult.playlists) {
                    map[pl.uri] =
                        !isProtected(pl.uri) && !(userPrefs.sharedOff && isShared(pl.uri));
                }
                return map;
            });
            const [steps, setSteps] = useState({});
            const [phase, setPhase] = useState("select"); // select | removing | removed | restoring | restored
            const [outcome, setOutcome] = useState(null); // { entry, removed, failures }
            const [cue, setCue] = useState(false); // a good moment for the support screen
            const [asking, setAsking] = useState(null); // the locked playlist in question

            const mountedRef = useRef(true);
            useEffect(() => {
                mountedRef.current = true;
                return () => {
                    mountedRef.current = false;
                };
            }, []);

            const selectedPlaylists = scanResult.playlists.filter((pl) => selectedMap[pl.uri]);
            const totalFound = (scanResult.liked ? 1 : 0) + scanResult.playlists.length;
            const totalSelected = (removeLiked ? 1 : 0) + selectedPlaylists.length;
            // Select all leaves protected playlists as they are.
            const open = scanResult.playlists.filter(
                (pl) => !isProtected(pl.uri) && pl.uri !== target?.uri
            );
            const likedOpen = Boolean(scanResult.liked) && !isProtected(LIKED_KEY);
            const allSelected =
                (likedOpen || open.length > 0) &&
                (!likedOpen || removeLiked) &&
                open.every((pl) => selectedMap[pl.uri]);

            function toggleAll() {
                const next = !allSelected;
                if (!next) {
                    setRemoveLiked(false);
                    setSelectedMap({});
                    return;
                }
                if (likedOpen) setRemoveLiked(true);
                setSelectedMap((prev) => ({
                    ...prev,
                    ...Object.fromEntries(open.map((pl) => [pl.uri, true])),
                }));
            }

            // The track stays in the playlist it moves to, or arrives there.
            function moveTo(pl) {
                setTarget(pl);
                setAsking(null);
                if (pl) setTicked(pl.uri, false);
            }

            function removedMessage(removed) {
                if (target) return t("movedDone", { name: track.name, playlist: target.name });
                return removed === 1
                    ? t("removedSuccessOne", { name: track.name })
                    : t("removedSuccessMany", { name: track.name, count: removed });
            }

            async function handleRemove() {
                if (totalSelected === 0 || phase !== "select") return;
                setAsking(null);
                setPhase("removing");

                const result = await purgeTrack(
                    track,
                    { liked: removeLiked, playlists: selectedPlaylists, target },
                    (key, step) => setSteps((prev) => ({ ...prev, [key]: step }))
                );

                const playing = Spicetify.Player.data?.item?.uri;
                if (
                    userPrefs.skipAfterRemove &&
                    result.removed &&
                    urisOf(track).includes(playing)
                ) {
                    Spicetify.Player.next();
                }

                const support =
                    result.removed > 0 &&
                    mountedRef.current &&
                    result.failures.length === 0 &&
                    supportNote.isGoodMoment(countOfEntry(result.entry));
                if (mountedRef.current) {
                    setCue(support);
                    setOutcome(result);
                    setPhase("removed");
                    return;
                }
                // The panel was closed while removing: report outside it.
                if (result.moveFailed) {
                    Spicetify.showNotification(t("moveFailed", { name: target.name }), true);
                } else if (result.failures.length === 0) {
                    Spicetify.showNotification(removedMessage(result.removed));
                } else {
                    Spicetify.showNotification(
                        t("removedPartial", {
                            removed: result.removed,
                            failed: result.failures.length,
                        }),
                        true
                    );
                }
            }

            async function handleUndo() {
                if (phase !== "removed" || !outcome?.entry) return;
                setPhase("restoring");
                const failures = await restoreEntry(outcome.entry);
                if (failures === null) return;
                if (mountedRef.current && failures.length === 0) {
                    setPhase("restored");
                    return;
                }
                if (mountedRef.current) setPhase("removed");
                notifyRestored(outcome.entry, failures);
            }

            function setTicked(key, on) {
                if (on && key === target?.uri) setTarget(null);
                if (key === LIKED_KEY) setRemoveLiked(on);
                else setSelectedMap((prev) => ({ ...prev, [key]: on }));
            }

            function toggle(key) {
                const on = key === LIKED_KEY ? removeLiked : Boolean(selectedMap[key]);
                const ask = !on && isProtected(key);
                setAsking(ask ? key : null);
                if (!ask) setTicked(key, !on);
            }

            function answer(yes) {
                if (yes && asking) setTicked(asking, true);
                setAsking(null);
            }

            // A locked playlist starts unticked. Ticking it for one track takes a second yes.
            function toggleProtected(key) {
                if (phase !== "select") return;
                const pl = scanResult.playlists.find((item) => item.uri === key);
                const protect = !isProtected(key);
                setProtected(key, protect ? pl || { name: t("likedSongs") } : null);
                setAsking(null);
                setTicked(key, !protect);
            }

            function message() {
                if (!outcome) return null;
                if (phase === "restored") return t("restoredSuccess", { name: track.name });
                if (outcome.moveFailed) return t("moveFailed", { name: target.name });
                return outcome.failures.length > 0
                    ? t("removedPartial", {
                          removed: outcome.removed,
                          failed: outcome.failures.length,
                      })
                    : removedMessage(outcome.removed);
            }

            return {
                phase,
                steps,
                outcome,
                removeLiked,
                selectedMap,
                totalFound,
                totalSelected,
                allSelected,
                toggle,
                asking: phase === "select" ? asking : null,
                answer,
                toggleAll,
                toggleProtected,
                target,
                moveTo,
                shared: selectedPlaylists.filter((pl) => isShared(pl.uri)),
                cue: phase === "removed" && cue,
                message,
                remove: handleRemove,
                undo: handleUndo,
            };
        }

        // Asks once more before it removes. The slider does not need this.
        function RemoveButton({ label, question, busy, disabled, onRemove, children }) {
            const [asking, setAsking] = useState(false);
            const noRef = useRef(null);
            useEffect(() => setAsking(false), [question]);
            useEffect(() => {
                if (asking) noRef.current.focus({ preventScroll: true });
            }, [asking]);
            const button = (className, props, ...content) =>
                h(
                    "button",
                    { type: "button", className: `tp-btn ${className}`, ...props },
                    ...content
                );

            if (asking && !busy && !disabled) {
                return h(
                    "div",
                    { className: "tp-footer-end tp-sure" },
                    h("span", { role: "alert" }, question),
                    button(
                        "tp-btn-ghost",
                        { ref: noRef, onClick: () => setAsking(false) },
                        t("no")
                    ),
                    button(
                        "tp-btn-danger tp-sure-yes",
                        {
                            onClick: (e) => {
                                // The second half of a double click is not an answer.
                                if (e.detail > 1) return;
                                setAsking(false);
                                onRemove();
                            },
                        },
                        t("yes")
                    )
                );
            }
            return h(
                "div",
                { className: "tp-footer-end" },
                children,
                button(
                    "tp-btn-danger",
                    { disabled: disabled || busy, onClick: () => setAsking(true) },
                    busy ? svgNode(ICONS.spinner) : null,
                    busy ? t("removing") : label
                )
            );
        }

        function PurgeView({ purgeData, onDragStart }) {
            const { track, scanResult } = purgeData;
            const purge = usePurge(purgeData);
            const { phase, steps, outcome, removeLiked, selectedMap } = purge;
            const { totalFound, totalSelected, allSelected } = purge;
            const mainRef = useRef(null);
            const places = [
                ...(scanResult.liked ? [{ key: LIKED_KEY }] : []),
                ...scanResult.playlists.map(({ uri }) => ({ key: uri })),
            ];
            const { toss, view, away, isAway, remove, undo, tray } = usePurgeToss(
                purge,
                places,
                track,
                (key) =>
                    key === COVER_KEY
                        ? mainRef.current.querySelector(".tp-header .tp-cover")
                        : findByKey(mainRef.current, "place", key)?.querySelector(".tp-row-art")
            );
            const removing = view === "removing" || view === "restoring";
            const [picking, setPicking] = useState(false);
            usePeople(addersOf(scanResult.playlists));
            if (picking) {
                return h(
                    PlaylistPicker,
                    pickerFor(purge, scanResult, onDragStart, () => setPicking(false))
                );
            }

            const header = h(Header, {
                title: track.name,
                subtitle: track.artists,
                track,
                onDragStart,
            });

            if (outcome && !toss) {
                const restored = phase === "restored";
                const restoring = phase === "restoring";
                const partial = outcome.failures.length > 0;
                return h(
                    "div",
                    { className: "tp-main" },
                    header,
                    h(
                        "div",
                        { className: "tp-result", role: "status" },
                        h(
                            "span",
                            {
                                key: restored ? "restored" : "removed",
                                className: `tp-result-mark${restored ? " tp-result-mark-keep" : ""}`,
                            },
                            svgNode(restored ? ICONS.undoLarge : ICONS.logoLarge)
                        ),
                        h(
                            "div",
                            { className: "tp-result-text" },
                            purge.message(),
                            outcome.entry && !restored ? h(Info, { text: t("restoreNote") }) : null
                        ),
                        partial && !restored
                            ? h("div", { className: "tp-result-note" }, outcome.failures.join(", "))
                            : null
                    ),
                    purge.cue ? h(SupportCue) : null,
                    h(
                        Footer,
                        null,
                        h(
                            "div",
                            { className: "tp-footer-end" },
                            h(
                                "button",
                                {
                                    type: "button",
                                    className: "tp-btn tp-btn-ghost",
                                    onClick: closeOverlay,
                                },
                                t("close")
                            ),
                            outcome.entry && !restored
                                ? h(
                                      "button",
                                      {
                                          type: "button",
                                          className: "tp-btn tp-btn-primary",
                                          disabled: restoring,
                                          "data-key": "undo",
                                          onClick: undo,
                                      },
                                      svgNode(restoring ? ICONS.spinner : ICONS.undo),
                                      t("undo")
                                  )
                                : null
                        )
                    )
                );
            }

            return h(
                "div",
                {
                    className: `tp-main${toss && away.has(COVER_KEY) ? " tp-cover-away" : ""}`,
                    ref: mainRef,
                },
                header,
                scanResult.unreadable > 0
                    ? h(
                          "div",
                          { className: "tp-warning", role: "status" },
                          t("unreadable", { count: scanResult.unreadable })
                      )
                    : null,
                totalFound > 0
                    ? h(
                          "div",
                          { className: "tp-subbar" },
                          h("span", null, t("foundInMany"), h("b", null, String(totalFound))),
                          totalFound > 1
                              ? h(
                                    "button",
                                    {
                                        type: "button",
                                        className: "tp-text-btn",
                                        disabled: removing,
                                        "data-key": "all",
                                        onClick: purge.toggleAll,
                                    },
                                    allSelected ? t("deselectAll") : t("selectAll")
                                )
                              : null
                      )
                    : null,
                h(
                    "div",
                    { className: "tp-scroll" },
                    totalFound === 0
                        ? h(EmptyTrack, { track })
                        : null,
                    scanResult.liked
                        ? h(PlaceRow, {
                              key: LIKED_KEY,
                              id: LIKED_KEY,
                              away: isAway(LIKED_KEY),
                              label: t("likedSongs"),
                              art: h(
                                  "span",
                                  { className: "tp-row-art tp-row-art-liked" },
                                  svgNode(ICONS.heart)
                              ),
                              checked: removeLiked,
                              step: steps[LIKED_KEY],
                              locked: removing,
                              guarded: isProtected(LIKED_KEY),
                              asking: purge.asking === LIKED_KEY,
                              onAnswer: purge.answer,
                              openKey: LIKED_KEY,
                              onToggle: () => purge.toggle(LIKED_KEY),
                              onProtect: () => purge.toggleProtected(LIKED_KEY),
                          })
                        : null,
                    ...scanResult.playlists.map((pl) =>
                        h(PlaceRow, {
                            key: pl.uri,
                            id: pl.uri,
                            away: isAway(pl.uri),
                            label: pl.name,
                            art: pl.imageUrl
                                ? h("img", { className: "tp-row-art", src: pl.imageUrl, alt: "" })
                                : h("span", { className: "tp-row-art" }, svgNode(ICONS.playlist)),
                            count: pl.count,
                            checked: Boolean(selectedMap[pl.uri]),
                            step: steps[pl.uri],
                            locked: removing,
                            guarded: isProtected(pl.uri),
                            asking: purge.asking === pl.uri,
                            onAnswer: purge.answer,
                            openKey: pl.uri,
                            trackUri: track.uri,
                            adder: pl.occurrences.find(isByOther),
                            shared: isShared(pl.uri),
                            onToggle: () => purge.toggle(pl.uri),
                            onProtect: () => purge.toggleProtected(pl.uri),
                        })
                    )
                ),
                tray,
                toss ? null : h(PurgeOptions, { purge, track, onMove: () => setPicking(true) }),
                h(
                    Footer,
                    null,
                    view === "restoring"
                        ? h(
                              "div",
                              { className: "tp-footer-end" },
                              h(
                                  "button",
                                  {
                                      type: "button",
                                      className: "tp-btn tp-btn-primary",
                                      disabled: true,
                                  },
                                  svgNode(ICONS.spinner),
                                  t("undo")
                              )
                          )
                        : totalFound > 0
                        ? h(
                              RemoveButton,
                              {
                                  label: purge.target
                                      ? t("moveCount", { count: totalSelected })
                                      : t("removeCount", { count: totalSelected }),
                                  question: purge.target
                                      ? t("moveAsk", { name: purge.target.name })
                                      : t("removeAsk", { count: totalSelected }),
                                  busy: removing,
                                  disabled: totalSelected === 0,
                                  onRemove: remove,
                              },
                              h(
                                  "button",
                                  {
                                      type: "button",
                                      className: "tp-btn tp-btn-ghost",
                                      disabled: removing,
                                      onClick: closeOverlay,
                                  },
                                  totalFound > 0 ? t("cancel") : t("close")
                              )
                          )
                        : h(
                              "div",
                              { className: "tp-footer-end" },
                              h(
                                  "button",
                                  {
                                      type: "button",
                                      className: "tp-btn tp-btn-ghost",
                                      disabled: removing,
                                      onClick: closeOverlay,
                                  },
                                  totalFound > 0 ? t("cancel") : t("close")
                              )
                          )
                )
            );
        }

        // ---------------------------------------------------------------------
        // Slice layout
        // ---------------------------------------------------------------------

        // The playlist as a row of blocks, one per track (or per few tracks in a
        // long one). Copies of the track are lit at their real position.
        const formatSpots = (indexes) =>
            indexes.length > 3 ? `×${indexes.length}` : indexes.map((i) => i + 1).join(", ");

        function stripBlocks(total, indexes) {
            const count = Math.max(indexes.length, Math.min(Math.max(total, 1), 20));
            const lit = new Set(
                indexes.map((index) =>
                    Math.min(count - 1, Math.floor((index / Math.max(total, 1)) * count))
                )
            );
            return Array.from({ length: count }, (_, i) => ({ lit: lit.has(i) }));
        }

        function Blocks({ blocks, order }) {
            return h(
                "span",
                { className: "tps-blocks", "aria-hidden": true, style: { "--n": order } },
                ...blocks.map((block, i) =>
                    h("span", {
                        key: i,
                        className: `tps-block${block.lit ? " tps-lit" : ""}`,
                        style: { "--w": block.weight },
                    })
                )
            );
        }

        const COVER_KEY = "cover";

        function Artwork({ className, imageUrl, icon, away, open, children }) {
            return h(
                "span",
                {
                    className: `tps-frame tp-open ${className}${away ? " tps-away" : ""}`,
                    ...open,
                },
                imageUrl
                    ? h("img", { className: "tps-pic", src: imageUrl, alt: "", draggable: false })
                    : h("span", { className: "tps-pic" }, svgNode(icon)),
                children,
                h(OpenHint)
            );
        }

        const Strip = React.memo(function Strip({
            id,
            place,
            order,
            checked,
            state,
            locked,
            guarded,
            asking,
            onAnswer,
            trackUri,
            onToggle,
            onProtect,
        }) {
            const blocks = React.useMemo(
                () =>
                    // The order of Liked Songs is not read: one piece, one long block.
                    place.liked
                        ? [{ lit: true }, { lit: false, weight: 19 }]
                        : stripBlocks(place.total, place.indexes),
                [place]
            );
            return h(
                "div",
                {
                    className: `tps-strip${checked ? "" : " tps-kept"}${state ? ` tps-${state}` : ""}`,
                    "data-strip": id,
                    role: "checkbox",
                    tabIndex: locked ? -1 : 0,
                    "aria-checked": checked,
                    "aria-disabled": locked,
                    ...rowHandlers(
                        locked,
                        () => onToggle(id),
                        () => onProtect(id),
                        () => openInSpotify(id, place.liked ? undefined : trackUri)
                    ),
                },
                h(Artwork, {
                    className: "tps-art",
                    imageUrl: place.imageUrl,
                    icon: place.liked ? ICONS.heart : ICONS.playlist,
                    away: state === "gone",
                    open: openProps(id, place.liked ? undefined : trackUri),
                }),
                h(
                    "span",
                    { className: "tps-line" },
                    h("span", { title: place.name }, place.name),
                    place.shared ? h(SharedMark) : null,
                    h(LockButton, { on: guarded, onToggle: () => !locked && onProtect(id) }),
                    place.spot
                        ? h("span", { className: "tps-spot", dir: "ltr" }, place.spot)
                        : null,
                    h(
                        "span",
                        { className: `tps-tick${checked ? " tps-tick-on" : ""}` },
                        checked ? svgNode(ICONS.check) : null
                    )
                ),
                asking
                    ? h(LockQuestion, { onAnswer })
                    : h(Blocks, { blocks, order: Math.min(order, 8) }),
                place.adder ? h(Adder, { entry: place.adder }) : null
            );
        });

        const SLIDE_DONE = 0.92; // letting go beyond this counts as done

        // Drag from one end to the other. Reversed, it starts at the far end.
        function SlideControl({
            label,
            count,
            icon,
            armedIcon,
            busy,
            disabled,
            reversed,
            clickRuns,
            onMove,
            onDone,
        }) {
            const trackRef = useRef(null);
            const knobRef = useRef(null);
            const trailRef = useRef(null);
            const drag = useRef({ value: 0, frame: 0 });
            const fromRight = Boolean(reversed);

            function place(value, settle) {
                const [track, knob] = [trackRef.current, knobRef.current];
                if (!track || !knob) return;
                const room = track.clientWidth - knob.offsetWidth - 10;
                const x = fromRight ? room * (1 - value) : room * value;
                drag.current.value = value;
                knob.classList.toggle("tps-settle", Boolean(settle));
                knob.style.transform = `translateX(${x}px)`;
                track.classList.toggle("tps-armed", !busy && value > SLIDE_DONE);
                const trail = trailRef.current;
                trail.classList.toggle("tps-settle", Boolean(settle));
                trail.style.clipPath = fromRight
                    ? `inset(0 0 0 ${x}px round 10px)`
                    : `inset(0 ${room - x}px 0 0 round 10px)`;
                onMove?.(value, settle);
            }

            React.useLayoutEffect(() => {
                place(busy ? 1 : 0, false);
                const observer = new ResizeObserver(() => place(drag.current.value, false));
                observer.observe(trackRef.current);
                return () => {
                    observer.disconnect();
                    cancelAnimationFrame(drag.current.frame);
                };
            }, [busy, reversed]);

            function finish() {
                place(1, true);
                onDone();
            }

            function run() {
                const start = performance.now();
                const step = (now) => {
                    const at = Math.min(1, (now - start) / 420);
                    place(at * at * (3 - 2 * at), false);
                    if (at < 1) drag.current.frame = requestAnimationFrame(step);
                    else finish();
                };
                drag.current.frame = requestAnimationFrame(step);
            }

            function onPointerDown(e) {
                if (e.button !== 0 || disabled || busy) return;
                const knob = knobRef.current;
                const room = trackRef.current.clientWidth - knob.offsetWidth - 10;
                const startX = e.clientX;
                let moved = false;
                knob.setPointerCapture(e.pointerId);

                const move = (ev) => {
                    const delta = (ev.clientX - startX) * (fromRight ? -1 : 1);
                    if (Math.abs(delta) > 3) moved = true;
                    if (moved) place(Math.max(0, Math.min(1, delta / room)), false);
                };
                const end = (ev) => {
                    knob.removeEventListener("pointermove", move);
                    knob.removeEventListener("pointerup", end);
                    knob.removeEventListener("pointercancel", end);
                    drag.current.moved = moved;
                    if (ev.type === "pointerup" && drag.current.value > SLIDE_DONE) finish();
                    else place(0, true);
                };
                knob.addEventListener("pointermove", move);
                knob.addEventListener("pointerup", end);
                knob.addEventListener("pointercancel", end);
            }

            function onClick(e) {
                if (disabled || busy) return;
                // Keyboard and screen readers click without a pointer.
                if (e.detail === 0 || (clickRuns && !drag.current.moved)) {
                    run();
                    return;
                }
                if (drag.current.moved) return;
                const knob = knobRef.current;
                knob.classList.remove("tps-nudge");
                void knob.offsetWidth;
                knob.classList.add("tps-nudge");
            }

            const words = h(
                "span",
                { className: "tps-slide-label" },
                h("b", null, label),
                count ? h("span", { className: "tps-slide-count" }, count) : null
            );
            return h(
                "div",
                {
                    ref: trackRef,
                    className: `tps-slide${busy ? " tps-slide-busy" : ""}${reversed ? " tps-slide-back" : ""}${disabled && !busy ? " tps-slide-off" : ""}`,
                    style: { "--dir": fromRight ? -1 : 1 },
                },
                words,
                h("span", { className: "tps-trail", ref: trailRef, "aria-hidden": true }, words),
                h(
                    "button",
                    {
                        ref: knobRef,
                        type: "button",
                        className: "tps-knob",
                        "data-key": clickRuns ? "undo" : undefined,
                        "aria-label": count ? `${label} (${count})` : label,
                        disabled: disabled || busy,
                        onPointerDown,
                        onClick,
                    },
                    busy
                        ? svgNode(ICONS.spinner)
                        : [
                              h("span", { key: "go", className: "tps-knob-go" }, svgNode(icon)),
                              h(
                                  "span",
                                  { key: "do", className: "tps-knob-do" },
                                  svgNode(armedIcon)
                              ),
                          ]
                )
            );
        }

        function Note({ icon, children }) {
            return h(
                "div",
                { className: "tps-note", role: "status" },
                h("span", { className: "tps-note-icon" }, svgNode(icon)),
                h("span", null, children)
            );
        }

        const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const findByKey = (root, name, key) =>
            Array.from(root.querySelectorAll(`[data-${name}]`)).find(
                (el) => el.dataset[name] === key
            );

        // Where pieces land instead of the bin: a playlist, seen as a sleeve with its cover.
        function goalOf(key, target) {
            const pl = playlistIndex.playlists.get(key) || target;
            return { name: pl?.name, imageUrl: pl?.imageUrl, liked: key === LIKED_KEY };
        }

        // The back of each goal lies behind the pieces, the front hides what has landed.
        const goalBack = (goal, i) =>
            goal
                ? h("span", { key: i, className: "tps-sleeve-back" })
                : h("span", { key: i, className: "tps-lid" }, svgNode(ICONS.lid));
        const goalFront = (goal, i) =>
            goal
                ? h(
                      "span",
                      {
                          key: i,
                          className: `tps-sleeve${goal.liked ? " tps-sleeve-liked" : ""}`,
                          title: goal.name,
                      },
                      goal.imageUrl
                          ? h("img", { src: goal.imageUrl, alt: "" })
                          : goal.more
                            ? h("b", null, `+${goal.more}`)
                            : svgNode(goal.liked ? ICONS.heart : ICONS.playlist)
                  )
                : h("span", { key: i, className: "tps-bin" }, svgNode(ICONS.bin));

        const BIN = [null];

        // Throws the pieces into a bin, or into the playlists they go to, one after another,
        // or brings them back in reverse. Runs beside the real work, but a piece only flies
        // once Spotify has confirmed it (isReady). findFrame says where it starts: "air" is
        // the middle of the list, for one that is not on screen.
        function Toss({
            kind,
            keys,
            goals = BIN,
            goalOf: goalAt = () => 0,
            findFrame,
            isReady,
            coverOf,
            onPiece,
            onEnd,
        }) {
            const trayRef = useRef(null);

            useEffect(() => {
                const tray = trayRef.current;
                const layer = tray.children[1];
                const [backs, fronts] = [tray.children[0], tray.children[2]].map((el) => [
                    ...el.children,
                ]);
                // The list ends in rounded corners above the bin, not in a straight cut.
                const list = tray.closest(".tp-panel").querySelector(".tps-list, .tp-scroll");
                const strip = list?.querySelector(".tps-strip");
                if (strip) {
                    const [box, row] = [list, strip].map((el) => el.getBoundingClientRect());
                    const { borderRadius } = getComputedStyle(strip);
                    list.style.clipPath = `inset(0 ${box.right - row.right}px 0 ${row.left - box.left}px round 0 0 ${borderRadius} ${borderRadius})`;
                }
                const out = kind === "out";
                // Many pieces fly closer together, then several at once.
                const many = keys.length > 40;
                // On the way back every page of a long list waits for its landings.
                const pages = list ? list.scrollHeight / Math.max(1, list.clientHeight) : 1;
                const left = 4200 - pages * 340;
                const gap = many
                    ? Math.max(24, 4000 / keys.length)
                    : out
                      ? Math.max(60, Math.min(360, 2100 / keys.length, left / keys.length))
                      : Math.max(110, Math.min(360, 2600 / keys.length));
                const atOnce = many ? Math.ceil((keys.length * gap) / 4500) : 1;
                const flight = many ? 440 : Math.min(560, gap + 240);
                let alive = true;
                const middle = (el) => {
                    const box = el.getBoundingClientRect();
                    const [left, top] = [box.left + box.width / 2 - 24, box.top + box.height / 2 - 24];
                    return { left, top, width: 48, height: 48 };
                };

                const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
                const play = (el, frames, duration, options) =>
                    el
                        .animate(frames, { duration, fill: "both", easing: "ease", ...options })
                        .finished.catch(() => {});
                const both = (frames, duration) =>
                    Promise.all([...backs, ...fronts].map((el) => play(el, frames, duration)));
                // The lid of a bin turns, the back of a sleeve comes up.
                const flap = (opens, duration, options) =>
                    Promise.all(
                        backs.map((el) => {
                            const lid = el.querySelector("g");
                            const open = {
                                transform: lid
                                    ? "rotate(48deg) translateY(-3px)"
                                    : "translateY(-9px)",
                            };
                            const shut = { transform: "none" };
                            const frames = opens ? [shut, open] : [open, shut];
                            return play(lid || el, frames, duration, options);
                        })
                    );

                // How far the list must scroll to show the whole row.
                function distance(frame) {
                    if (frame === "air") return 0;
                    const list = frame.closest(".tps-list, .tp-scroll");
                    if (!list) return 0;
                    const [box, row] = [list, frame.parentElement].map((el) =>
                        el.getBoundingClientRect()
                    );
                    if (many) {
                        const seen = row.top >= box.top - 1 && row.bottom <= box.bottom + 1;
                        const room = list.scrollHeight - list.clientHeight - list.scrollTop;
                        if (seen) return 0;
                        return row.top < box.top
                            ? Math.max(-list.scrollTop, row.bottom - box.bottom)
                            : Math.min(room, row.top - box.top);
                    }
                    // On the way back up, a page at a time: each scroll waits for landings.
                    if (row.top < box.top) return out ? row.bottom - box.bottom : row.top - box.top;
                    return Math.max(0, row.bottom - box.bottom);
                }

                function scrollTo(frame) {
                    const by = distance(frame);
                    if (Math.abs(by) < 2) return null;
                    const list = frame.closest(".tps-list, .tp-scroll");
                    const [from, start, time] = [list.scrollTop, performance.now(), gap * 0.7];
                    return new Promise((resolve) => {
                        const step = (now) => {
                            const at = Math.max(0, Math.min(1, (now - start) / time));
                            list.scrollTop = from + by * at * (2 - at);
                            if (at < 1 && alive) requestAnimationFrame(step);
                            else resolve();
                        };
                        requestAnimationFrame(step);
                    });
                }

                async function fly(key, frame, turn) {
                    const front = fronts[goalAt(key)];
                    const isAir = frame === "air";
                    const pic = isAir ? null : frame.querySelector(".tps-pic") || frame;
                    const base = tray.getBoundingClientRect();
                    const from = isAir ? middle(list || tray) : pic.getBoundingClientRect();
                    const end = front.getBoundingClientRect();
                    const piece = document.createElement("span");
                    piece.className = "tps-fly";
                    piece.style.cssText = `left:${from.left - base.left}px;top:${from.top - base.top}px;width:${from.width}px;height:${from.height}px;--round:${pic ? getComputedStyle(pic).borderRadius : "8px"}`;
                    const cover = coverOf?.(key);
                    const copy = cover || !pic ? document.createElement("img") : pic.cloneNode(true);
                    if (cover || !pic) {
                        copy.className = "tps-pic";
                        if (cover) copy.src = cover;
                    }
                    piece.append(copy);
                    layer.append(piece);
                    if (!out) onPiece(key, true);

                    const dx = end.left + end.width / 2 - (from.left + from.width / 2);
                    const dy = base.bottom - 26 - (from.top + from.height / 2);
                    const top = Math.min(-10, dy - 62);
                    const small = `scale(${24 / from.width}) rotate(${turn}deg)`;
                    const options = { direction: out ? "reverse" : "normal", easing: "linear" };
                    await Promise.all([
                        play(
                            piece,
                            [
                                { transform: "none", easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
                                { transform: `translateX(${dx}px)`, offset: 0.72 },
                                { transform: `translateX(${dx}px)` },
                            ],
                            flight,
                            options
                        ),
                        // In the open it has to appear, and to go again.
                        isAir
                            ? play(piece, [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, {}], flight, {
                                  ...options,
                                  composite: "add",
                              })
                            : null,
                        play(
                            copy,
                            [
                                { transform: "none", easing: "cubic-bezier(0.2, 0.6, 0.5, 1)" },
                                {
                                    transform: `translateY(${top}px) scale(0.95)`,
                                    offset: 0.38,
                                    easing: "cubic-bezier(0.5, 0, 0.9, 0.6)",
                                },
                                { transform: `translateY(${dy}px) ${small}` },
                            ],
                            flight,
                            options
                        ),
                    ]);
                    piece.remove();
                    if (!alive) return;
                    if (out) onPiece(key, false);
                    else {
                        play(
                            front,
                            [{}, { transform: "scale(1.08, 0.92)" }, { transform: "none" }],
                            140
                        );
                    }
                }

                (async () => {
                    await both(
                        [
                            { transform: "translateY(16px) scale(0.7)", opacity: 0 },
                            { transform: "none", opacity: 1 },
                        ],
                        150
                    );
                    await flap(true, 150);
                    const flights = [];
                    for (const [i, key] of keys.entries()) {
                        let ready = isReady(key);
                        while (alive && ready === null) {
                            await wait(40);
                            ready = isReady(key);
                        }
                        if (!alive) return;
                        const frame = ready && findFrame(key);
                        if (!frame) continue;
                        // Landing spots must not move under pieces on their way back.
                        if (out && Math.abs(distance(frame)) >= 2) await Promise.all(flights);
                        await scrollTo(frame);
                        if (!alive) return;
                        flights.push(fly(key, frame, i % 2 ? -20 : 20));
                        if (i % atOnce === atOnce - 1) await wait(gap);
                    }
                    await Promise.all(flights);
                    if (!alive) return;
                    await flap(false, 130, { easing: "ease-in" });
                    await both(
                        [
                            { transform: "none" },
                            { transform: "scale(1.1, 0.88)" },
                            { transform: "none" },
                        ],
                        170
                    );
                    await both(
                        [
                            { transform: "none", opacity: 1 },
                            { transform: "translateY(12px) scale(0.8)", opacity: 0 },
                        ],
                        140
                    );
                    if (alive) onEnd();
                })();

                return () => {
                    alive = false;
                    if (list) list.style.clipPath = "";
                };
            }, []);

            return h(
                "div",
                { ref: trayRef, className: `tps-toss tps-toss-${kind}`, "aria-hidden": true },
                h("span", { className: "tps-goals" }, goals.map(goalBack)),
                h("span", null),
                h("span", { className: "tps-goals" }, goals.map(goalFront))
            );
        }

        // The bin for a view. land(key, ok) lets a piece fly, settle() waits for the end.
        function useToss() {
            const [now, setNow] = useState(null);
            const [gone, setGone] = useState(() => new Set()); // pieces that are inside
            const ref = useRef(null);
            useEffect(
                () => () => {
                    ref.current?.finish();
                    ref.current = null;
                },
                []
            );

            function start(kind, keys, more) {
                if (keys.length === 0 || isStill()) return;
                const next = { ...more, id: Date.now(), kind, keys, landed: new Map() };
                next.end = new Promise((resolve) => (next.finish = resolve));
                ref.current = next;
                setGone(new Set(kind === "out" ? keys : []));
                setNow(next);
            }
            function onPiece(key, isGone) {
                ref.current?.onPiece?.(key, isGone);
                setGone((prev) => {
                    const next = new Set(prev);
                    if (isGone) next.add(key);
                    else next.delete(key);
                    return next;
                });
            }
            return {
                now,
                gone,
                start,
                land: (key, ok = true) => ref.current?.landed.set(key, ok),
                async settle() {
                    if (!ref.current) return;
                    ref.current.over = true;
                    await ref.current.end;
                },
                clear() {
                    ref.current = null;
                    setNow(null);
                    setGone(new Set());
                },
                tray: now
                    ? h(Toss, {
                          key: now.id,
                          kind: now.kind,
                          keys: now.keys,
                          goals: now.goals,
                          goalOf: now.goalOf,
                          findFrame: now.findFrame,
                          coverOf: now.coverOf,
                          // true: go, false: skip, null: not known yet
                          isReady: (key) => now.landed.get(key) ?? (now.over ? false : null),
                          onPiece,
                          onEnd: now.finish,
                      })
                    : null,
            };
        }

        // The page of a track: its cover flies first, then every playlist it leaves. On a
        // move the song flies out of each of them into the new one.
        function usePurgeToss(purge, places, track, findFrame) {
            const { phase, steps, outcome, removeLiked, selectedMap, target } = purge;
            const [toss, setToss] = useState(null);
            // What is in the bin on screen. The animation runs behind the real steps.
            const [away, setAway] = useState(() => new Set());
            const latest = useRef(null);
            latest.current = { steps, phase, outcome };

            const view = toss ? (toss.kind === "in" ? "removing" : "restoring") : phase;
            const undoing = view === "restoring";
            const isChecked = (key) =>
                key === LIKED_KEY ? removeLiked : Boolean(selectedMap[key]);
            const isAway = (key) =>
                toss || undoing ? away.has(key) : phase !== "restored" && steps[key] === "done";

            function start(kind, keys) {
                if (isStill()) return;
                setToss({
                    id: Date.now(),
                    kind,
                    keys,
                    goals: target ? [goalOf(target.uri, target)] : BIN,
                });
            }

            function remove() {
                setAway(new Set());
                start("in", [COVER_KEY, ...places.map((p) => p.key).filter(isChecked)]);
                purge.remove();
            }

            function undo() {
                const keys = [COVER_KEY, ...places.map((p) => p.key).filter(isAway)];
                setAway(new Set(isStill() ? [] : keys));
                start("out", keys.reverse());
                purge.undo();
            }

            // true: go, false: skip, null: not known yet
            function isReady(key) {
                const { steps: now, phase: at, outcome: end } = latest.current;
                if (toss.kind === "out" || now[key] === "done") return true;
                if (key === COVER_KEY) {
                    // A song only goes into the new playlist once it is there.
                    if (!target || Object.keys(now).length > 0) return true;
                    return at === "removing" ? null : !end?.moveFailed;
                }
                return now[key] === "failed" || at !== "removing" ? false : null;
            }

            return {
                toss,
                view,
                away,
                undoing,
                isChecked,
                isAway,
                remove,
                undo,
                tray: toss
                    ? h(Toss, {
                          key: toss.id,
                          kind: toss.kind,
                          keys: toss.keys,
                          goals: toss.goals,
                          findFrame,
                          isReady,
                          coverOf: target ? () => track.imageUrl : undefined,
                          onPiece: (key, isGone) =>
                              setAway((prev) => {
                                  const next = new Set(prev);
                                  if (isGone) next.add(key);
                                  else next.delete(key);
                                  return next;
                              }),
                          onEnd: () => setToss(null),
                      })
                    : null,
            };
        }

        function SliceView({ purgeData, onDragStart }) {
            const { track, scanResult } = purgeData;
            const purge = usePurge(purgeData);
            const { phase, steps, outcome, totalFound, totalSelected } = purge;
            const listRef = useRef(null);
            const mainRef = useRef(null);
            const [picking, setPicking] = useState(false);
            const names = usePeople(addersOf(scanResult.playlists));

            const places = React.useMemo(() => {
                const list = scanResult.playlists.map((pl) => {
                    const indexes = pl.occurrences.map((occ) => occ.index).filter(Number.isInteger);
                    const known = indexes.length > 0;
                    return {
                        key: pl.uri,
                        name: pl.name,
                        imageUrl: pl.imageUrl,
                        total: pl.totalLength || 1,
                        indexes: known ? indexes : [0],
                        spot: known ? `${formatSpots(indexes)} / ${pl.totalLength}` : null,
                        adder: pl.occurrences.find(isByOther),
                        shared: isShared(pl.uri),
                    };
                });
                return scanResult.liked
                    ? [{ key: LIKED_KEY, name: t("likedSongs"), liked: true }, ...list]
                    : list;
            }, [scanResult, names]);

            const toggleRef = useRef(null);
            toggleRef.current = purge.toggle;
            const onToggle = React.useCallback((key) => toggleRef.current(key), []);
            const protectRef = useRef(null);
            protectRef.current = purge.toggleProtected;
            const onProtect = React.useCallback((key) => protectRef.current(key), []);
            const answerRef = useRef(null);
            answerRef.current = purge.answer;
            const onAnswer = React.useCallback((yes) => answerRef.current(yes), []);

            const findFrame = (key) =>
                key === COVER_KEY
                    ? mainRef.current.querySelector(".tps-cover")
                    : findByKey(listRef.current, "strip", key)?.querySelector(".tps-art");
            const { toss, view, away, undoing, isChecked, isAway, remove, undo, tray } =
                usePurgeToss(purge, places, track, findFrame);
            const removed = view === "removed" || undoing;
            const coverAway =
                toss || undoing
                    ? away.has(COVER_KEY)
                    : phase === "removing" || Boolean(removed && outcome?.entry);

            // The fade follows the handle and flows back when it is let go early.
            // Undo runs it backwards.
            function onMove(value, settle) {
                const list = listRef.current;
                if (!list || (view !== "select" && view !== "removed")) return;
                const width = list.firstElementChild.clientWidth;
                const share = view === "removed" ? 1 - value : value;
                list.classList.toggle("tps-settle", Boolean(settle));
                list.style.setProperty("--tps-cut", `${share * (width + 120) - 60}px`);
            }

            function stripState(key) {
                if (isAway(key)) return "gone";
                if (view !== "removing" || !isChecked(key) || steps[key] === "failed") return "";
                return steps[key] === "working" ? "working" : "faded";
            }

            const listMode = {
                select: " tps-wipe",
                removed: " tps-unwipe",
                restoring: " tps-returning",
            };
            if (picking) {
                return h(
                    PlaylistPicker,
                    pickerFor(purge, scanResult, onDragStart, () => setPicking(false))
                );
            }

            const left = totalFound - places.filter((p) => isAway(p.key)).length;
            const message = purge.message();

            return h(
                "div",
                {
                    className: "tp-main",
                    ref: mainRef,
                },
                h(
                    "div",
                    { className: "tps-head", onMouseDown: onDragStart },
                    h(
                        Artwork,
                        {
                            className: "tps-cover",
                            imageUrl: track.imageUrl,
                            icon: ICONS.track,
                            away: coverAway,
                            open: openProps(track.uri),
                        },
                        coverAway && !undoing
                            ? h("span", { className: "tps-cover-icon" }, svgNode(purge.target ? ICONS.move : ICONS.trash))
                            : null
                    ),
                    h(
                        "div",
                        { className: "tps-names" },
                        h(
                            "div",
                            {
                                className: `tps-title${track.name.length > 24 ? " tps-title-long" : ""}`,
                            },
                            h(
                                "span",
                                { className: "tp-link", ...openProps(track.uri) },
                                track.first || track.name
                            ),
                            songsOf(track)
                        ),
                        h("div", { className: "tps-artist", title: track.artists }, track.artists)
                    ),
                    h("div", { className: "tps-count" }, h("span", { key: left }, String(left)))
                ),
                h(
                    "div",
                    { className: "tps-body" },
                    scanResult.unreadable > 0 && !outcome
                        ? h(
                              Note,
                              { icon: ICONS.warning },
                              t("unreadable", { count: scanResult.unreadable })
                          )
                        : null,
                    totalFound === 0
                        ? h(EmptyTrack, { track })
                        : h(
                              "div",
                              {
                                  className: `tps-list${listMode[view] || ""}`,
                                  ref: listRef,
                              },
                              places.map((place, i) =>
                                  h(Strip, {
                                      key: place.key,
                                      id: place.key,
                                      place,
                                      order: i,
                                      checked: isChecked(place.key),
                                      state: stripState(place.key),
                                      locked: view !== "select",
                                      guarded: isProtected(place.key),
                                      asking: purge.asking === place.key,
                                      onAnswer,
                                      trackUri: track.uri,
                                      onToggle,
                                      onProtect,
                                  })
                              )
                          )
                ),
                purge.cue && !toss ? h(SupportCue) : null,
                message && !toss
                    ? h(
                          Note,
                          {
                              icon:
                                  phase === "restored"
                                      ? ICONS.back
                                      : outcome.failures.length > 0
                                        ? ICONS.warning
                                        : ICONS.done,
                          },
                          h("b", null, message),
                          outcome.failures.length > 0 && removed
                              ? h("div", null, outcome.failures.join(", "))
                              : null,
                          outcome.entry && removed ? h(Info, { text: t("restoreNote") }) : null
                      )
                    : null,
                tray,
                view === "select"
                    ? h(PurgeOptions, { purge, track, onMove: () => setPicking(true) })
                    : null,
                h(
                    "div",
                    { className: "tps-dock" },
                    totalFound === 0 || view === "restored" || (!toss && outcome && !outcome.entry)
                        ? h(
                              "div",
                              { className: "tps-slide" },
                              h(
                                  "button",
                                  {
                                      type: "button",
                                      className: `tp-btn tp-btn-primary tps-close${view === "restored" ? " tps-close-grow" : ""}${totalFound === 0 ? " tps-close-quiet" : ""}`,
                                      onClick: closeOverlay,
                                  },
                                  h("span", null, svgNode(ICONS.close), t("close"))
                              )
                          )
                        : h(SlideControl, {
                              key: removed ? "undo" : "remove",
                              label: removed
                                  ? t("undo")
                                  : view === "removing"
                                    ? t("removing")
                                    : purge.target
                                      ? t("slideMove")
                                      : t("slideRemove"),
                              count: view === "select" ? totalSelected : 0,
                              icon: removed ? ICONS.undoLarge : ICONS.slide,
                              armedIcon: removed
                                  ? ICONS.check
                                  : purge.target
                                    ? ICONS.move
                                    : ICONS.trash,
                              busy: view === "removing" || undoing,
                              disabled: !removed && totalSelected === 0,
                              reversed: removed,
                              clickRuns: removed,
                              onMove,
                              onDone: removed ? undo : remove,
                          })
                )
            );
        }

        // One track that is in a playlist more than once: which copy stays, which go.
        const CopyRow = React.memo(function CopyRow({
            track,
            checked,
            locked,
            readOnly,
            gone,
            onToggle,
        }) {
            const spots = (indexes) =>
                h("bdi", { dir: "ltr" }, indexes.map((index) => `#${index + 1}`).join(", "));
            return h(
                "div",
                {
                    "data-strip": track.key,
                    className: `tps-strip${checked ? "" : " tps-kept"}${gone ? " tp-copies-gone" : ""}`,
                    role: readOnly ? undefined : "checkbox",
                    tabIndex: locked ? -1 : 0,
                    "aria-checked": readOnly ? undefined : checked,
                    "aria-disabled": locked,
                    onMouseEnter: locked ? undefined : focusRow,
                    onClick: () => !locked && onToggle([track.key]),
                    onKeyDown: (e) => {
                        if (e.key !== " " && e.key !== "Enter") return;
                        e.preventDefault();
                        e.stopPropagation();
                        if (!locked) onToggle([track.key]);
                    },
                },
                h(Artwork, {
                    className: "tps-art",
                    imageUrl: track.imageUrl,
                    icon: ICONS.track,
                    open: openProps(track.playlist, track),
                }),
                h(
                    "span",
                    { className: "tps-line" },
                    h(
                        "span",
                        { title: `${track.name} • ${track.artists || ""}` },
                        track.name,
                        track.artists
                            ? h("span", { className: "tp-copy-artist" }, track.artists)
                            : null
                    ),
                    readOnly
                        ? null
                        : h(
                              "span",
                              { className: `tps-tick${checked ? " tps-tick-on" : ""}` },
                              checked ? svgNode(ICONS.check) : null
                          )
                ),
                h(
                    "span",
                    { className: "tp-fates" },
                    h(
                        "span",
                        { className: "tp-fate" },
                        svgNode(ICONS.check),
                        t("copyStays"),
                        spots([track.indexes[0]])
                    ),
                    h(
                        "span",
                        { className: `tp-fate${checked ? " tp-fate-goes" : ""}` },
                        svgNode(checked ? ICONS.trash : ICONS.check),
                        checked ? t("copyGoes") : t("copyStays"),
                        spots(track.indexes.slice(1))
                    )
                )
            );
        });

        // A playlist in the overview. Its tick covers everything in it.
        function CopiesPlaylist({ group, picked, total, away, locked, onOpen, onPick }) {
            const label = `${group.name}, ${t("copiesCount", { count: total })}`;
            return h(
                "div",
                {
                    "data-strip": group.uri,
                    className: `tps-strip${picked > 0 ? "" : " tps-kept"}${group.held ? " tp-held" : ""}${away > 0 && away >= picked ? " tp-copies-gone" : ""}`,
                    role: "button",
                    tabIndex: 0,
                    "aria-label": label,
                    onMouseEnter: locked ? undefined : focusRow,
                    onClick: onOpen,
                    onKeyDown: (e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key !== " " && e.key !== "Enter") return;
                        e.preventDefault();
                        e.stopPropagation();
                        if (e.key === "Enter") onOpen();
                        else if (!locked && !group.locked && !group.held) onPick();
                    },
                },
                h(Artwork, {
                    className: "tps-art",
                    imageUrl: group.imageUrl,
                    icon: ICONS.playlist,
                    open: openProps(group.uri),
                }),
                h(
                    "span",
                    { className: "tps-line" },
                    h("span", { title: group.name }, group.name),
                    h(
                        "span",
                        { className: "tps-spot", dir: "ltr" },
                        away > 0
                            ? String(picked - away)
                            : picked === total || group.locked || group.held
                              ? String(total)
                              : `${picked} / ${total}`
                    ),
                    group.locked
                        ? h(
                              "span",
                              { className: "tp-copies-locked", title: t("copiesLockedHint") },
                              svgNode(ICONS.lockClosed)
                          )
                        : group.held
                          ? h(
                                "span",
                                { className: "tp-copies-locked", title: t("cleanGone") },
                                svgNode(ICONS.people)
                            )
                          : h(
                                "button",
                                {
                                    type: "button",
                                    className: "tp-copies-tick",
                                    role: "checkbox",
                                    "aria-checked":
                                        picked === total ? true : picked > 0 ? "mixed" : false,
                                    "aria-label": label,
                                    disabled: locked,
                                    onClick: (e) => {
                                        e.stopPropagation();
                                        onPick();
                                    },
                                },
                                h(
                                    "span",
                                    { className: `tps-tick${picked > 0 ? " tps-tick-on" : ""}` },
                                    picked > 0
                                        ? svgNode(picked === total ? ICONS.check : ICONS.minus)
                                        : null
                                )
                            )
                ),
                h(
                    "span",
                    { className: "tp-copies-more" },
                    h(
                        "span",
                        null,
                        group.tracks
                            .slice(0, 6)
                            .map((tr) => tr.name)
                            .join(", ")
                    ),
                    svgNode(ICONS.chevron)
                )
            );
        }

        // A tick draws itself while the blocks it cleared scatter.
        function CopiesCleared({ outcome, rest, onUndo, onRest }) {
            const { removed, failures, entry } = outcome;
            const lists = entry?.removedFromPlaylists.length || 0;
            return h(
                "div",
                { className: "tp-cleared", role: "status" },
                h(
                    "div",
                    { className: "tp-cleared-mark", "aria-hidden": true },
                    ...Array.from({ length: 12 }, (_, i) =>
                        h("i", { key: i, style: { "--turn": `${i * 30}deg`, "--far": i % 2 } })
                    ),
                    h(
                        "span",
                        null,
                        h(
                            "svg",
                            { viewBox: "0 0 16 16", fill: "none" },
                            h("path", { d: "M3 8.5l3.4 3.4L13 4.8", pathLength: 1 })
                        )
                    )
                ),
                h(
                    "b",
                    { className: "tp-cleared-count" },
                    h(CountUp, { value: removed, delay: 250 })
                ),
                h("div", { className: "tp-cleared-text" }, t("clearedText")),
                h("div", { className: "tp-cleared-note" }, t("clearedFrom", { count: lists })),
                failures.length > 0
                    ? h(
                          "div",
                          { className: "tp-cleared-note" },
                          t("copiesFailed", { list: failures.join(", ") })
                      )
                    : null,
                h(
                    "div",
                    { className: "tp-cleared-end" },
                    rest > 0
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-btn tp-btn-ghost tp-cleared-rest",
                                  onClick: onRest,
                              },
                              t("clearedRest", { count: rest })
                          )
                        : null,
                    entry
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-btn tp-btn-primary",
                                  onClick: onUndo,
                              },
                              svgNode(ICONS.undo),
                              t("undo")
                          )
                        : null
                )
            );
        }

        const formatLength = (ms) => {
            const seconds = Math.round(ms / 1000);
            return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        };

        const formatYears = (count) =>
            new Intl.NumberFormat(activeLocaleTag || "en", {
                style: "unit",
                unit: "year",
                unitDisplay: "long",
            }).format(count);

        // One entry of a playlist. facts: what tells it apart, shown under the name.
        // action: a button of its own. Without onToggle there is nothing to tick.
        function TidyRow({ track, facts, checked, locked, held, gone, action, onToggle }) {
            return h(
                "div",
                {
                    className: `tps-strip${checked || !onToggle ? "" : " tps-kept"}${held ? " tp-held" : ""}${gone ? " tp-copies-gone" : ""}`,
                    "data-strip": track.key,
                    ...(onToggle
                        ? {
                              role: "checkbox",
                              tabIndex: locked ? -1 : 0,
                              "aria-checked": checked,
                              "aria-disabled": locked,
                              onMouseEnter: locked ? undefined : focusRow,
                              onClick: () => !locked && onToggle(track),
                              onKeyDown: (e) => {
                                  if (e.target !== e.currentTarget) return;
                                  if (e.key !== " " && e.key !== "Enter") return;
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (!locked) onToggle(track);
                              },
                          }
                        : null),
                },
                h(Artwork, {
                    className: "tps-art",
                    imageUrl: track.imageUrl,
                    icon: ICONS.track,
                    away: gone,
                    open: openProps(track.playlist, track),
                }),
                h(
                    "span",
                    { className: "tp-item" },
                    h(
                        "span",
                        { className: "tp-item-name", title: `${track.name} • ${track.artists}` },
                        track.name,
                        track.artists
                            ? h("span", { className: "tp-copy-artist" }, track.artists)
                            : null
                    ),
                    facts ? h("span", { className: "tp-item-fact", title: facts }, facts) : null,
                    isByOther(track) ? h(Adder, { entry: track }) : null
                ),
                action
                    ? h(
                          "button",
                          {
                              type: "button",
                              className: "tp-option tp-item-action",
                              title: action.label,
                              "aria-label": action.label,
                              disabled: locked,
                              onClick: (e) => {
                                  e.stopPropagation();
                                  action.run(track);
                              },
                          },
                          svgNode(action.icon),
                          h("b", null, action.label)
                      )
                    : null,
                onToggle
                    ? h(
                          "span",
                          { className: `tps-tick${checked ? " tps-tick-on" : ""}` },
                          checked ? svgNode(ICONS.check) : null
                      )
                    : null
            );
        }

        function KeptRow({ track, onBack }) {
            return h(TidyRow, {
                track,
                facts: playlistIndex.playlists.get(track.playlist)?.name,
                action: { icon: ICONS.undo, label: t("keptBack"), run: onBack },
            });
        }

        const PAGE_ROWS = 100;
        // The two playlists stay chosen while Spotify is open.
        const compared = { first: null, second: null };

        // Every kind of cleanup but the duplicates, and the page of one playlist (kind
        // "playlist", only: its address). Nothing is ticked at first.
        function TidyView({ kind, only, slice, prefs, guards, refreshing, onDragStart }) {
            const isList = kind === "playlist";
            // Shown right away from the index. null while there is none yet.
            const [loaded, setLoaded] = useState(() => (playlistIndex.initialized ? {} : null));
            const [on, setOn] = useState(() => new Set()); // ticked entries
            const [busy, setBusy] = useState(null); // "removing" | "restoring"
            const [outcome, setOutcome] = useState(null);
            const [limit, setLimit] = useState(PAGE_ROWS);
            const [pair, setPair] = useState(() => ({ ...compared }));
            const [picking, setPicking] = useState(null); // "first" | "second"
            const [by, setBy] = useState(kind === "others" ? "others" : "all");
            const [joined, setJoined] = useState(false); // showing playlists of others
            const [showKept, setShowKept] = useState(false);
            const [justKept, setJustKept] = useState(null);
            const [target, setTarget] = useState(null); // the playlist to move to
            const [filter, setFilter] = useState("all"); // of the one playlist
            const [sort, setSort] = useState("order");
            const [query, setQuery] = useState("");
            const mountedRef = useRef(true);
            const mainRef = useRef(null);
            const toss = useToss();
            useLastPlayed(isList);
            // An undo shows the list from before, as long as it is the same page.
            const page = [filter, pair.first, pair.second, joined].join();
            const before = toss.now?.kind === "out" && toss.now.page === page && toss.now.found;
            const bySong = kind === "versions" || (isList && filter === "versions");
            const byAge = kind === "forgotten" || (isList && filter === "forgotten");

            async function load() {
                try {
                    await playlistIndex.sync();
                } catch (err) {
                    console.warn("[WhoAddedThis] Using the saved index:", err);
                }
                if (mountedRef.current) setLoaded({}); // a new object, so it reads again
            }

            useEffect(() => {
                mountedRef.current = true;
                return () => {
                    mountedRef.current = false;
                };
            }, []);
            useEffect(() => {
                if (!refreshing) load();
            }, [refreshing]);

            useEffect(() => {
                const uri = isList ? only : kind === "compare" ? pair.second : null;
                if (!uri) return;
                learnShared([{ uri }]).then(() => {
                    if (mountedRef.current) setLoaded((prev) => prev && {});
                });
            }, [pair.second]);

            const found = React.useMemo(() => {
                if (!loaded) return [];
                if (before) return before;
                if (isList) return findIn(only, filter);
                if (kind === "versions") return prefs.findVersions ? findVersions(joined) : [];
                if (kind === "unplayable") return findUnplayable(joined);
                if (kind === "forgotten") return findForgotten(joined);
                if (kind === "others") return by === "me" ? findMine(joined) : findOthers(joined);
                return findCommon(pair.first, pair.second);
            }, [
                loaded,
                before,
                kind,
                filter,
                pair,
                guards,
                joined,
                kind === "others" && by === "me",
                prefs.forgottenYears,
                prefs.forgottenIn,
                prefs.findVersions,
            ]);
            const keptList = React.useMemo(
                () => (loaded && kind === "forgotten" ? findKept() : []),
                [loaded, kind]
            );

            const adders = React.useMemo(() => {
                const from = kind === "others" ? (loaded ? findOthers(joined) : []) : found;
                const all = from.flatMap((group) => group.tracks).filter(isByOther);
                return [...new Set(all.map((track) => track.addedBy))];
            }, [found]);
            usePeople(adders);
            // The person can be gone after a removal.
            const who = by.includes(":") && !adders.includes(by) ? "others" : by;
            const matches = (track) =>
                who === "all" ||
                (who === "others" && isByOther(track)) ||
                (who === "me" && isByMe(track)) ||
                track.addedBy === who;

            function arrange(tracks) {
                const locale = activeLocaleTag || "en";
                const needle = query.trim().toLocaleLowerCase(locale);
                const list = tracks.filter((track) =>
                    [track.name, track.artists, track.album].some((text) =>
                        text?.toLocaleLowerCase(locale).includes(needle)
                    )
                );
                const { compare } = new Intl.Collator(locale, { numeric: true });
                const text = {
                    title: (track) => track.name,
                    artist: (track) => track.artists,
                    person: (track) => (track.addedBy ? people.get(track.addedBy).name : ""),
                }[sort];
                // Versions of a song stay together.
                if (bySong || sort === "order") return list;
                if (text) return list.sort((a, b) => compare(text(a), text(b)));
                const turn = sort === "newest" ? -1 : 1;
                return list.sort((a, b) => turn * ((a.addedAt || 0) - (b.addedAt || 0)));
            }

            const { groups, rows } = React.useMemo(() => {
                // A version that matches brings the others of its song along.
                const songs = new Set(
                    found.flatMap((group) => group.tracks.filter(matches).map((tr) => tr.song))
                );
                const list = found
                    .map((group) => ({
                        ...group,
                        tracks: group.tracks.filter((track) =>
                            track.song ? songs.has(track.song) : matches(track)
                        ),
                    }))
                    .filter((group) => group.tracks.length > 0);
                const all = list.flatMap((group) => group.tracks);
                if (kind === "forgotten") all.sort((a, b) => a.addedAt - b.addedAt);
                return { groups: list, rows: isList ? arrange(all) : all };
            }, [found, who, sort, query]);

            // What the tick for all of them covers. One version of each song stays.
            const pickable = React.useMemo(() => {
                const fitting = rows.filter(matches);
                if (!bySong) return fitting;
                const left = new Map();
                for (const { song } of rows) left.set(song, (left.get(song) || 0) + 1);
                return [...fitting].reverse().filter(({ song }) => {
                    if (left.get(song) < 2) return false;
                    left.set(song, left.get(song) - 1);
                    return true;
                });
            }, [rows, who]);

            // A song is never cut in half by the end of the page.
            let end = Math.min(limit, rows.length);
            while (rows[end]?.song && rows[end].song === rows[end - 1].song) end++;
            const shown = rows.slice(0, end);

            // Compare shows the tracks, but only removes them where it is allowed.
            const affected = isList ? only : kind === "compare" ? pair.second : null;
            const locked = isList && isProtected(only);
            // In your own playlist a note says that it is shared. The playlist of someone
            // else has to be allowed first, and Compare asks for both.
            const others = affected && !locked ? crowdOf(affected) : null;
            const crowd = isList && others === "shared" ? null : others;
            const held = locked || Boolean(crowd && isHeld(affected));
            const chosen = (held ? [] : groups)
                .map((group) => ({ ...group, tracks: group.tracks.filter((tr) => on.has(tr.key)) }))
                .filter((group) => group.tracks.length > 0);
            const selected = countTracks(chosen);

            function toggle(track) {
                setOn((prev) => {
                    const next = new Set(prev);
                    if (!next.delete(track.key)) next.add(track.key);
                    return next;
                });
            }

            function keep(track, yes = true) {
                kept.set(track, yes);
                setJustKept(yes ? track : null);
                setOn((prev) => new Set([...prev].filter((key) => key !== track.key)));
                setLoaded({});
            }

            function choose(next) {
                Object.assign(compared, next);
                setPair({ ...compared });
                setOn(new Set());
                setPicking(null);
            }

            function describe(result) {
                const { name } = result.target || {};
                if (result.moveFailed) return t("moveFailed", { name });
                if (result.failures.length > 0) {
                    return t("copiesFailed", { list: result.failures.join(", ") });
                }
                return name
                    ? t("tracksMoved", { name, count: result.removed })
                    : t("tracksRemoved", { count: result.removed });
            }

            async function remove() {
                if (busy || selected === 0) return;
                setBusy("removing");
                setOutcome(null);
                setJustKept(null);
                const cleanup = {
                    kind: isList ? filter : kind,
                    ...(byAge ? { years: prefs.forgottenYears, year: prefs.forgottenIn } : null),
                    by: who === "all" || who === kind ? undefined : who,
                    // The playlist that kept its tracks
                    kept: kind === "compare" ? nameOf(pair.first) : undefined,
                };
                const thrown = shown.filter((track) => on.has(track.key));
                const flight = {
                    page,
                    found,
                    goals: target ? [goalOf(target.uri, target)] : undefined,
                    coverOf: (key) => thrown.find((track) => track.key === key).imageUrl,
                    findFrame: (key) =>
                        findByKey(mainRef.current, "strip", key)?.querySelector(".tps-art") || "air",
                };
                toss.start("in", thrown.map(({ key }) => key), flight);
                const result = await purgePicked(
                    chosen,
                    // All tracks of a playlist: no kind of cleanup
                    cleanup.kind === "all" ? undefined : cleanup,
                    target,
                    (uri, ok) => {
                        for (const { key, playlist } of thrown) {
                            if (playlist === uri) toss.land(key, ok);
                        }
                    }
                );
                await toss.settle();
                if (!mountedRef.current) {
                    Spicetify.showNotification(describe(result), result.failures.length > 0);
                    return;
                }
                toss.clear();
                setOutcome({ ...result, thrown, flight });
                if (!result.moveFailed) {
                    setOn(new Set());
                    setTarget(null);
                }
                setLoaded({});
                setBusy(null);
            }

            async function undo() {
                if (busy) return;
                setBusy("restoring");
                const { thrown, flight } = outcome;
                const land = (uri) => {
                    for (const { key, playlist } of thrown) if (playlist === uri) toss.land(key);
                };
                toss.start("out", thrown.map(({ key }) => key).reverse(), flight);
                const failures = await restoreEntry(outcome.entry, ({ playlists }) => {
                    for (const { uri, restored } of playlists) if (restored) land(uri);
                });
                await toss.settle();
                if (failures) notifyRestored(outcome.entry, failures);
                if (!mountedRef.current) return;
                if (failures?.length === 0) setOutcome(null);
                await load();
                if (!mountedRef.current) return;
                toss.clear();
                setBusy(null);
            }

            if (picking === "move") {
                return h(PlaylistPicker, {
                    title: t("moveTitle"),
                    fresh: true,
                    without: affected,
                    onPick: ({ uri, id, name, isNew }) => {
                        setTarget({ uri, id, name, isNew });
                        setPicking(null);
                    },
                    onBack: () => setPicking(null),
                    onDragStart,
                });
            }
            if (picking) {
                return h(PlaylistPicker, {
                    title: t("comparePick"),
                    without: picking === "first" ? pair.second : pair.first,
                    onPick: (pl) => choose({ [picking]: pl.uri }),
                    onBack: () => setPicking(null),
                    onDragStart,
                });
            }

            const nameOf = (uri) => playlistIndex.playlists.get(uri)?.name;
            const ready = kind !== "compare" || (nameOf(pair.first) && nameOf(pair.second));
            const action = { icon: ICONS.shield, label: t("forgottenKeep"), run: keep };

            function factsOf(track) {
                if (bySong) {
                    return [track.album, formatLength(track.duration), `#${track.index + 1}`]
                        .filter(Boolean)
                        .join(" • ");
                }
                if (isList) {
                    // Of someone else's track the date is in the line below.
                    const date = track.addedAt && !isByOther(track) && formatDay(track.addedAt);
                    return [`#${track.index + 1}`, date, track.album].filter(Boolean).join(" • ");
                }
                if (kind !== "forgotten") return track.album;
                // Of someone else's track the date is in the line below.
                return isByOther(track)
                    ? nameOf(track.playlist)
                    : `${nameOf(track.playlist)} • ${formatDay(track.addedAt)}`;
            }

            const row = (track) =>
                h(TidyRow, {
                    key: track.key,
                    track,
                    facts: factsOf(track),
                    checked: !held && on.has(track.key),
                    locked: Boolean(busy) || held,
                    held: held && !locked,
                    gone: toss.gone.has(track.key),
                    action: kind === "forgotten" ? action : null,
                    onToggle: locked ? null : toggle, // only to look at
                });

            function list() {
                if (kind === "forgotten" || kind === "compare" || (isList && !bySong)) {
                    return shown.map(row);
                }
                const out = [];
                for (const group of groups) {
                    const tracks = shown.filter((track) => track.playlist === group.uri);
                    if (tracks.length === 0) continue;
                    if (!isList) out.push(
                        h(
                            "div",
                            { key: group.uri, className: "tp-tidy-list" },
                            h("span", { title: group.name }, group.name),
                            isShared(group.uri) ? h(SharedMark) : null,
                            kind === "versions" ? null : h("small", null, group.tracks.length)
                        )
                    );
                    if (!bySong) {
                        out.push(...tracks.map(row));
                        continue;
                    }
                    for (const song of new Set(tracks.map((track) => track.song))) {
                        const versions = tracks.filter((track) => track.song === song);
                        out.push(
                            h(
                                "div",
                                { key: song, className: "tp-song", role: "group" },
                                h(
                                    "div",
                                    { className: "tp-song-mark" },
                                    svgNode(ICONS.versions),
                                    t("versionsBadge", { count: versions.length })
                                ),
                                ...versions.map(row)
                            )
                        );
                    }
                }
                return out;
            }

            // The shield keeps its tracks, the bin loses them.
            const side = (which) => {
                const pl = playlistIndex.playlists.get(pair[which]);
                const goes = which === "second";
                const fate = goes ? t("copyGoes") : t("copyStays");
                return h(
                    "button",
                    {
                        type: "button",
                        className: `tp-side${goes ? " tp-side-goes" : ""}`,
                        disabled: Boolean(busy),
                        title: pl?.name,
                        "aria-label": `${fate}: ${pl?.name || t("comparePick")}`,
                        onClick: () => setPicking(which),
                    },
                    pl?.imageUrl
                        ? h("img", { src: pl.imageUrl, alt: "", draggable: false })
                        : pl
                          ? h("span", { className: "tp-side-art" }, svgNode(ICONS.playlist))
                          : null,
                    h(
                        "span",
                        { className: `tp-side-text${pl ? "" : " tp-side-none"}` },
                        h("b", null, pl?.name || t("comparePick")),
                        h("small", null, fate)
                    ),
                    h(
                        "span",
                        { className: "tp-side-mark" },
                        svgNode(goes ? ICONS.trash : ICONS.shield)
                    )
                );
            };

            const hint = {
                versions: t("versionsHint"),
                unplayable: t("unplayableHint"),
                forgotten: t("forgottenHint"),
                others: t("othersHint"),
                compare: t("compareHint"),
                playlist: t("playlistHint"),
            }[kind];
            const nothing = {
                versions: t("versionsEmpty"),
                unplayable: t("unplayableEmpty"),
                forgotten: t("forgottenEmpty"),
                others: who === "others" ? t("othersEmpty") : t("historyNoMatch"),
                compare: isProtected(pair.second) ? t("copiesLockedHint") : t("compareEmpty"),
                playlist: t("historyNoMatch"),
            }[kind];
            const [, icon] = CLEANUP_KINDS.find(([id]) => id === kind) || [, ICONS.emptySearch];
            // Without a name one could not tell them apart.
            const named = adders.filter((uri) => people.load().has(uri));
            const choices = [kind === "others" ? "others" : "all", "others", "me", ...named];
            const hasJoined = !isList && playlistsOf(true).length > 0;
            const hasMenu = kind === "others" || adders.length > 0 || hasJoined;
            const ticked = pickable.filter((track) => on.has(track.key)).length;

            // Another part of the list: the ticks start over.
            const anew = (set) => (value) => {
                setOn(new Set());
                setLimit(PAGE_ROWS);
                set(value);
            };

            function listMenus() {
                const digest = digestOf(playlistIndex.playlists.get(only));
                const count = (name) => findIn(only, name)[0]?.tracks.length || 0;
                const filters = [
                    ["all", t("filterAll"), ICONS.track, count("all")],
                    ...CLEANUP_KINDS.filter(
                        ([id]) =>
                            ["copies", "unplayable", "forgotten"].includes(id) ||
                            (id === "versions" && prefs.findVersions)
                    ).map(([id, mark, label]) => [
                        id,
                        t(label),
                        mark,
                        // Any period can be chosen there.
                        id === "forgotten" ? (digest.dated.length ? undefined : 0) : count(id),
                    ]),
                ];
                const sorts = [
                    ["order", t("sortOrder"), ICONS.list],
                    ["newest", t("sortNewest"), ICONS.clock],
                    ["oldest", t("sortOldest"), ICONS.history],
                    ["title", t("sortTitle"), ICONS.track],
                    ["artist", t("sortArtist"), ICONS.library],
                    adders.length > 0 ? ["person", t("sortPerson"), ICONS.people] : null,
                ].filter(Boolean);
                return [
                    h(PickMenu, {
                        key: "filter",
                        className: "tp-filter",
                        icon: ICONS.filter,
                        title: t("filterLabel"),
                        choices: filters,
                        value: filter,
                        on: filter !== "all",
                        disabled: Boolean(busy),
                        onChange: anew(setFilter),
                    }),
                    bySong
                        ? null
                        : h(PickMenu, {
                              key: "sort",
                              className: "tp-sort",
                              icon: ICONS.sort,
                              title: t("sortLabel"),
                              choices: sorts,
                              value: sorts.some(([id]) => id === sort) ? sort : "order",
                              bare: true,
                              on: sort !== "order",
                              disabled: Boolean(busy),
                              onChange: setSort,
                          }),
                ];
            }

            function bar() {
                if (kind === "compare") {
                    return [
                        side("first"),
                        h(
                            "button",
                            {
                                key: "swap",
                                type: "button",
                                className: "tp-tool",
                                title: t("compareSwap"),
                                "aria-label": t("compareSwap"),
                                disabled: Boolean(busy),
                                onClick: () => choose({ first: pair.second, second: pair.first }),
                            },
                            svgNode(ICONS.swap)
                        ),
                        side("second"),
                    ];
                }
                return [
                    ...(isList ? listMenus() : []),
                    byAge && !showKept
                        ? h(PeriodMenu, {
                              key: "period",
                              prefs,
                              joined,
                              disabled: Boolean(busy),
                              onChange: (change) => {
                                  setOn(new Set());
                                  updatePrefs(change);
                              },
                          })
                        : null,
                    hasMenu && !showKept
                        ? h(AdderMenu, {
                              key: "by",
                              value: who,
                              choices: [...new Set(choices)],
                              disabled: Boolean(busy),
                              onChange: anew(setBy),
                              joined: hasJoined || joined ? joined : undefined,
                              onScope: anew(setJoined),
                          })
                        : null,
                    !hasMenu && kind !== "forgotten" && !isList
                        ? h("span", { key: "hint", className: "tp-bar-hint", title: hint }, hint)
                        : null,
                    kind === "forgotten"
                        ? h(
                              "button",
                              {
                                  key: "kept",
                                  type: "button",
                                  className: `tp-option tp-kept-toggle${showKept ? " tp-option-on" : ""}`,
                                  "aria-pressed": showKept,
                                  title: t("keptTracks"),
                                  "aria-label": `${t("keptTracks")}: ${keptList.length}`,
                                  disabled: Boolean(busy),
                                  onClick: () => {
                                      setOn(new Set());
                                      setShowKept(!showKept);
                                  },
                              },
                              svgNode(ICONS.shield),
                              showKept ? h("b", null, t("keptTracks")) : null,
                              String(keptList.length)
                          )
                        : null,
                ];
            }

            const master = (disabled) =>
                h(MasterTick, {
                    total: pickable.length,
                    // A search only hides rows, what is ticked behind it still counts.
                    picked: ticked || (selected > 0 ? 1 : 0),
                    disabled,
                    onPick: () => {
                        const keys = pickable.map((track) => track.key);
                        const all = ticked === keys.length;
                        if (isList && !bySong) {
                            setOn((prev) => {
                                const next = new Set(prev);
                                for (const key of keys) all ? next.delete(key) : next.add(key);
                                return next;
                            });
                        } else setOn(new Set(all ? [] : keys));
                    },
                });

            const note = (text, button) =>
                h(
                    "div",
                    { className: "tp-copies-done", role: "status" },
                    h("b", { title: text }, text),
                    button
                );
            const undoButton = (onClick) =>
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-primary tp-btn-xs",
                        "data-key": "undo",
                        disabled: Boolean(busy),
                        onClick,
                    },
                    svgNode(busy ? ICONS.spinner : ICONS.undo),
                    t("undo")
                );

            // What to do with the ticked tracks, other than removing them.
            function acts() {
                const none = selected === 0 || Boolean(busy);
                const crowded = chosen.filter((group) => isShared(group.uri));
                const label = target ? t("movingTo", { name: target.name }) : t("moveTo");
                const uris = chosen.flatMap(({ tracks }) => tracks.map(({ uri }) => uri));
                const add = () =>
                    openTicks(uris, {
                        back: isList
                            ? { tab: "playlists", playlist: only }
                            : { tab: "copies", kind, copiesOf: null },
                    });
                return h(
                    "div",
                    { className: `tp-acts${selected === 0 && !target ? " tp-acts-idle" : ""}` },
                    target
                        ? null
                        : h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-option tp-ticks-open",
                                  "data-key": "a",
                                  title: t("ticksMenu"),
                                  "aria-label": t("ticksMenu"),
                                  disabled: none,
                                  onClick: add,
                              },
                              svgNode(ICONS.plus),
                              h("b", null, t("ticksShort"))
                          ),
                    h(
                        "button",
                        {
                            type: "button",
                            className: `tp-option tp-move${target ? " tp-option-on" : ""}`,
                            "data-key": "m",
                            title: target ? t("moveStop") : label,
                            "aria-label": target ? `${label}. ${t("moveStop")}` : label,
                            disabled: target ? Boolean(busy) : none,
                            onClick: () => (target ? setTarget(null) : setPicking("move")),
                        },
                        svgNode(ICONS.move),
                        h("b", null, label),
                        target ? svgNode(ICONS.close) : null
                    ),
                    h(SharedNote, { playlists: crowded }),
                    outcome?.entry && crowded.length === 0
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-option tp-acts-undo",
                                  "data-key": "undo",
                                  title: t("undo"),
                                  "aria-label": t("undo"),
                                  disabled: Boolean(busy),
                                  onClick: undo,
                              },
                              svgNode(busy ? ICONS.spinner : ICONS.undo)
                          )
                        : null
                );
            }
            const opened = isList ? playlistIndex.playlists.get(only) : null;
            const count = showKept ? keptList.length : rows.length;
            const playedFact = opened && listFacts.played(only);

            // Always there, so a message never pushes the list.
            const options = () =>
                h(
                    "div",
                    { className: "tp-options" },
                    selected > 0 || target
                        ? acts()
                        : locked
                          ? note(t("copiesLockedHint"), null)
                          : justKept
                          ? note(
                                t("keptDone", { name: justKept.name }),
                                undoButton(() => keep(justKept, false))
                            )
                          : outcome
                            ? note(describe(outcome), outcome.entry ? undoButton(undo) : null)
                            : showKept || held
                              ? null
                              : acts()
                );

            return h(
                "div",
                { className: "tp-main tp-copies tp-tidy", ref: mainRef },
                opened
                    ? h(
                          "div",
                          { className: "tp-header", onMouseDown: onDragStart },
                          h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-back",
                                  title: t("back"),
                                  "aria-label": t("back"),
                                  onClick: () => updateOverlay({ playlist: null }),
                              },
                              svgNode(ICONS.chevron)
                          ),
                          opened.imageUrl
                              ? h("img", {
                                    className: "tp-cover tp-open",
                                    src: opened.imageUrl,
                                    alt: "",
                                    draggable: false,
                                    ...openProps(only),
                                })
                              : null,
                          h(
                              "div",
                              { className: "tp-title-wrap" },
                              h(
                                  "div",
                                  { className: "tp-title-line" },
                                  h("div", { className: "tp-title", title: opened.name }, opened.name),
                                  h(Info, { text: hint })
                              ),
                              h(
                                  "div",
                                  { className: "tp-subtitle", title: playedFact?.title },
                                  [
                                      t("tracksFound", { count }),
                                      playedFact && t("playedAgo", { when: playedFact.text }),
                                  ]
                                      .filter(Boolean)
                                      .join(" • ")
                              )
                          ),
                          h(LockButton, {
                              on: locked,
                              onToggle: () => {
                                  setOn(new Set());
                                  setTarget(null);
                                  setProtected(only, locked ? null : opened);
                              },
                          }),
                          h(CloseButton)
                      )
                    : h(Header, {
                          title: t("tabCleanup"),
                          subtitle: t("tracksFound", { count }),
                          info: `${hint} ${t("lockedLeftOut")}`,
                          onDragStart,
                      }),
                isList
                    ? h(
                          "div",
                          { className: "tp-search-wrap" },
                          h(
                              "div",
                              { className: "tp-search-box" },
                              svgNode(ICONS.search),
                              h("input", {
                                  className: "tp-search-input",
                                  type: "text",
                                  placeholder: t("searchTracks"),
                                  "aria-label": t("searchTracks"),
                                  value: query,
                                  onChange: (e) => {
                                      setQuery(e.target.value);
                                      setLimit(PAGE_ROWS);
                                  },
                              })
                          )
                      )
                    : h(CleanupPills, { active: kind, prefs }),
                h(
                    "div",
                    { className: `tp-tidy-bar${kind === "compare" ? " tp-pair" : ""}` },
                    ...bar(),
                    showKept || kind === "compare" || held ? null : master(Boolean(busy))
                ),
                h(
                    "div",
                    { className: "tp-scroll", key: showKept ? "kept" : "list" },
                    !loaded
                        ? h(EmptyState, { icon: ICONS.spinner, text: t("scanning") })
                        : count === 0
                          ? h(
                                EmptyState,
                                showKept
                                    ? { icon: ICONS.shield, text: t("keptEmpty") }
                                    : { icon, text: ready ? nothing : hint }
                            )
                          : showKept
                            ? keptList.map((track) =>
                                  h(KeptRow, {
                                      key: track.key,
                                      track,
                                      onBack: () => keep(track, false),
                                  })
                              )
                            : [
                                  crowd
                                      ? h(CrowdSwitch, {
                                            key: "crowd",
                                            crowd,
                                            disabled: Boolean(busy),
                                        })
                                      : null,
                                  kind === "compare"
                                      ? h(
                                            "div",
                                            { key: "all", className: "tp-tidy-list tp-tidy-all" },
                                            h("span", null, t("tracksFound", { count })),
                                            held ? null : master(Boolean(busy))
                                        )
                                      : null,
                                  ...list(),
                                  shown.length < rows.length
                                      ? h(
                                            "button",
                                            {
                                                key: "more",
                                                type: "button",
                                                className: "tp-btn tp-btn-ghost tp-btn-xs tp-more",
                                                onClick: () => setLimit(limit + PAGE_ROWS),
                                            },
                                            t("showMore")
                                        )
                                      : null,
                              ]
                ),
                toss.tray,
                slice ? options() : null,
                slice
                    ? h(
                          "div",
                          { className: "tps-dock" },
                          h(SlideControl, {
                              label:
                                  busy === "removing"
                                      ? t("removing")
                                      : target
                                        ? t("slideMove")
                                        : t("slideRemove"),
                              count: busy ? 0 : selected,
                              icon: ICONS.slide,
                              armedIcon: target ? ICONS.move : ICONS.trash,
                              busy: busy === "removing",
                              disabled: selected === 0 || busy === "restoring",
                              onDone: remove,
                          })
                      )
                    : h(
                          Footer,
                          null,
                          options(),
                          h(RemoveButton, {
                              label: t(target ? "moveCount" : "removeCount", { count: selected }),
                              question: target
                                  ? t("tracksMoveAsk", { count: selected, name: target.name })
                                  : t("tracksAsk", { count: selected }),
                              busy: busy === "removing",
                              disabled: selected === 0 || Boolean(busy),
                              onRemove: remove,
                          })
                      )
            );
        }

        // Stands over the playlists that others use too, and allows cleaning them up.
        function CrowdSwitch({ crowd, disabled }) {
            const pref = crowdPref(crowd);
            const on = userPrefs[pref];
            return h(
                "button",
                {
                    type: "button",
                    className: "tp-crowd",
                    role: "switch",
                    "aria-checked": on,
                    disabled,
                    onClick: () => updatePrefs({ [pref]: !on }),
                },
                h("span", null, h("b", null, t(pref)), h("small", null, t("cleanGone"))),
                h("span", { className: `tp-switch${on ? " tp-switch-on" : ""}` })
            );
        }

        function CopiesView({ prefs, slice, only, guards, refreshing, onDragStart }) {
            // Shown right away from the index. null while there is none yet.
            const [groups, setGroups] = useState(() =>
                playlistIndex.initialized ? findDuplicates() : null
            );
            const [off, setOff] = useState(() => new Set()); // unticked rows
            const [busy, setBusy] = useState(null); // "removing" | "restoring"
            const [outcome, setOutcome] = useState(null);
            const [progress, setProgress] = useState(null); // of an undo
            // The bin: { id, kind, pieces, groups, end, finish }. Every copy is one piece.
            const [toss, setToss] = useState(null);
            const [gone, setGone] = useState(() => new Set()); // pieces in the bin
            const tossRef = useRef(null);
            const landedRef = useRef(null); // what Spotify has confirmed, by playlist
            const mainRef = useRef(null);
            const mountedRef = useRef(true);

            function startToss(kind, list) {
                landedRef.current = new Map();
                if (isStill()) return;
                const pieces = new Map();
                for (const pl of list) {
                    pl.tracks
                        .flatMap((track) => track.indexes.slice(1).map((index) => [index, track]))
                        .sort((a, b) => a[0] - b[0])
                        .forEach(([index, track], nth) =>
                            pieces.set(`${track.key}|${index}`, { uri: pl.uri, track, nth })
                        );
                }
                const next = { id: Date.now(), kind, pieces, groups: list };
                next.end = new Promise((resolve) => (next.finish = resolve));
                tossRef.current = next;
                setGone(new Set(kind === "out" ? pieces.keys() : []));
                setToss(next);
            }

            function endToss() {
                tossRef.current = null;
                setToss(null);
                setGone(new Set());
            }

            // true: go, false: skip, null: not known yet
            function isReady(key) {
                const { uri, nth } = tossRef.current.pieces.get(key);
                const landed = landedRef.current;
                if (landed.get(uri) > nth) return true;
                return landed.has("end") || landed.get(uri) === false ? false : null;
            }

            function findFrame(key) {
                const { uri, track } = tossRef.current.pieces.get(key);
                return Array.from(mainRef.current.querySelectorAll("[data-strip]"))
                    .find(({ dataset }) => dataset.strip === uri || dataset.strip === track.key)
                    ?.querySelector(".tps-art");
            }

            function onPiece(key, isGone) {
                setGone((prev) => {
                    const next = new Set(prev);
                    if (isGone) next.add(key);
                    else next.delete(key);
                    return next;
                });
            }

            async function load() {
                try {
                    await playlistIndex.sync();
                } catch (err) {
                    console.warn("[WhoAddedThis] Using the saved index:", err);
                }
                if (mountedRef.current) setGroups(findDuplicates());
                // Only their own pages say if a playlist has guests.
                await learnShared(findDuplicates());
                if (mountedRef.current) setGroups(findDuplicates());
            }

            useEffect(() => {
                mountedRef.current = true;
                return () => {
                    mountedRef.current = false;
                    tossRef.current?.finish();
                };
            }, []);
            useEffect(() => {
                if (!refreshing) load();
            }, [refreshing]);

            // Locking, unlocking or allowing moves a playlist to the other list.
            useEffect(
                () => setGroups((prev) => prev && findDuplicates()),
                [guards, prefs.cleanShared, prefs.cleanJoined]
            );

            const onToggle = React.useCallback((keys) => {
                setOff((prev) => {
                    const next = new Set(prev);
                    const on = keys.some((key) => prev.has(key));
                    for (const key of keys) {
                        if (on) next.delete(key);
                        else next.add(key);
                    }
                    return next;
                });
            }, []);

            const count = (list) =>
                list.reduce((sum, pl) => sum + pl.tracks.reduce((n, tr) => n + tr.extra, 0), 0);
            const tickedKeys = (pl) => pl.tracks.map((tr) => tr.key).filter((key) => !off.has(key));
            // With some rows unticked, one click ticks the rest.
            const togglePlaylist = (pl) => {
                const keys = pl.tracks.map((tr) => tr.key);
                const missing = keys.filter((key) => off.has(key));
                onToggle(missing.length > 0 ? missing : keys);
            };
            const shown = ((toss?.kind === "out" && toss.groups) || groups || []).filter(
                (pl) => !only || pl.uri === only
            );
            const open = shown.filter((pl) => !pl.locked && !pl.held);
            const crowds = ["shared", "joined"]
                .map((crowd) => [crowd, shown.filter((pl) => !pl.locked && pl.crowd === crowd)])
                .filter(([, list]) => list.length > 0);
            const closed = shown.filter((pl) => pl.locked);
            const chosen = open
                .map((pl) => ({ ...pl, tracks: pl.tracks.filter((tr) => !off.has(tr.key)) }))
                .filter((pl) => pl.tracks.length > 0);
            const selected = count(chosen);

            const describe = (result) =>
                result.failures.length > 0
                    ? t("copiesFailed", { list: result.failures.join(", ") })
                    : t("copiesRemoved", { count: result.removed });

            async function remove() {
                if (busy || selected === 0) return;
                setBusy("removing");
                setOutcome(null);
                // The answer about guests may have come late: then show it first.
                await learnShared(chosen);
                if (chosen.some((pl) => isHeld(pl.uri))) {
                    if (!mountedRef.current) return;
                    setGroups(findDuplicates());
                    setBusy(null);
                    return;
                }
                startToss("in", chosen);
                const result = await purgeDuplicates(chosen, (uri, ok) =>
                    landedRef.current.set(uri, ok && Infinity)
                );
                landedRef.current.set("end", true);
                await tossRef.current?.end;
                if (!mountedRef.current) {
                    Spicetify.showNotification(describe(result), result.failures.length > 0);
                    return;
                }
                const cue =
                    result.failures.length === 0 &&
                    supportNote.isGoodMoment(countOfEntry(result.entry));
                setOutcome({ ...result, groups: chosen, cue, fresh: result.removed > 0, only });
                setGroups(findDuplicates());
                endToss();
                setBusy(null);
            }

            async function undo() {
                if (busy) return;
                setBusy("restoring");
                startToss("out", outcome.groups);
                const failures = await restoreEntry(outcome.entry, ({ done, total, playlists }) => {
                    for (const { uri, runs } of playlists) {
                        const back = (runs || []).reduce((n, run) => n + (run.done || 0), 0);
                        landedRef.current.set(uri, back);
                    }
                    if (mountedRef.current) setProgress({ done, total });
                });
                landedRef.current.set("end", true);
                if (failures) notifyRestored(outcome.entry, failures);
                await tossRef.current?.end;
                if (!mountedRef.current) return;
                if (failures?.length === 0) setOutcome(null);
                await load();
                if (!mountedRef.current) return;
                endToss();
                setProgress(null);
                setBusy(null);
            }

            const empty = groups && shown.length === 0;
            // Seen where it was done: going back leads to the list.
            const cleared = Boolean(outcome?.fresh) && !busy && outcome.only === only;
            const one = only ? shown[0] || playlistIndex.playlists.get(only) : null;
            const away = (test) =>
                toss
                    ? [...toss.pieces].filter(([key, piece]) => test(piece) && gone.has(key)).length
                    : 0;
            const card = (pl) =>
                h(CopiesPlaylist, {
                    key: pl.uri,
                    group: pl,
                    picked: count(chosen.filter(({ uri }) => uri === pl.uri)),
                    total: count([pl]),
                    away: away(({ uri }) => uri === pl.uri),
                    locked: Boolean(busy) || pl.held,
                    onOpen: () => updateOverlay({ copiesOf: pl.uri }),
                    onPick: () => togglePlaylist(pl),
                });
            const options = () =>
                h(
                    "div",
                    { className: "tp-options" },
                    outcome
                        ? h(
                              "div",
                              { className: "tp-copies-done", role: "status" },
                              h(
                                  "b",
                                  null,
                                  progress ? t("copiesRestoring", progress) : describe(outcome)
                              ),
                              outcome.entry
                                  ? h(
                                        "button",
                                        {
                                            type: "button",
                                            className: "tp-btn tp-btn-primary tp-btn-xs",
                                            disabled: Boolean(busy),
                                            onClick: undo,
                                        },
                                        svgNode(busy ? ICONS.spinner : ICONS.undo),
                                        t("undo")
                                    )
                                  : null
                          )
                        : chosen.some((pl) => isShared(pl.uri))
                          ? h(SharedNote, {
                                playlists: chosen.filter((pl) => isShared(pl.uri)),
                            })
                          : null
                );

            return h(
                "div",
                { className: `tp-main tp-copies${one ? " tp-copies-one" : ""}`, ref: mainRef },
                one
                    ? h(
                          "div",
                          { className: "tp-header", onMouseDown: onDragStart },
                          h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-back",
                                  title: t("back"),
                                  "aria-label": t("back"),
                                  onClick: () => updateOverlay({ copiesOf: null }),
                              },
                              svgNode(ICONS.chevron)
                          ),
                          h(
                              "div",
                              { className: "tp-title-wrap" },
                              h("div", { className: "tp-title", title: one.name }, one.name),
                              h(
                                  "div",
                                  { className: "tp-subtitle" },
                                  t("copiesCount", { count: count(shown) })
                              )
                          ),
                          empty || !groups || cleared || (one.held && !one.locked)
                              ? null
                              : h(
                                    "button",
                                    {
                                        type: "button",
                                        className: "tp-btn tp-btn-ghost tp-btn-xs",
                                        disabled: Boolean(busy),
                                        onClick: () =>
                                            one.locked
                                                ? setProtected(one.uri, null)
                                                : togglePlaylist(one),
                                    },
                                    one.locked
                                        ? [svgNode(ICONS.lockOpen), t("unprotect")]
                                        : tickedKeys(one).length === one.tracks.length
                                          ? t("deselectAll")
                                          : t("selectAll")
                                ),
                          h(CloseButton)
                      )
                    : h(Header, {
                          title: t("tabCleanup"),
                          info: `${t("copiesHint")} ${t("copiesPick")}`,
                          subtitle: t("copiesSummary", {
                              count: count(open),
                              playlists: open.length,
                          }),
                          onDragStart,
                      }),
                h(CleanupPills, { active: "copies" }),
                h(
                    "div",
                    { className: "tp-tidy-bar" },
                    h(
                        "span",
                        { className: "tp-bar-hint" },
                        progress
                            ? t("restoreSafe")
                            : open.length === 0 && crowds.length === 0 && closed.length > 0 && !one
                              ? t("copiesEmptyOpen")
                              : t("copiesHint")
                    ),
                    one || cleared
                        ? null
                        : h(MasterTick, {
                              total: count(open),
                              picked: selected,
                              disabled: Boolean(busy),
                              onPick: () => {
                                  const keys = open.flatMap((pl) => pl.tracks.map((tr) => tr.key));
                                  setOff(new Set(selected === count(open) ? keys : []));
                              },
                          })
                ),
                h(
                    "div",
                    { className: "tp-scroll", key: `${only || "all"}${cleared}` },
                    cleared
                        ? h(CopiesCleared, {
                              outcome,
                              rest: count(shown),
                              onUndo: undo,
                              onRest: () => setOutcome({ ...outcome, fresh: false, cue: false }),
                          })
                        : !groups
                          ? h(EmptyState, { icon: ICONS.spinner, text: t("scanning") })
                          : empty
                            ? h(EmptyState, {
                                  icon: ICONS.copies,
                                  text: one ? t("copiesEmptyOne") : t("copiesEmpty"),
                              })
                            : one
                              ? [
                                    ...crowds.map(([crowd]) =>
                                        h(CrowdSwitch, { key: crowd, crowd, disabled: Boolean(busy) })
                                    ),
                                    ...one.tracks.map((track) =>
                                        h(CopyRow, {
                                            key: track.key,
                                            track,
                                            checked: open.length > 0 && !off.has(track.key),
                                            locked: Boolean(busy) || open.length === 0,
                                            readOnly: open.length === 0,
                                            gone:
                                                Boolean(toss) &&
                                                away((piece) => piece.track.key === track.key) >=
                                                    track.extra &&
                                                !off.has(track.key),
                                            onToggle,
                                        })
                                    ),
                                ]
                              : [
                                    ...open.filter((pl) => !pl.crowd).map(card),
                                    closed.length > 0
                                        ? h(
                                              "div",
                                              { key: "locked", className: "tp-copies-closed" },
                                              svgNode(ICONS.lockClosed),
                                              t("protectedSection")
                                          )
                                        : null,
                                    ...closed.map(card),
                                    ...crowds.flatMap(([crowd, list]) => [
                                        h(CrowdSwitch, { key: crowd, crowd, disabled: Boolean(busy) }),
                                        ...list.map(card),
                                    ]),
                                ]
                ),
                outcome?.cue && !busy ? h(SupportCue, { delay: 3000 }) : null,
                toss
                    ? h(Toss, {
                          key: toss.id,
                          kind: toss.kind,
                          keys: [...toss.pieces.keys()],
                          findFrame,
                          isReady,
                          coverOf: (key) => toss.pieces.get(key).track.imageUrl,
                          onPiece,
                          onEnd: toss.finish,
                      })
                    : null,
                slice && !cleared ? options() : null,
                cleared
                    ? null
                    : slice
                      ? h(
                            "div",
                            { className: "tps-dock" },
                            h(SlideControl, {
                                label: busy === "removing" ? t("removing") : t("slideCopies"),
                                count: busy ? 0 : selected,
                                icon: ICONS.slide,
                                armedIcon: ICONS.trash,
                                busy: busy === "removing",
                                disabled: selected === 0 || busy === "restoring",
                                onDone: remove,
                            })
                        )
                      : h(
                            Footer,
                            null,
                            options(),
                            h(RemoveButton, {
                                label: t("removeCount", { count: selected }),
                                question: t("copiesAsk", { count: selected }),
                                busy: busy === "removing",
                                disabled: selected === 0 || Boolean(busy),
                                onRemove: remove,
                            })
                        )
            );
        }

        function useUpdate() {
            const [, redraw] = React.useReducer((n) => n + 1, 0);
            useEffect(() => {
                updates.listeners.add(redraw);
                return () => updates.listeners.delete(redraw);
            }, []);
            return updates.available();
        }

        // The settings button names the new version, as long as the check is on.
        function useSettingsLabel() {
            const update = useUpdate();
            const marked = Boolean(update?.ready && userPrefs.checkUpdates);
            const news = marked ? t("updateOut", { version: update.version }) : null;
            return { label: marked ? `${t("tabSettings")}: ${news}` : t("tabSettings"), marked, news };
        }

        // A manual copy goes to the download, Marketplace to the row that says to restart.
        function openUpdate() {
            if (FROM_MARKETPLACE) updateOverlay({ tab: "settings" });
            else openPage(`${REPO_URL}/releases/latest`);
        }

        function SliceBar({ tab, onSelectPurge, onLogoClick, onDragStart }) {
            const settings = useSettingsLabel();
            const button = (icon, label, active, onClick, page, marked = false) =>
                h(
                    "button",
                    {
                        type: "button",
                        "data-key": page,
                        className: `tp-icon-btn${marked ? " tp-has-update" : ""}`,
                        title: label,
                        "aria-label": label,
                        "aria-current": active ? "page" : undefined,
                        onClick,
                    },
                    svgNode(icon)
                );
            return h(
                "div",
                { className: "tps-bar", onMouseDown: onDragStart },
                h(
                    "button",
                    {
                        type: "button",
                        className: "tps-mark",
                        "aria-label": t("playEgg"),
                        onClick: onLogoClick,
                    },
                    svgNode(ICONS.logoLarge)
                ),
                h(
                    "span",
                    { className: "tps-support-slot" },
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tps-support",
                            title: t("supportProject"),
                            "aria-label": t("supportProject"),
                            onClick: () => openSupportPage(),
                        },
                        svgNode(ICONS.support)
                    ),
                    settings.marked
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-update-btn",
                                  title: settings.news,
                                  "aria-label": settings.news,
                                  onClick: openUpdate,
                              },
                              svgNode(ICONS.download)
                          )
                        : null
                ),
                button(ICONS.track, t("tabPurge"), tab === "purge", onSelectPurge, 1),
                button(ICONS.library, t("tabPlaylists"), tab === "playlists", () =>
                    updateOverlay({ tab: "playlists", playlist: null }), 2
                ),
                button(ICONS.copies, t("tabCleanup"), tab === "copies", () =>
                    updateOverlay({ tab: "copies", kind: "copies", copiesOf: null }), 3
                ),
                button(ICONS.history, t("tabHistory"), tab === "history", () =>
                    updateOverlay({ tab: "history" }), 4
                ),
                button(ICONS.stats, t("tabStats"), tab === "stats", openStats, 5),
                button(
                    ICONS.settings,
                    settings.label,
                    tab === "settings",
                    () => updateOverlay({ tab: "settings" }),
                    6,
                    settings.marked
                ),
                button(ICONS.close, t("close"), false, closeOverlay)
            );
        }

        // How a cleanup chose its tracks: [icon, name of the kind, [icon, filter]...].
        // Older entries do not say.
        function describeCleanup({ cleanup }) {
            if (!cleanup) return null;
            const { kind, years, year, by, kept: keeper } = cleanup;
            const [, icon, label] = CLEANUP_KINDS.find(([id]) => id === kind);
            const filters = [];
            if (Number.isInteger(year)) filters.push([ICONS.clock, t("periodIn", { year })]);
            else if (years) {
                filters.push([ICONS.clock, t("periodOlder", { years: formatYears(years) })]);
            }
            if (by) {
                filters.push([ICONS.people, adderName(by)]);
            }
            if (keeper) filters.push([ICONS.shield, `${t("copyStays")}: ${keeper}`]);
            return { icon, label: t(label), filters };
        }

        function HistoryCard({ entry, busy, onRestore, onDelete }) {
            const cleanup = describeCleanup(entry);
            const name = [cleanup?.label, entry.track?.name || t("unknownTrack")]
                .filter(Boolean)
                .join(" • ");
            const [expanded, setExpanded] = useState(false);
            const playlists = entry.removedFromPlaylists || [];
            const added = [
                ...(entry.addedToLiked?.length > 0 ? [{ uri: LIKED_KEY, name: t("likedSongs") }] : []),
                ...(entry.addedTo || []).filter(({ uris }) => uris.length > 0),
            ];
            // Only fold when it saves more than one tag.
            const shown = expanded || playlists.length <= 5 ? playlists : playlists.slice(0, 4);

            return h(
                "div",
                {
                    className: `tp-history-card${entry.restored ? " tp-history-restored" : ""}`,
                    "data-entry": entry.id,
                },
                h(
                    "div",
                    { className: "tp-history-top" },
                    h(
                        "span",
                        entry.track?.uri
                            ? { className: "tp-open", ...openProps(entry.track.uri) }
                            : null,
                        entry.track?.imageUrl
                            ? h("img", {
                                  className: "tp-cover tp-cover-sm",
                                  src: entry.track.imageUrl,
                                  alt: "",
                              })
                            : h(
                                  "div",
                                  { className: "tp-cover tp-cover-sm tp-cover-icon" },
                                  svgNode(
                                      cleanup?.icon || (entry.track?.uri ? ICONS.track : ICONS.trash)
                                  )
                              ),
                        entry.track?.uri ? h(OpenHint) : null
                    ),
                    h(
                        "div",
                        { className: "tp-title-wrap" },
                        h(
                            "div",
                            { className: "tp-title-line" },
                            h("div", { className: "tp-title tp-title-sm", title: name }, name),
                            songsOf({ uris: entry.track?.uris })
                        ),
                        h(
                            "div",
                            { className: "tp-subtitle" },
                            [formatDate(entry.timestamp), entry.track?.artists]
                                .filter(Boolean)
                                .join(" • ")
                        )
                    ),
                    entry.restored
                        ? h("span", { className: "tp-pill tp-pill-restored" }, t("restoredBadge"))
                        : h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-btn tp-btn-primary tp-btn-xs",
                                  disabled: busy,
                                  title: t("undoTooltip"),
                                  onClick: onRestore,
                              },
                              svgNode(busy ? ICONS.spinner : ICONS.undo),
                              h("span", { className: "tp-undo-word" }, t("undo"))
                          ),
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-icon-btn tp-icon-btn-sm",
                            title: t("deleteRecord"),
                            "aria-label": t("deleteRecord"),
                            disabled: busy,
                            onClick: onDelete,
                        },
                        svgNode(ICONS.close)
                    )
                ),
                h(
                    "div",
                    { className: "tp-history-tags" },
                    ...(cleanup?.filters || []).map(([icon, text]) =>
                        h(
                            "span",
                            { key: text, className: "tp-pill tp-pill-filter" },
                            svgNode(icon),
                            text
                        )
                    ),
                    entry.removedFromLiked
                        ? h("span", { className: "tp-pill" }, svgNode(ICONS.heart), t("likedBadge"))
                        : null,
                    ...shown.map((pl) =>
                        h(
                            "button",
                            {
                                key: pl.uri,
                                type: "button",
                                className: "tp-pill",
                                ...openProps(pl.uri, entry.restored ? entry.track?.uri : undefined),
                            },
                            pl.count > 1 ? `${pl.name} ×${pl.count}` : pl.name
                        )
                    ),
                    ...added.map((pl) =>
                        h(
                            "span",
                            { key: `+${pl.uri}`, className: "tp-pill tp-pill-added" },
                            svgNode(ICONS.plus),
                            t("addedTag", { name: pl.name })
                        )
                    ),
                    entry.movedTo
                        ? h(
                              "span",
                              { className: "tp-pill" },
                              svgNode(ICONS.move),
                              t("movedTag", { name: entry.movedTo.name })
                          )
                        : null,
                    shown.length < playlists.length
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-pill",
                                  "aria-expanded": false,
                                  onClick: () => setExpanded(true),
                              },
                              `+${playlists.length - shown.length}`
                          )
                        : null
                )
            );
        }

        function HistoryView({ undo, onDragStart }) {
            const [entries, setEntries] = useState(() => loadHistory());
            const [query, setQuery] = useState("");
            const [restoringId, setRestoringId] = useState(null);
            const [confirmClear, setConfirmClear] = useState(false);
            const fileRef = useRef(null);
            const mainRef = useRef(null);
            const toss = useToss();

            // The search bar asks for it.
            useEffect(() => {
                if (!undo) return;
                updateOverlay({ undo: null });
                const entry = loadHistory().find(({ id }) => id === undo);
                if (entry) handleRestore(entry);
            }, [undo]);

            // Back to the card: out of the bin what was removed, out of a playlist what was added.
            function flightOf(entry) {
                const pieces = [];
                const goals = [];
                const removed = entry.removedFromPlaylists || [];
                if (removed.length > 0 || entry.removedFromLiked) {
                    const uris =
                        entry.track?.uris ||
                        removed.flatMap(({ runs }) => (runs || []).flatMap((run) => run.uris));
                    const covers = uris
                        .map((uri) => playlistIndex.trackMeta.get(getIdFromUri(uri))?.imageUrl)
                        .filter(Boolean);
                    const own = entry.track?.imageUrl;
                    goals.push(entry.movedTo ? goalOf(entry.movedTo.uri, entry.movedTo) : null);
                    const all = own ? [own] : [...new Set(covers)].slice(0, 8);
                    for (const cover of all.length > 0 ? all : [null]) pieces.push([0, cover]);
                }
                const added = (entry.addedTo || []).filter(({ uris }) => uris.length > 0);
                if (entry.addedToLiked?.length > 0) added.unshift({ uri: LIKED_KEY });
                for (const pl of added.slice(0, 4 - goals.length)) {
                    pieces.push([goals.length, entry.track?.imageUrl]);
                    goals.push(goalOf(pl.uri, pl));
                }
                return {
                    keys: pieces.map((_, i) => String(i)),
                    goals,
                    goalOf: (key) => pieces[key][0],
                    coverOf: (key) => pieces[key][1],
                    findFrame: () =>
                        findByKey(mainRef.current, "entry", entry.id)?.querySelector(".tp-cover") ||
                        "air",
                };
            }

            const q = query.trim().toLowerCase();
            const filtered = q
                ? entries.filter((e) =>
                      [
                          e.track?.name,
                          e.track?.artists,
                          describeCleanup(e)?.label,
                          ...(e.removedFromPlaylists || []).map((p) => p.name),
                          e.movedTo?.name,
                          ...(e.addedTo || []).map((p) => p.name),
                      ].some((text) => (text || "").toLowerCase().includes(q))
                  )
                : entries;

            async function handleRestore(entry) {
                if (restoringId) return;
                setRestoringId(entry.id);
                const flight = flightOf(entry);
                toss.start("out", flight.keys, flight);
                const failures = await restoreEntry(entry);
                for (const key of flight.keys) toss.land(key, failures?.length === 0);
                await toss.settle();
                toss.clear();
                setRestoringId(null);
                setEntries(loadHistory());
                if (failures) notifyRestored(entry, failures);
            }

            function handleExportJson() {
                try {
                    const blob = new Blob([JSON.stringify(entries, null, 2)], {
                        type: "application/json",
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `who-added-this-history-${new Date()
                        .toISOString()
                        .slice(0, 10)}.json`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(url);
                    Spicetify.showNotification(t("exportSuccess"));
                } catch (err) {
                    console.error("[WhoAddedThis] JSON export error:", err);
                    Spicetify.showNotification(t("exportError"), true);
                }
            }

            async function handleImport(e) {
                const input = e.target;
                const file = input.files[0];
                if (!file) return;
                const added = importHistory(await file.text().catch(() => ""));
                input.value = ""; // the same file can be chosen again
                setEntries(loadHistory());
                Spicetify.showNotification(
                    added === null ? t("importError") : t("importDone", { count: added }),
                    added === null
                );
            }

            function handleClear() {
                if (!confirmClear) {
                    setConfirmClear(true);
                    return;
                }
                clearHistory();
                setEntries([]);
                setConfirmClear(false);
                Spicetify.showNotification(t("historyCleared"));
            }

            const totalPlaylistRemovals = entries.reduce(
                (acc, item) => acc + (item.removedFromPlaylists?.length || 0),
                0
            );

            return h(
                "div",
                { className: "tp-main", ref: mainRef },
                h(Header, {
                    title: t("tabHistory"),
                    subtitle: t("historySummary", {
                        tracks: entries.length,
                        playlists: totalPlaylistRemovals,
                    }),
                    onDragStart,
                }),
                entries.length > 0
                    ? h(
                          "div",
                          { className: "tp-search-wrap" },
                          h(
                              "div",
                              { className: "tp-search-box" },
                              svgNode(ICONS.search),
                              h("input", {
                                  className: "tp-search-input",
                                  type: "text",
                                  placeholder: t("searchPlaceholder"),
                                  "aria-label": t("searchPlaceholder"),
                                  value: query,
                                  onChange: (e) => setQuery(e.target.value),
                              }),
                              query
                                  ? h(
                                        "button",
                                        {
                                            type: "button",
                                            className: "tp-icon-btn tp-icon-btn-sm",
                                            "aria-label": t("clearHistory"),
                                            onClick: () => setQuery(""),
                                        },
                                        svgNode(ICONS.close)
                                    )
                                  : null
                          )
                      )
                    : null,
                h(
                    "div",
                    { className: "tp-scroll" },
                    filtered.length === 0
                        ? h(
                              EmptyState,
                              entries.length === 0
                                  ? { icon: ICONS.emptyHistory, text: t("historyEmpty") }
                                  : { icon: ICONS.emptySearch, text: t("historyNoMatch") }
                          )
                        : filtered.map((entry) =>
                              h(HistoryCard, {
                                  key: entry.id,
                                  entry,
                                  busy: restoringId === entry.id,
                                  onRestore: () => handleRestore(entry),
                                  onDelete: () => setEntries(deleteHistoryEntry(entry.id)),
                              })
                          )
                ),
                toss.tray,
                h(
                    Footer,
                    { slim: true },
                    h(
                        "div",
                        { className: "tp-files" },
                        h(
                            "button",
                            {
                                type: "button",
                                className: "tp-btn tp-btn-ghost tp-btn-xs",
                                disabled: entries.length === 0,
                                onClick: handleExportJson,
                            },
                            svgNode(ICONS.download),
                            t("exportJson")
                        ),
                        h(
                            "button",
                            {
                                type: "button",
                                className: "tp-btn tp-btn-ghost tp-btn-xs",
                                disabled: restoringId !== null,
                                onClick: () => fileRef.current.click(),
                            },
                            svgNode(ICONS.upload),
                            t("importJson")
                        )
                    ),
                    h("input", {
                        ref: fileRef,
                        type: "file",
                        accept: ".json,application/json",
                        hidden: true,
                        onChange: handleImport,
                    }),
                    h(
                        "button",
                        {
                            type: "button",
                            className: `tp-btn tp-btn-xs ${
                                confirmClear ? "tp-btn-danger" : "tp-btn-ghost"
                            }`,
                            disabled: entries.length === 0 || restoringId !== null,
                            onClick: handleClear,
                            onBlur: () => setConfirmClear(false),
                        },
                        confirmClear ? t("confirmClear") : t("clearHistory")
                    )
                )
            );
        }

        function SlicePreview() {
            return h(
                "span",
                { className: "tp-skin-stage", "aria-hidden": true },
                h(
                    "span",
                    { className: "tp-mini-slice tp-skin-slice" },
                    ...[4, 11, 7].map((at, i) =>
                        h(Blocks, {
                            key: i,
                            order: i,
                            blocks: stripBlocks(15, [at]),
                        })
                    ),
                    h(
                        "span",
                        { className: "tps-slide" },
                        h("span", { className: "tps-knob" }, svgNode(ICONS.slide))
                    )
                )
            );
        }

        // Every playlist that can be edited. A click locks or unlocks it.
        // Where the list was when one of its playlists was opened.
        let listsPlace = null;

        function PlaylistsView({ prefs, refreshing, onDragStart }) {
            const [query, setQuery] = useState(() => listsPlace?.query || "");
            const [filter, setFilter] = useState(() => listsPlace?.filter || "all");
            const scrollRef = useRef(null);
            React.useLayoutEffect(() => {
                if (listsPlace) scrollRef.current.scrollTop = listsPlace.top;
                listsPlace = null;
            }, []);
            const [showKept, setShowKept] = useState(false);
            const [loaded, setLoaded] = useState(playlistIndex.initialized);
            const guards = prefs.protectedPlaylists;
            const grid = prefs.playlistView === "grid";

            useEffect(() => {
                if (refreshing) return;
                let alive = true;
                setLoaded(playlistIndex.initialized);
                playlistIndex
                    .sync()
                    .catch((err) => console.warn("[WhoAddedThis] Using the saved index:", err))
                    .then(() => alive && setLoaded({})); // a new object, so it draws again
                return () => {
                    alive = false;
                };
            }, [refreshing]);

            const played = useLastPlayed(true);
            const extras = React.useMemo(
                () =>
                    new Map(
                        findDuplicates().map((pl) => [
                            pl.uri,
                            pl.tracks.reduce((sum, track) => sum + track.extra, 0),
                        ])
                    ),
                [loaded]
            );
            const locale = activeLocaleTag || "en";
            const all = sortLists([
                { uri: LIKED_KEY, name: t("likedSongs") },
                ...playlistIndex.playlists.values(),
                // Locked, but no longer there or not editable: can still be unlocked.
                ...Object.entries(guards)
                    .filter(([uri]) => uri !== LIKED_KEY && !playlistIndex.playlists.has(uri))
                    .map(([uri, info]) => ({ uri, ...info })),
            ]);

            const isLocked = ({ uri }) => Object.hasOwn(guards, uri);
            const locked = all.filter(isLocked).length;
            const halfYear = Date.now() - 182 * DAY_MS;
            const inIndex = ({ uri }) => playlistIndex.playlists.has(uri);
            const filters = {
                all: () => true,
                locked: isLocked,
                own: (pl) => pl.own && !isShared(pl.uri),
                shared: (pl) => isShared(pl.uri),
                copies: ({ uri }) => extras.get(uri) > 0,
                // Nothing is known without any play dates.
                stale: (pl) => played.size > 0 && inIndex(pl) && !(played.get(pl.uri) > halfYear),
                empty: (pl) => inIndex(pl) && pl.totalLength === 0,
            };
            const choices = [
                ["all", t("onlyAll"), ICONS.library],
                ["locked", t("onlyLocked"), ICONS.lockClosed],
                ["own", t("onlyOwn"), ICONS.shield],
                ["shared", t("onlyShared"), ICONS.people],
                ["copies", t("onlyCopies"), ICONS.copies],
                ["stale", t("onlyStale"), ICONS.clock],
                ["empty", t("onlyEmpty"), ICONS.playlist],
            ].map(([id, label, icon]) => [id, label, icon, all.filter(filters[id]).length]);
            const needle = query.trim().toLocaleLowerCase(locale);
            const reorder = useReorder({
                listRef: scrollRef,
                enabled: !needle && !showKept,
                onDrop: (keys, key) => moveList(all.map(({ uri }) => uri), keys, key),
            });
            const shown = all.filter(
                (pl) =>
                    filters[filter](pl) &&
                    pl.name.toLocaleLowerCase(locale).includes(needle)
            );

            const keptList = React.useMemo(() => (loaded ? findKept() : []), [loaded]);
            usePeople(keptList.filter(isByOther).map((track) => track.addedBy));
            const keptShown = keptList.filter((track) =>
                [track.name, track.artists, playlistIndex.playlists.get(track.playlist).name].some(
                    (text) => text.toLocaleLowerCase(locale).includes(needle)
                )
            );
            // Two titles side by side: the playlists, and the tracks that were kept.
            const tab = (label, active, onClick) =>
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-title tp-title-tab",
                        "aria-pressed": active,
                        onMouseDown: (e) => e.stopPropagation(),
                        onClick,
                    },
                    label
                );

            function card(pl) {
                const on = isLocked(pl);
                const toggle = () => setProtected(pl.uri, on ? null : pl);
                const visit = () => openInSpotify(pl.uri);
                const open = () => {
                    // Liked Songs are not in the index, only Spotify can show them.
                    if (!playlistIndex.playlists.has(pl.uri)) return visit();
                    listsPlace = { query, filter, top: scrollRef.current.scrollTop };
                    updateOverlay({ playlist: pl.uri });
                };
                const copies = extras.get(pl.uri);
                const handlers = rowHandlers(false, open, toggle, visit);
                return h(
                    "div",
                    {
                        key: pl.uri,
                        className: `tp-pl${on ? " tp-pl-locked" : ""}${reorder.dragged === pl.uri ? " tp-dragged" : ""}`,
                        "data-drag": pl.uri,
                        "data-group": "all",
                        role: "button",
                        tabIndex: 0,
                        "aria-label": pl.name,
                        ...handlers,
                        onMouseDown: (e) => {
                            handlers.onMouseDown(e);
                            reorder.start(e, pl.uri, "all");
                        },
                        onKeyDown: (e) => {
                            const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
                            if (!e.altKey || !step) return handlers.onKeyDown(e);
                            e.preventDefault();
                            const row = e.currentTarget;
                            reorder.nudge(pl.uri, "all", step);
                            // Moving it in the page takes the focus away.
                            requestAnimationFrame(() => row.focus());
                        },
                    },
                    h(
                        "span",
                        {
                            className: `tp-pl-art${pl.uri === LIKED_KEY ? " tp-pl-liked" : ""}`,
                        },
                        pl.imageUrl
                            ? h("img", {
                                  src: pl.imageUrl,
                                  alt: "",
                                  loading: "lazy",
                                  draggable: false,
                              })
                            : svgNode(pl.uri === LIKED_KEY ? ICONS.heart : ICONS.playlist)
                    ),
                    h("span", { className: "tp-pl-name", title: pl.name }, pl.name),
                    h(
                        "span",
                        { className: "tp-pl-info" },
                        Number.isInteger(pl.totalLength)
                            ? h("span", null, svgNode(ICONS.note), pl.totalLength)
                            : null,
                        copies
                            ? h(
                                  "button",
                                  {
                                      type: "button",
                                      tabIndex: -1,
                                      title: t("copiesCount", { count: copies }),
                                      "aria-label": t("copiesCount", { count: copies }),
                                      onClick: (e) => {
                                          e.stopPropagation();
                                          updateOverlay({ tab: "copies", kind: "copies", copiesOf: pl.uri });
                                      },
                                  },
                                  svgNode(ICONS.copies),
                                  copies
                              )
                            : null,
                        // A card only has room for what it is sorted by.
                        ...["played", "added"]
                            .filter((id) => !grid || id === prefs.listSort)
                            .map((id) => [id, listFacts[id](pl.uri)])
                            .filter(([, fact]) => fact)
                            .map(([id, fact]) =>
                                h(
                                    "span",
                                    { key: id, className: "tp-pl-fact", title: fact.title },
                                    svgNode(id === "played" ? ICONS.play : ICONS.plus),
                                    h("span", null, fact.text)
                                )
                            )
                    ),
                    h(LockButton, { on, onToggle: toggle })
                );
            }

            return h(
                "div",
                { className: "tp-main tp-lists" },
                h(Header, {
                    tabs: h(
                        "div",
                        { className: "tp-title-tabs" },
                        tab(t("tabPlaylists"), !showKept, () => setShowKept(false)),
                        h("span", { className: "tp-title tp-title-slash", "aria-hidden": true }, "/"),
                        tab(t("keptTracks"), showKept, () => setShowKept(true))
                    ),
                    subtitle: showKept
                        ? t("tracksFound", { count: keptList.length })
                        : t("playlistsSummary", { count: all.length, locked }),
                    info: showKept
                        ? t("forgottenHint")
                        : `${t("lockHint")} ${t("protectedDesc")} ${t("listDragHint")}`,
                    onDragStart,
                }),
                h(
                    "div",
                    { className: "tp-lists-tools" },
                    h(
                        "div",
                        { className: "tp-search-box" },
                        svgNode(ICONS.search),
                        h("input", {
                            className: "tp-search-input",
                            type: "text",
                            placeholder: showKept ? t("searchPlaceholder") : t("playlistsSearch"),
                            "aria-label": showKept
                                ? t("searchPlaceholder")
                                : t("playlistsSearch"),
                            value: query,
                            onChange: (e) => setQuery(e.target.value),
                        })
                    ),
                    showKept
                        ? null
                        : h(PickMenu, {
                              className: "tp-lists-filter",
                              icon: ICONS.filter,
                              title: t("filterLabel"),
                              choices,
                              value: filter,
                              bare: true,
                              on: filter !== "all",
                              onChange: (next) => {
                                  setFilter(next);
                                  scrollRef.current.scrollTop = 0;
                              },
                          }),
                    showKept ? null : listSortMenu(false),
                    showKept ? null : h(
                        "button",
                        {
                            type: "button",
                            className: "tp-tool",
                            title: grid ? t("viewList") : t("viewGrid"),
                            "aria-label": grid ? t("viewList") : t("viewGrid"),
                            onClick: () => updatePrefs({ playlistView: grid ? "list" : "grid" }),
                        },
                        svgNode(grid ? ICONS.list : ICONS.grid)
                    )
                ),
                h(
                    "div",
                    { className: "tp-scroll tp-sortable", ref: scrollRef },
                    !loaded
                        ? h(EmptyState, { icon: ICONS.spinner, text: t("scanning") })
                        : showKept
                          ? h(
                                "div",
                                { className: "tp-tidy tp-kept-list" },
                                keptShown.length === 0
                                    ? h(EmptyState, {
                                          icon: needle ? ICONS.emptySearch : ICONS.shield,
                                          text: needle ? t("historyNoMatch") : t("keptEmpty"),
                                      })
                                    : keptShown.map((track) =>
                                          h(KeptRow, {
                                              key: track.key,
                                              track,
                                              onBack: () => {
                                                  kept.set(track, false);
                                                  setLoaded({});
                                              },
                                          })
                                      )
                            )
                        : shown.length === 0
                          ? h(EmptyState, {
                                icon:
                                    needle || filter !== "locked"
                                        ? ICONS.emptySearch
                                        : ICONS.lockOpen,
                                text:
                                    needle || filter !== "locked"
                                        ? t("historyNoMatch")
                                        : t("noLocked"),
                            })
                          : h(
                                "div",
                                { className: grid ? "tp-pl-grid" : "tp-pl-list" },
                                ...reorder.arrange(shown, ({ uri }) => uri, () => "all").map(card)
                            )
                )
            );
        }

        // A click on the logo opens a pack. The card images come from
        // v0visualizer.com and are only requested once the pack is open.
        function EasterEgg({ onClose, onDragStart }) {
            const total = V0_CARDS.length;
            const [spot, setSpot] = useState(0); // counts on, so the hand never rewinds
            const [turned, setTurned] = useState(false);
            const stageRef = useRef(null);
            const front = ((spot % total) + total) % total;
            const card = V0_CARDS[front];

            function show(next) {
                setTurned(false);
                setSpot(next);
            }

            // The shortest way round to a card.
            function goTo(index) {
                const ahead = (index - front + total) % total;
                show(spot + (ahead > total / 2 ? ahead - total : ahead));
            }

            function tap(index) {
                if (index === front) setTurned((on) => !on);
                else if (index >= 0) goTo(index);
                else setTurned(false);
            }
            const live = useRef(null);
            live.current = { spot, turned, onClose, show, tap, setTurned };

            useEffect(() => {
                const stage = stageRef.current;
                const cards = Array.from(stage.querySelectorAll(".tp-egg-card"));
                const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                const pointer = { x: 0.5, y: 0.5, over: false };
                // The cards come out of the pack, or on their own when it does not load.
                const pack = stage.querySelector(".tp-egg-pack");
                const started = performance.now();
                let opened = Infinity;
                let [last, frame, width, drag] = [started, 0, 0, null];
                let [at, grow, deal] = [0, 0, still ? 1 : 0]; // eased values
                let waited = 0; // seconds since the hand last moved

                function draw(time) {
                    const dt = Math.min(0.05, (time - last) / 1000);
                    last = time;
                    const { spot: goal, turned: flipped } = live.current;
                    const [W, H] = [stage.clientWidth, stage.clientHeight];

                    waited = pointer.over || flipped || drag ? 0 : waited + dt;
                    if (waited > 2.6 && !still && deal > 0.9) {
                        waited = 0;
                        live.current.show(goal + 1);
                    }

                    // Laid out at the size of a turned card, so that one stays sharp.
                    const big = 1.13;
                    const small = Math.min(H * 0.82 * (5 / 7), W * 0.47);
                    if (Math.round(small * big) !== width) {
                        width = Math.round(small * big);
                        stage.style.setProperty("--cw", `${width}px`);
                    }
                    const step = Math.min(small * 0.52, (W / 2 - small * 0.55) / 2);

                    const ease = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed));
                    at += (goal - (drag?.shift || 0) - at) * ease(drag ? 30 : 8);
                    grow += ((flipped ? 1 : 0) - grow) * ease(10);
                    if (opened === Infinity && !deal && pack.naturalWidth) {
                        opened = time;
                        pack.classList.add("tp-egg-tear");
                    }
                    if (time - opened > 750 || (opened === Infinity && time - started > 2500))
                        deal += (1 - deal) * ease(7);

                    cards.forEach((el, i) => {
                        // Places left (-) or right (+) of the front card
                        let away = (((i - at) % total) + total) % total;
                        if (away > total / 2) away -= total;
                        const far = Math.abs(away);
                        const near = Math.max(0, 1 - far);
                        const scale = (1 - far * 0.1 + near * grow * (big - 1)) / big;
                        const tilt = pointer.over ? near : 0;
                        el.style.transform =
                            `translate(-50%, -50%) translate(${away * step * deal}px, ${(far * far * H * 0.018 + (1 - deal) * H * 0.1).toFixed(2)}px)` +
                            ` rotate(${away * 7 * deal}deg) scale(${scale})` +
                            ` rotateY(${(pointer.x - 0.5) * 22 * tilt}deg) rotateX(${(0.5 - pointer.y) * 16 * tilt}deg)`;
                        el.style.opacity =
                            deal *
                            Math.max(0, Math.min(1, 2.6 - far)) *
                            (1 - grow * (1 - near) * 0.7);
                        el.style.zIndex = Math.round(100 - far * 20);
                    });
                    frame = requestAnimationFrame(draw);
                }
                frame = requestAnimationFrame(draw);

                const onDown = (e) => {
                    if (e.button !== 0) return;
                    const index = cards.indexOf(e.target.closest(".tp-egg-card"));
                    drag = { from: e.clientX, shift: 0, moved: false, index };
                };
                const onMove = (e) => {
                    const box = stage.getBoundingClientRect();
                    pointer.over = stage.contains(e.target);
                    pointer.x = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
                    pointer.y = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
                    stage.style.setProperty("--px", `${pointer.x * 100}%`);
                    stage.style.setProperty("--py", `${pointer.y * 100}%`);
                    if (!drag) return;
                    const by = e.clientX - drag.from;
                    if (Math.abs(by) > 5) drag.moved = true;
                    if (drag.moved && !live.current.turned) drag.shift = by / (box.width * 0.24);
                };
                const onUp = () => {
                    if (!drag) return;
                    const { moved, shift, index } = drag;
                    drag = null;
                    if (!moved) live.current.tap(index);
                    else if (Math.abs(shift) > 0.25) {
                        // A short flick is enough for the next card.
                        const by = Math.sign(shift) * Math.max(1, Math.round(Math.abs(shift)));
                        live.current.show(live.current.spot - by);
                    }
                };
                const onKeyDown = (e) => {
                    if (e.key === "Escape") {
                        // Card, then pack, then panel
                        e.stopPropagation();
                        if (live.current.turned) live.current.setTurned(false);
                        else live.current.onClose();
                    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        e.stopPropagation();
                        waited = 0;
                        live.current.show(live.current.spot + (e.key === "ArrowLeft" ? -1 : 1));
                    }
                };
                stage.addEventListener("pointerdown", onDown);
                window.addEventListener("pointermove", onMove);
                window.addEventListener("pointerup", onUp);
                window.addEventListener("keydown", onKeyDown, true);
                return () => {
                    cancelAnimationFrame(frame);
                    stage.removeEventListener("pointerdown", onDown);
                    window.removeEventListener("pointermove", onMove);
                    window.removeEventListener("pointerup", onUp);
                    window.removeEventListener("keydown", onKeyDown, true);
                };
            }, []);

            // Without the image, the card keeps a plain face with the V0 mark.
            const image = (path, className) =>
                h("img", {
                    className,
                    src: `${V0_URL}rwiw-02/${path}`,
                    alt: "",
                    draggable: false,
                    referrerPolicy: "no-referrer",
                    onError: (e) => (e.currentTarget.style.display = "none"),
                });

            return h(
                "div",
                { className: "tp-egg", dir: "ltr" },
                h(
                    "div",
                    { className: "tp-egg-top", onMouseDown: onDragStart },
                    svgNode(ICONS.v0),
                    "V0 Visualizer",
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-icon-btn",
                            "aria-label": t("close"),
                            onClick: onClose,
                        },
                        svgNode(ICONS.close)
                    )
                ),
                h(
                    "div",
                    { className: "tp-egg-head" },
                    h(
                        "div",
                        { key: `name-${front}`, className: "tp-egg-swap" },
                        h("div", { className: "tp-egg-name" }, card.name),
                        h("div", { className: "tp-egg-kind" }, `${card.rarity}, ${card.print}`)
                    ),
                    h(
                        "span",
                        { key: `number-${front}`, className: "tp-egg-number tp-egg-swap" },
                        card.number
                    )
                ),
                h(
                    "div",
                    { className: "tp-egg-stage", ref: stageRef },
                    ...V0_CARDS.map(({ id, name }, i) =>
                        h(
                            "button",
                            {
                                key: id,
                                type: "button",
                                className: `tp-egg-card${i === front ? " tp-egg-front" : ""}${i === front && turned ? " tp-egg-turned" : ""}`,
                                "aria-label": name,
                                tabIndex: i === front ? 0 : -1,
                                // The pointer is handled by the stage, this is the keyboard.
                                onClick: (e) => {
                                    if (e.detail === 0) tap(i);
                                },
                            },
                            h(
                                "span",
                                { className: "tp-egg-turn" },
                                h(
                                    "span",
                                    { className: "tp-egg-face" },
                                    svgNode(ICONS.v0),
                                    image(`metadata/preview/rwiw-${id}-thumb.webp`),
                                    i === front ? image(`metadata/preview/rwiw-${id}.webp`) : null,
                                    h("span", { className: "tp-egg-shine" })
                                ),
                                h(
                                    "span",
                                    { className: "tp-egg-face tp-egg-back" },
                                    svgNode(ICONS.v0),
                                    i === front ? image(`backs/rwiw-${id}.webp`) : null,
                                    h("span", { className: "tp-egg-shine" })
                                )
                            )
                        )
                    ),
                    image("pack/standard-garnet.webp", "tp-egg-pack")
                ),
                h(
                    "div",
                    { className: "tp-egg-pips" },
                    ...V0_CARDS.map(({ id, name }, i) =>
                        h("button", {
                            key: id,
                            type: "button",
                            title: name,
                            "aria-label": name,
                            "aria-current": i === front ? "true" : undefined,
                            onClick: () => goTo(i),
                        })
                    )
                ),
                h(
                    "div",
                    { className: "tp-egg-dock" },
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-egg-link",
                            onClick: () =>
                                window.open(
                                    `${V0_URL}#collections`,
                                    "_blank",
                                    "noopener,noreferrer"
                                ),
                        },
                        "Open V0 Visualizer",
                        svgNode(ICONS.open)
                    )
                )
            );
        }

        function Switch({ on, title, desc, onChange }) {
            return h(
                "button",
                {
                    type: "button",
                    className: "tp-setting",
                    role: "switch",
                    "aria-checked": on,
                    "aria-description": desc,
                    onClick: () => onChange(!on),
                },
                h(
                    "span",
                    { className: "tp-toggle-title" },
                    title,
                    h(Info, { text: desc, inButton: true })
                ),
                h("span", { className: `tp-switch${on ? " tp-switch-on" : ""}` })
            );
        }

        // The first option has a row of its own, the others share two columns.
        function Select({ label, value, options, onChange }) {
            const [open, setOpen] = useState(false);
            const rootRef = useRef(null);
            const buttonRef = useRef(null);
            const items = () => Array.from(rootRef.current.querySelectorAll('[role="option"]'));

            useEffect(() => {
                if (!open) return;
                const chosen = rootRef.current.querySelector('[aria-selected="true"]');
                chosen?.focus({ preventScroll: true });
                rootRef.current.lastElementChild.scrollIntoView({ block: "nearest" });
                const onDown = (e) => {
                    if (!rootRef.current.contains(e.target)) setOpen(false);
                };
                window.addEventListener("mousedown", onDown, true);
                return () => window.removeEventListener("mousedown", onDown, true);
            }, [open]);

            function close() {
                setOpen(false);
                buttonRef.current.focus({ preventScroll: true });
            }

            function onKeyDown(e) {
                if (!open) return;
                const all = items();
                const at = all.indexOf(document.activeElement);
                const to = {
                    ArrowDown: at === 0 ? 1 : at + 2,
                    ArrowUp: at <= 2 ? 0 : at - 2,
                    ArrowRight: at + 1,
                    ArrowLeft: at - 1,
                    Home: 0,
                    End: all.length - 1,
                }[e.key];
                if (e.key === "Tab") setOpen(false);
                if (to === undefined && e.key !== "Escape") return;
                e.preventDefault();
                e.stopPropagation(); // Escape must not close the panel too
                if (e.key === "Escape") close();
                else all[Math.max(0, Math.min(all.length - 1, to))].focus();
            }

            return h(
                "div",
                { className: `tp-select${open ? " tp-select-open" : ""}`, ref: rootRef, onKeyDown },
                h(
                    "button",
                    {
                        ref: buttonRef,
                        type: "button",
                        className: "tp-select-button",
                        "aria-haspopup": "listbox",
                        "aria-expanded": open,
                        "aria-label": label,
                        onClick: () => setOpen(!open),
                    },
                    options.find(([id]) => id === value)[1],
                    svgNode(ICONS.chevron)
                ),
                open
                    ? h(
                          "div",
                          { className: "tp-select-list", role: "listbox", "aria-label": label },
                          ...options.map(([id, name]) =>
                              h(
                                  "button",
                                  {
                                      key: id,
                                      type: "button",
                                      role: "option",
                                      lang: id || undefined,
                                      tabIndex: -1,
                                      "aria-selected": id === value,
                                      onClick: () => {
                                          close();
                                          if (id !== value) onChange(id);
                                      },
                                  },
                                  h("span", null, name),
                                  id === value ? svgNode(ICONS.check) : null
                              )
                          )
                      )
                    : null
            );
        }

        function shortcutKeys(value) {
            return value
                ? value.split(/\+(?=.)/).map((key) => key[0].toUpperCase() + key.slice(1))
                : [t("shortcutOff")];
        }

        function Keys({ keys, waiting }) {
            return h(
                "span",
                { className: `tp-keys${waiting ? " tp-keys-wait" : ""}`, dir: "ltr" },
                ...keys.map((key, i) => h("kbd", { key: i }, key))
            );
        }

        // The shortcuts, over the whole panel: by itself on the first start, and later
        // from the settings.
        // What is new since the version before, or everything when opened in the settings.
        function News({ from, alone, onDragStart }) {
            const buttonRef = useRef(null);
            useEffect(() => {
                buttonRef.current.focus({ preventScroll: true, focusVisible: false });
            }, []);
            const list = from ? changesSince(from.version) : CHANGELOG;
            return h(
                "div",
                { className: "tp-guide tp-news", role: "dialog", "aria-label": t("newsTitle") },
                h(
                    "div",
                    { className: "tp-news-head", onMouseDown: onDragStart },
                    h("span", { className: "tp-guide-mark" }, svgNode(ICONS.logoLarge)),
                    h(
                        "div",
                        null,
                        h("div", { className: "tp-guide-title" }, t("newsTitle")),
                        h(
                            "div",
                            { className: "tp-guide-text" },
                            from?.exact
                                ? t("newsUpdated", { from: from.version, version: VERSION })
                                : t("versionRow", { version: VERSION })
                        )
                    )
                ),
                h(
                    "div",
                    { className: "tp-news-body", tabIndex: 0, "aria-label": t("newsDesc") },
                    ...list.map(({ version, date, items }) =>
                        h(
                            "section",
                            { key: version },
                            h(
                                "h3",
                                null,
                                version,
                                h("small", null, formatDay(new Date(`${date}T12:00:00`)))
                            ),
                            h(
                                "ul",
                                null,
                                ...items.map(([icon, key]) => {
                                    const [title, text] = t(key).split("|");
                                    return h(
                                        "li",
                                        { key },
                                        svgNode(ICONS[icon]),
                                        h("div", null, h("b", null, title), h("p", null, text))
                                    );
                                })
                            )
                        )
                    )
                ),
                h(
                    "div",
                    { className: "tp-guide-end" },
                    h(
                        "button",
                        {
                            ref: buttonRef,
                            type: "button",
                            className: "tp-btn tp-btn-danger",
                            onClick: () => (alone ? closeOverlay() : updateOverlay({ news: null })),
                        },
                        t("close")
                    )
                )
            );
        }

        function Guide({ first, prefs, onDragStart, fitContent }) {
            const buttonRef = useRef(null);
            const bodyRef = useRef(null);
            // On the first start every shortcut is in sight without scrolling. Later the
            // panel keeps the size it has.
            React.useLayoutEffect(() => (first ? fitContent(bodyRef.current, 420) : undefined), []);
            useEffect(() => {
                buttonRef.current.focus({ preventScroll: true, focusVisible: false });
            }, []);
            const rows = [
                [shortcutKeys(prefs.shortcut), t("shortcutDesc")],
                [shortcutKeys(prefs.shortcutAdd), t("keyAdd")],
                [shortcutKeys(prefs.shortcutPower), t("powerPlaceholder")],
                [[t("keySpace")], t("keyTick")],
                [["P"], t("keyLock")],
                [["O"], t("keyOpen")],
                [["Esc"], t("keyClose")],
                [[t("keyRightClick")], t("keyMenu")],
                // The first start only shows what fits.
                ...(first
                    ? []
                    : [
                          [["A"], t("ticksMenu")],
                          [["M"], t("keyMove")],
                          [["Ctrl", "Z"], t("undo")],
                          [["Ctrl", "A"], t("keyAll")],
                          [["↑", "↓"], t("keyMoveRow")],
                          [["Enter"], t("keySave")],
                          [["/"], t("keySearch")],
                          [["Backspace"], t("back")],
                          [["1", "…", "6"], t("keyTabs")],
                      ]),
            ];
            function done() {
                updateOverlay({ guide: null });
                if (first) openPanelForCurrentTrack();
            }
            return h(
                "div",
                {
                    className: `tp-guide${first ? "" : " tp-guide-again"}`,
                    role: "dialog",
                    "aria-label": t("keysAll"),
                },
                h(
                    "div",
                    { ref: bodyRef, className: "tp-guide-body", onMouseDown: onDragStart },
                    h("span", { className: "tp-guide-mark" }, svgNode(ICONS.logoLarge)),
                    h("div", { className: "tp-guide-title" }, first ? t("appName") : t("keysAll")),
                    first ? h("div", { className: "tp-guide-text" }, t("guideText")) : null,
                    h(
                        "div",
                        { className: "tp-guide-rows" },
                        ...rows.map(([keys, text], i) =>
                            h(
                                "div",
                                { key: i, style: { "--n": i } },
                                h("span", null, text),
                                h(Keys, { keys })
                            )
                        )
                    ),
                    first ? h("div", { className: "tp-guide-note" }, t("guideLater")) : null
                ),
                h(
                    "div",
                    { className: "tp-guide-end" },
                    h(
                        "button",
                        {
                            ref: buttonRef,
                            type: "button",
                            className: "tp-btn tp-btn-danger",
                            onClick: done,
                        },
                        first ? t("guideStart") : t("close")
                    )
                )
            );
        }

        function ShortcutSetting({ pref, label, desc, value }) {
            const [listening, setListening] = useState(false);
            function onKeyDown(e) {
                if (!listening) return;
                if (e.key === "Tab") return;
                e.preventDefault();
                e.stopPropagation();
                const shortcut = e.key === "Backspace" ? "" : shortcutOf(e.nativeEvent);
                if (e.key !== "Escape") {
                    if (shortcut === null) return; // wait for a usable key
                    // One key does one thing.
                    const freed = SHORTCUT_PREFS.filter((name) => userPrefs[name] === shortcut);
                    updatePrefs({
                        ...Object.fromEntries(freed.map((name) => [name, ""])),
                        [pref]: shortcut,
                    });
                }
                setListening(false);
            }

            return h(
                "button",
                {
                    type: "button",
                    className: "tp-setting",
                    onClick: (e) => {
                        e.currentTarget.focus();
                        setListening(!listening);
                    },
                    "aria-description": desc,
                    onKeyDown,
                    onBlur: () => setListening(false),
                },
                h(
                    "span",
                    null,
                    h(
                        "span",
                        { className: "tp-toggle-title" },
                        label,
                        h(Info, { text: desc, inButton: true })
                    ),
                    listening ? h("span", { className: "tp-toggle-desc" }, t("shortcutHint")) : null
                ),
                h(Keys, { keys: listening ? ["…"] : shortcutKeys(value), waiting: listening })
            );
        }

        function IndexCard({ refreshing, onRescan }) {
            const [size, setSize] = useState(null); // bytes
            const [asking, setAsking] = useState(false);
            const [cleared, setCleared] = useState(0);
            const locale = activeLocaleTag || "en";
            const { playlists, checkedAt } = playlistIndex;

            useEffect(() => {
                if (refreshing) return;
                let alive = true;
                indexStore.size().then((bytes) => alive && setSize(bytes));
                return () => {
                    alive = false;
                };
            }, [refreshing, cleared]);

            const songs = React.useMemo(() => {
                const uris = new Set();
                for (const { tracksById } of playlists.values())
                    for (const list of tracksById.values())
                        for (const { uri } of list) uris.add(uri);
                return uris.size;
            }, [refreshing, cleared, size]);

            const number = (value, options) =>
                new Intl.NumberFormat(locale, { maximumFractionDigits: 1, ...options }).format(
                    value
                );
            const unit = size >= 1e6 ? ["megabyte", 1e6] : ["kilobyte", 1e3];
            const minutes = Math.round((Date.now() - checkedAt) / 60000);
            const ago = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
            async function clear() {
                setAsking(false);
                await playlistIndex.clear();
                setCleared((n) => n + 1);
                Spicetify.showNotification(t("indexCleared"));
            }

            const tiles = [
                [number(playlists.size), t("statPlaylists")],
                [number(songs), t("statSongs")],
                [
                    size === null ? "…" : number(size / unit[1], { style: "unit", unit: unit[0] }),
                    t("statSize"),
                ],
            ];
            const state =
                playlists.size === 0
                    ? t("indexEmpty")
                    : checkedAt
                      ? t("indexChecked", {
                            time:
                                minutes < 60
                                    ? ago.format(-minutes, "minute")
                                    : ago.format(-Math.round(minutes / 60), "hour"),
                        })
                      : null;

            return h(
                "div",
                { className: "tp-index" },
                h(
                    "div",
                    {
                        className: `tp-tiles${tiles.some(([value]) => String(value).length > 6) ? " tp-tiles-long" : ""}`,
                    },
                    ...tiles.map(([value, label]) =>
                        h("div", { key: label }, h("b", null, value), label)
                    )
                ),
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-setting tp-index-scan",
                        disabled: refreshing,
                        onClick: onRescan,
                    },
                    h(
                        "span",
                        { className: "tp-toggle-title" },
                        refreshing ? t("refreshing") : t("rescanNow")
                    ),
                    h("span", { className: "tp-index-state" }, state),
                    svgNode(refreshing ? ICONS.spinner : ICONS.refresh)
                ),
                asking
                    ? h(
                          "div",
                          { className: "tp-setting tp-index-ask" },
                          h("span", null, t("indexAsk")),
                          h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-btn tp-btn-ghost tp-btn-xs",
                                  onClick: () => setAsking(false),
                              },
                              t("no")
                          ),
                          h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-btn tp-btn-danger tp-btn-xs",
                                  autoFocus: true,
                                  onClick: clear,
                              },
                              t("indexClear")
                          )
                      )
                    : h(
                          "button",
                          {
                              type: "button",
                              className: "tp-setting tp-index-clear",
                              disabled: refreshing || playlists.size === 0,
                              onClick: () => setAsking(true),
                          },
                          h("span", { className: "tp-toggle-title" }, t("indexClearRow")),
                          svgNode(ICONS.trash)
                      )
            );
        }


        // Counts up from zero.
        function CountUp({ value, delay = 0, time = 900 }) {
            const [shown, setShown] = useState(() => (isStill() ? value : 0));
            useEffect(() => {
                if (isStill()) return;
                let frame;
                const start = performance.now() + delay;
                const step = (now) => {
                    const at = Math.max(0, Math.min(1, (now - start) / time));
                    setShown(Math.round(value * (1 - (1 - at) ** 2)));
                    if (at < 1) frame = requestAnimationFrame(step);
                };
                frame = requestAnimationFrame(step);
                return () => cancelAnimationFrame(frame);
            }, [value]);
            return new Intl.NumberFormat(activeLocaleTag || "en").format(shown);
        }

        // The total in large, with what it is made of beside it.
        function StatsHero({ data, delay, time }) {
            const parts = [
                [data.songs, t("statSongsRemoved")],
                [data.copies, t("statCopies")],
                [Object.keys(data.playlists).length, t("statLists")],
            ];
            const number = (value) => new Intl.NumberFormat(activeLocaleTag || "en").format(value);
            return h(
                "div",
                { className: "tp-hero" },
                h(
                    "div",
                    { className: `tp-hero-total${data.total > 9999 ? " tp-hero-long" : ""}` },
                    h("b", null, h(CountUp, { value: data.total, delay, time })),
                    data.label || t("statsTotal")
                ),
                h(
                    "div",
                    { className: "tp-hero-parts" },
                    ...parts.map(([value, label], i) =>
                        h(
                            "span",
                            { key: label, style: { "--n": i } },
                            label,
                            h("b", null, number(value))
                        )
                    )
                )
            );
        }

        const topPlaces = (data, count) =>
            Object.entries(data.playlists)
                .sort(([, a], [, b]) => b.count - a.count)
                .slice(0, count);

        // A playlist as a strip, like everywhere else. The lit part compares it to the first.
        function RankStrip({ id, place, most, order }) {
            const pl = playlistIndex.playlists.get(id);
            const isLiked = id === LIKED_KEY;
            const lit = Math.max(1, Math.round((20 * place.count) / most));
            return h(
                "div",
                {
                    className: "tps-strip tp-rank",
                    "aria-disabled": true,
                    style: { "--row": order },
                },
                h(Artwork, {
                    className: `tps-art${isLiked ? " tp-top-liked" : ""}`,
                    imageUrl: pl?.imageUrl,
                    icon: isLiked ? ICONS.heart : ICONS.playlist,
                    open: openProps(id),
                }),
                h(
                    "span",
                    { className: "tps-line" },
                    h("span", null, isLiked ? t("likedSongs") : pl?.name || place.name),
                    h("span", { className: "tps-spot" }, place.count)
                ),
                h(
                    "span",
                    { className: "tps-blocks", "aria-hidden": true },
                    ...Array.from({ length: 20 }, (_, i) =>
                        h("span", {
                            key: i,
                            className: `tps-block${i < lit ? " tps-lit" : ""}`,
                            style: { "--n": order * 4 + i },
                        })
                    )
                )
            );
        }

        // What was cleared on some days, as far as the history still knows. Same shape
        // as the statistics. isDay: (key) => boolean
        function clearedOn(isDay) {
            const sum = { total: 0, songs: 0, copies: 0, playlists: {} };
            const add = (key, name, count) => {
                sum.total += count;
                sum.playlists[key] = { name, count: (sum.playlists[key]?.count || 0) + count };
            };
            for (const entry of loadHistory()) {
                if (entry.restored || !isDay(dayKey(entry.timestamp))) continue;
                const before = sum.total;
                if (entry.removedFromLiked && !entry.likedRestored) {
                    add(LIKED_KEY, "", entry.likedCounted || 1);
                }
                for (const pl of entry.removedFromPlaylists) {
                    if (!pl.restored && !pl.pending)
                        add(pl.uri, pl.name, pl.counted || pl.count || 1);
                }
                if (sum.total === before) continue;
                if (entry.track?.uri || entry.track?.uris) sum.songs += urisOf(entry.track).length;
                else sum.copies += sum.total - before;
            }
            return sum;
        }

        // count days from the first on, with how much was cleared on each
        function daysFrom(first, count, data) {
            return Array.from({ length: count }, (_, i) => {
                const date = new Date(first);
                date.setDate(date.getDate() + i);
                const time = date.getTime();
                return { time, count: data.days[dayKey(time)] || 0 };
            });
        }

        const lastWeeks = (data) =>
            daysFrom(new Date().setHours(12, 0, 0, 0) - 34 * DAY_MS, 35, data);

        // One block per day, seven in a row. With onPick the days are buttons.
        function HeatMap({ days, picked, onPick }) {
            const date = new Intl.DateTimeFormat(activeLocaleTag || "en", { dateStyle: "medium" });
            const most = Math.max(1, ...days.map((day) => day.count));
            return h(
                "div",
                { className: "tp-days" },
                ...days.map(({ time, count }, i) => {
                    const label = `${date.format(time)}: ${count}`;
                    return h(onPick ? "button" : "span", {
                        key: time,
                        title: label,
                        ...(onPick && {
                            type: "button",
                            "aria-label": label,
                            "aria-pressed": picked === time,
                            // Tab stops only where there is something to read.
                            tabIndex: count > 0 ? 0 : -1,
                            onClick: () => onPick(picked === time ? null : time),
                        }),
                        className: count > 0 ? "tp-day-on" : "",
                        style: {
                            "--n": i,
                            "--much": `${Math.round(35 + (65 * count) / most)}%`,
                        },
                    });
                })
            );
        }

        function StatsView({ onDragStart }) {
            const data = React.useMemo(() => stats.load(), []);
            const [picked, setPicked] = useState(null); // the time of a day
            const locale = activeLocaleTag || "en";
            const date = (time, options) => new Intl.DateTimeFormat(locale, options).format(time);
            const day = picked && dayKey(picked);
            const dayCount = data.days[day] || 0;
            const top = React.useMemo(
                () =>
                    day
                        ? topPlaces(
                              clearedOn((key) => key === day),
                              Infinity
                          )
                        : topPlaces(data, 10),
                [day]
            );
            const known = top.reduce((sum, [, place]) => sum + place.count, 0);

            return h(
                "div",
                { className: "tp-main tp-stats" },
                h(Header, {
                    title: t("tabStats"),
                    subtitle:
                        data.total > 0
                            ? t("statsSince", { date: date(data.since, { dateStyle: "long" }) })
                            : null,
                    info: t("statsInfo"),
                    onDragStart,
                }),
                h(
                    "div",
                    { className: "tp-scroll" },
                    data.total === 0
                        ? h(EmptyState, { icon: ICONS.stats, text: t("statsEmpty") })
                        : h(
                              React.Fragment,
                              null,
                              h(StatsHero, { data }),
                              h("div", { className: "tp-section-label" }, t("statsDays")),
                              h(HeatMap, { days: lastWeeks(data), picked, onPick: setPicked }),
                              h(
                                  "div",
                                  { className: "tp-section-label tp-top-label", role: "status" },
                                  h(
                                      "span",
                                      null,
                                      day ? date(picked, { dateStyle: "long" }) : t("statsTop")
                                  ),
                                  day ? h("b", null, dayCount) : null,
                                  day
                                      ? h(
                                            "button",
                                            {
                                                type: "button",
                                                className: "tp-icon-btn",
                                                title: t("back"),
                                                "aria-label": t("back"),
                                                onClick: () => setPicked(null),
                                            },
                                            svgNode(ICONS.close)
                                        )
                                      : null
                              ),
                              h(
                                  "div",
                                  { key: day || "all", className: "tp-top-list" },
                                  day && dayCount === 0
                                      ? h("div", { className: "tp-top-note" }, t("dayEmpty"))
                                      : null,
                                  ...top.map(([key, place], order) =>
                                      h(RankStrip, {
                                          key,
                                          id: key,
                                          place,
                                          most: top[0][1].count,
                                          order,
                                      })
                                  ),
                                  day && dayCount > known
                                      ? h(
                                            "div",
                                            { className: "tp-top-note" },
                                            t("dayForgotten", { count: dayCount - known })
                                        )
                                      : null
                              )
                          )
                ),
                data.total > 0
                    ? h(
                          Footer,
                          { slim: true },
                          h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-btn tp-btn-ghost tp-btn-xs tp-ask-support",
                                  onClick: () => updateOverlay({ support: "asked" }),
                              },
                              svgNode(ICONS.support),
                              t("supportLike")
                          )
                      )
                    : null
            );
        }

        // The week before this one, or null when nothing was cleared in it.
        function lastWeekRecap() {
            const days = daysFrom(weekStart(Date.now(), -1), 7, stats.load());
            const keys = new Set(days.map(({ time }) => dayKey(time)));
            const sum = clearedOn((key) => keys.has(key));
            return sum.total > 0 ? { ...sum, label: t("statsLastWeek"), week: days } : null;
        }

        function SupportScreen({ onDragStart }) {
            // The weekly visit looks back at last week, everything else at all of it.
            const data = React.useMemo(
                () => (overlayState.support === "weekly" && lastWeekRecap()) || stats.load(),
                []
            );
            const locale = activeLocaleTag || "en";
            const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
            const span = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
            const rootRef = useRef(null);
            useEffect(() => {
                rootRef.current.focus({ preventScroll: true });
            }, []);
            const top = topPlaces(data, 3);

            function later() {
                // Only a screen that came uninvited counts as turned down.
                if (overlayState.support === "moment") supportNote.close();
                updateOverlay({ support: null });
            }

            function give() {
                supportNote.save({ ...supportNote.load(), over: true });
                openPage(SUPPORT_URL);
                updateOverlay({ support: null });
            }

            return h(
                "div",
                {
                    ref: rootRef,
                    className: "tp-guide tp-give",
                    role: "dialog",
                    "aria-label": t("supportProject"),
                    tabIndex: -1,
                    onKeyDown: (e) => {
                        if (e.key !== "Escape") return;
                        e.stopPropagation();
                        later();
                    },
                },
                h(
                    "div",
                    { className: "tp-give-bar", onMouseDown: onDragStart },
                    h("span", { className: "tps-mark" }, svgNode(ICONS.logoLarge)),
                    data.week
                        ? h(
                              "span",
                              { className: "tp-give-span" },
                              span.formatRange(data.week[0].time, data.week[6].time)
                          )
                        : null,
                    h(
                        "button",
                        { type: "button", className: "tp-btn tp-btn-ghost", onClick: later },
                        t("supportLater")
                    )
                ),
                h(
                    "div",
                    { className: "tp-give-body" },
                    h(StatsHero, { data, delay: 250, time: 1500 }),
                    h(
                        "div",
                        { className: `tp-give-heat${data.week ? " tp-give-week" : ""}` },
                        h(HeatMap, { days: data.week || lastWeeks(data) }),
                        data.week
                            ? h(
                                  "div",
                                  { className: "tp-give-names", "aria-hidden": true },
                                  ...data.week.map(({ time }) =>
                                      h("span", { key: time }, weekday.format(time))
                                  )
                              )
                            : null
                    ),
                    h(
                        "div",
                        { className: "tp-give-top" },
                        ...top.map(([key, place], order) =>
                            h(RankStrip, { key, id: key, place, most: top[0][1].count, order })
                        )
                    )
                ),
                h(
                    "div",
                    { className: "tp-give-ask" },
                    h("div", { className: "tp-give-title" }, t("supportTitle")),
                    h("div", { className: "tp-give-text" }, t("supportPitch"))
                ),
                h(
                    "div",
                    { className: "tp-give-dock" },
                    h(
                        "div",
                        { className: "tp-give-slot" },
                        h(
                            "button",
                            { type: "button", className: "tp-give-go", onClick: give },
                            svgNode(ICONS.support),
                            h(
                                "span",
                                { className: "tp-give-word" },
                                h("span", null, t("supportShort"))
                            )
                        )
                    )
                )
            );
        }

        // The app icon of each project, drawn from its own logo.
        const PROJECTS = [
            {
                name: "V0 Visualizer",
                desc: "projectV0",
                url: V0_URL,
                logo: `<svg viewBox="0 0 192 192"><defs><linearGradient id="tp-v0-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#74a291"/><stop offset=".5" stop-color="#1f5342"/><stop offset="1" stop-color="#14382c"/></linearGradient></defs><rect width="192" height="192" rx="44" fill="url(#tp-v0-tile)"/><svg x="47" y="60" width="98" height="72" viewBox="26.1 52.4 204.0 151.3"><path d="${V0_PATH}" fill="#f3eee4"/></svg></svg>`,
            },
            {
                name: "Modern Waveform",
                desc: "projectWaveform",
                url: "https://github.com/V0-Visualizer/modern-waveform",
                logo: `<svg viewBox="0 0 144 144"><rect width="144" height="144" rx="33" fill="#2538d9"/>${[
                    18, 34, 26, 46, 66, 80, 58, 72, 40, 20, 34, 60, 74, 50, 30, 16,
                ]
                    .map(
                        (v, i) =>
                            `<rect x="${25 + i * 6}" y="${72 - v / 2}" width="3.4" height="${v}" fill="${i < 9 ? "#ffefd9" : "#14218f"}"/>`
                    )
                    .join("")}</svg>`,
            },
            {
                name: "Observer",
                desc: "projectObserver",
                url: "https://observer.hasanjws.com/",
                logo: `<svg viewBox="0 0 128 128"><defs><linearGradient id="tp-obs-tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a30"/><stop offset="1" stop-color="#121215"/></linearGradient><linearGradient id="tp-obs-ring" x1="96" y1="30" x2="34" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffc24a"/><stop offset=".55" stop-color="#ff8a24"/><stop offset="1" stop-color="#ff5a1f"/></linearGradient></defs><rect width="128" height="128" rx="30" fill="url(#tp-obs-tile)"/><circle cx="64" cy="64" r="29" fill="none" stroke="url(#tp-obs-ring)" stroke-width="14" stroke-linecap="round" stroke-dasharray="142.126 182.212" transform="rotate(-5.4 64 64)"/><circle cx="71.5" cy="56.5" r="10.5" fill="#fff4e6"/></svg>`,
            },
        ];

        function VersionSection({ prefs }) {
            const update = useUpdate();
            const [checking, setChecking] = useState(false);
            const [failed, setFailed] = useState(false);

            async function check() {
                setChecking(true);
                const answered = await updates.check({ force: true });
                setChecking(false);
                setFailed(!answered);
            }

            const waiting = update?.ready;
            const state = checking
                ? t("refreshing")
                : failed
                  ? t("updateFailed")
                  : update
                    ? t("updateSoon", { version: update.version })
                    : updates.load().checkedAt
                      ? t("updateNone")
                      : null;

            return h(
                "div",
                { className: "tp-version" },
                h("div", { className: "tp-section-label" }, t("updateSection")),
                waiting
                    ? h(
                          FROM_MARKETPLACE ? "div" : "button",
                          {
                              className: "tp-setting tp-update",
                              ...(!FROM_MARKETPLACE && {
                                  type: "button",
                                  onClick: openUpdate,
                              }),
                          },
                          h(
                              "span",
                              null,
                              h(
                                  "span",
                                  { className: "tp-toggle-title" },
                                  t("updateOut", { version: update.version })
                              ),
                              h(
                                  "span",
                                  { className: "tp-toggle-desc" },
                                  t(FROM_MARKETPLACE ? "updateRestart" : "updateGet", {
                                      version: VERSION,
                                  })
                              )
                          ),
                          svgNode(FROM_MARKETPLACE ? ICONS.refresh : ICONS.download)
                      )
                    : h(
                          "button",
                          {
                              type: "button",
                              className: "tp-setting",
                              title: t("updateLabel"),
                              disabled: checking,
                              onClick: check,
                          },
                          h(
                              "span",
                              { className: "tp-toggle-title" },
                              t("versionRow", { version: VERSION })
                          ),
                          h("span", { className: "tp-index-state", role: "status" }, state),
                          svgNode(checking ? ICONS.spinner : ICONS.refresh)
                      ),
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-setting",
                        onClick: () => updateOverlay({ news: { from: null, alone: false } }),
                    },
                    h(
                        "span",
                        null,
                        h("span", { className: "tp-toggle-title" }, t("newsTitle")),
                        h("span", { className: "tp-toggle-desc" }, t("newsDesc"))
                    ),
                    svgNode(ICONS.news)
                ),
                h(Switch, {
                    on: prefs.checkUpdates,
                    title: t("updateLabel"),
                    desc: t("updateDesc"),
                    onChange: (on) => {
                        updatePrefs({ checkUpdates: on });
                        updates.check();
                    },
                })
            );
        }

        function FeedbackSection() {
            const [draft, setDraft] = useState(feedbackDraft);
            const [opened, setOpened] = useState(false);
            const kinds = [
                ["problem", t("feedbackProblem"), t("feedbackProblemHint")],
                ["idea", t("feedbackIdea"), t("feedbackIdeaHint")],
            ];
            const hint = kinds.find(([kind]) => kind === draft.kind)[2];

            function change(patch) {
                feedbackDraft = { ...draft, ...patch };
                setDraft(feedbackDraft);
                setOpened(false);
            }

            return h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("feedbackSection")),
                h(
                    "div",
                    { className: "tp-feedback" },
                    h(
                        "div",
                        {
                            className: "tp-feedback-kinds",
                            role: "radiogroup",
                            "aria-label": t("feedbackSection"),
                        },
                        ...kinds.map(([kind, label]) =>
                            h(
                                "button",
                                {
                                    key: kind,
                                    type: "button",
                                    role: "radio",
                                    "aria-checked": draft.kind === kind,
                                    className: "tp-btn tp-btn-xs",
                                    onClick: () => change({ kind }),
                                },
                                label
                            )
                        )
                    ),
                    h("textarea", {
                        value: draft.text,
                        maxLength: FEEDBACK_MAX,
                        placeholder: hint,
                        "aria-label": hint,
                        onChange: (e) => change({ text: e.target.value }),
                    }),
                    h("p", null, t("feedbackAdds", { info: describeSetup() })),
                    h("p", null, t("feedbackNote")),
                    h(
                        "div",
                        { className: "tp-feedback-end" },
                        h("p", { role: "status" }, opened ? t("feedbackOpened") : null),
                        h(
                            "button",
                            {
                                type: "button",
                                className: "tp-btn tp-btn-danger tp-btn-xs",
                                disabled: !draft.text.trim(),
                                onClick: () => {
                                    openPage(feedbackUrl(draft));
                                    setOpened(true);
                                },
                            },
                            t("feedbackSend"),
                            svgNode(ICONS.out)
                        )
                    )
                )
            );
        }

        function AboutSection() {
            const link = (label, url) =>
                h(
                    "button",
                    {
                        type: "button",
                        className: "tp-btn tp-btn-ghost tp-btn-xs",
                        onClick: () => openPage(url),
                    },
                    label
                );
            return h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("aboutSection")),
                h(
                    "div",
                    { className: "tp-about" },
                    h("span", { className: "tp-about-mark" }, svgNode(ICONS.logo)),
                    h(
                        "div",
                        null,
                        h("b", null, t("appName"), h("small", null, VERSION)),
                        h("p", null, t("aboutDesc")),
                        h(
                            "div",
                            { className: "tp-about-links" },
                            link("GitHub", REPO_URL)
                        )
                    )
                )
            );
        }

        function ProjectsSection() {
            return h(
                "div",
                null,
                h("div", { className: "tp-section-label" }, t("projectsSection")),
                ...PROJECTS.map(({ name, desc, url, logo }) =>
                    h(
                        "button",
                        {
                            key: name,
                            type: "button",
                            className: "tp-setting tp-project",
                            onClick: () => openPage(url),
                        },
                        h("span", {
                            className: "tp-project-logo",
                            "aria-hidden": true,
                            dangerouslySetInnerHTML: { __html: logo },
                        }),
                        h(
                            "span",
                            { className: "tp-project-text" },
                            h("span", { className: "tp-toggle-title" }, name),
                            h("span", { className: "tp-toggle-desc" }, t(desc))
                        ),
                        svgNode(ICONS.out)
                    )
                )
            );
        }

        function SettingsView({ skin, prefs, refreshing, onRescan, onPlayEgg, onDragStart }) {
            const sample = Array.from(playlistIndex.playlists.values()).find((pl) => pl.imageUrl);
            // An update comes first. It stays in its place while the settings are open.
            const [versionFirst] = useState(() => Boolean(updates.available()?.ready));

            return h(
                "div",
                { className: "tp-main" },
                h(Header, {
                    title: t("tabSettings"),
                    onDragStart,
                }),
                h(
                    "div",
                    { className: "tp-settings-body" },
                    versionFirst ? h(VersionSection, { prefs }) : null,
                    h(
                        "div",
                        null,
                        h("div", { className: "tp-section-label" }, t("accentSection")),
                        h(
                            "div",
                            {
                                className: "tp-accents",
                                role: "radiogroup",
                                "aria-label": t("accentSection"),
                            },
                            ...ACCENTS.map(({ id, bright, swatch, tokens }, i) => {
                                const name = t("accentNames").split("|")[i];
                                const on = id === prefs.accent;
                                return h(
                                    "button",
                                    {
                                        key: id,
                                        type: "button",
                                        role: "radio",
                                        "aria-checked": on,
                                        "aria-label": name,
                                        title: name,
                                        className: "tp-accent",
                                        style: {
                                            "--swatch": swatch || bright,
                                            "--swatch-ink": tokens?.ink || "#f8e9d8",
                                        },
                                        onClick: () => updatePrefs({ accent: id }),
                                    },
                                    on ? svgNode(ICONS.check) : null
                                );
                            })
                        )
                    ),
                    h(
                        "div",
                        null,
                        h("div", { className: "tp-section-label" }, t("languageSection")),
                        h(Select, {
                            label: t("languageSection"),
                            value: prefs.language,
                            options: [["", t("languageAuto")], ...Object.entries(LANGUAGE_NAMES)],
                            onChange: (language) => updatePrefs({ language }),
                        })
                    ),
                    h(
                        "div",
                        null,
                        h("div", { className: "tp-section-label" }, t("badgeSection")),
                        h(Switch, {
                            on: prefs.includeLikedInCount,
                            title: t("includeLikedLabel"),
                            desc: t("includeLikedDesc"),
                            onChange: (on) => updatePrefs({ includeLikedInCount: on }),
                        }),
                        h(Switch, {
                            on: prefs.showRowCounts,
                            title: t("rowCountLabel"),
                            desc: t("rowCountDesc"),
                            onChange: (on) => updatePrefs({ showRowCounts: on }),
                        }),
                        h(Switch, {
                            on: prefs.showLockMark,
                            title: t("lockMarkLabel"),
                            desc: t("lockMarkDesc"),
                            onChange: (on) => updatePrefs({ showLockMark: on }),
                        })
                    ),
                    h(
                        "div",
                        null,
                        h("div", { className: "tp-section-label" }, t("controlsSection")),
                        h(ShortcutSetting, {
                            pref: "shortcut",
                            label: t("shortcutLabel"),
                            desc: t("shortcutDesc"),
                            value: prefs.shortcut,
                        }),
                        h(ShortcutSetting, {
                            pref: "shortcutAdd",
                            label: t("shortcutAddLabel"),
                            desc: t("shortcutAddDesc"),
                            value: prefs.shortcutAdd,
                        }),
                        h(ShortcutSetting, {
                            pref: "shortcutPower",
                            label: t("powerLabel"),
                            desc: t("powerDesc"),
                            value: prefs.shortcutPower,
                        }),
                        h(
                            "button",
                            {
                                type: "button",
                                className: "tp-setting tp-setting-link",
                                onClick: () => updateOverlay({ guide: "again" }),
                            },
                            h("span", { className: "tp-toggle-title" }, t("keysAll")),
                            svgNode(ICONS.chevron)
                        ),
                        h(Switch, {
                            on: prefs.skipAfterRemove,
                            title: t("skipLabel"),
                            desc: t("skipDesc"),
                            onChange: (on) => updatePrefs({ skipAfterRemove: on }),
                        })
                    ),
                    h(
                        "div",
                        null,
                        h("div", { className: "tp-section-label" }, t("tabCleanup")),
                        h(Switch, {
                            on: prefs.findVersions,
                            title: t("versionsLabel"),
                            desc: t("versionsDesc"),
                            onChange: (on) => updatePrefs({ findVersions: on }),
                        }),
                        ...["cleanShared", "cleanJoined"].map((pref) =>
                            h(Switch, {
                                key: pref,
                                on: prefs[pref],
                                title: t(pref),
                                desc: `${t("tabCopies")}, ${t("kindCompare")}: ${t("cleanGone")}`,
                                onChange: (on) => updatePrefs({ [pref]: on }),
                            })
                        ),
                        h(Switch, {
                            on: prefs.sharedOff,
                            title: t("sharedOffLabel"),
                            desc: t("sharedOffDesc"),
                            onChange: (on) => updatePrefs({ sharedOff: on }),
                        })
                    ),
                    h(
                        "div",
                        null,
                        h("div", { className: "tp-section-label" }, t("indexSection")),
                        h(IndexCard, { refreshing, onRescan })
                    ),
                    h(
                        "div",
                        null,
                        h("div", { className: "tp-section-label" }, t("appearanceSection")),
                        h(
                            "div",
                            {
                                className: "tp-skin-grid",
                                role: "radiogroup",
                                "aria-label": t("appearanceSection"),
                            },
                            ...SKIN_OPTIONS.map((opt) =>
                                h(
                                    "button",
                                    {
                                        key: opt.id,
                                        type: "button",
                                        role: "radio",
                                        "aria-checked": skin === opt.id,
                                        title: t(opt.descKey),
                                        className: `tp-skin-card${opt.id === "slice" ? " tp-skin-card-wide" : ""}`,
                                        onClick: () => setSkin(opt.id),
                                    },
                                    opt.id === "slice"
                                        ? h(SlicePreview)
                                        : h(
                                              "span",
                                              { className: "tp-skin-stage", "aria-hidden": true },
                                              sample
                                                  ? h("img", {
                                                        className: "tp-skin-cover",
                                                        src: sample.imageUrl,
                                                        alt: "",
                                                    })
                                                  : null,
                                              h(
                                                  "span",
                                                  { className: `tp-skin-mini tp-skin-${opt.id}` },
                                                  h(
                                                      "span",
                                                      { className: "tp-row" },
                                                      h(
                                                          "span",
                                                          { className: "tp-row-label" },
                                                          sample?.name || t("likedSongs")
                                                      ),
                                                      h(
                                                          "span",
                                                          { className: "tp-check tp-check-on" },
                                                          svgNode(ICONS.check)
                                                      )
                                                  ),
                                                  h(
                                                      "span",
                                                      { className: "tp-footer" },
                                                      h(
                                                          "span",
                                                          { className: "tp-btn tp-btn-danger" },
                                                          t("removeCount", { count: 3 })
                                                      )
                                                  )
                                              )
                                          ),
                                    h("span", { className: "tp-skin-name" }, t(opt.labelKey))
                                )
                            )
                        )
                    ),
                    versionFirst ? null : h(VersionSection, { prefs }),
                    h(FeedbackSection),
                    h(ProjectsSection),
                    h(AboutSection)
                ),
                h(
                    Footer,
                    { slim: true },
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-btn tp-btn-ghost tp-btn-xs tp-play-egg",
                            onClick: onPlayEgg,
                        },
                        svgNode(ICONS.v0),
                        t("playEgg")
                    )
                )
            );
        }

        function RailButton({
            icon,
            label,
            active = false,
            marked = false,
            fresh = false,
            disabled = false,
            onClick,
            page,
        }) {
            return h(
                "button",
                {
                    type: "button",
                    "data-key": page,
                    className: `tp-side-btn${active ? " tp-side-btn-active" : ""}${marked ? " tp-has-update" : ""}${fresh ? " tp-update-btn" : ""}`,
                    "data-tooltip": label,
                    "aria-label": label,
                    "aria-current": active ? "page" : undefined,
                    disabled,
                    onClick,
                },
                svgNode(icon)
            );
        }

        function UnifiedWindow({ state, skin, prefs, interactingRef }) {
            const [refreshing, setRefreshing] = useState(false);
            const panelRef = useRef(null);
            const [egg, setEgg] = useState(false);
            const settings = useSettingsLabel();

            const slice = skin === "slice";

            const { size, pos, interacting, onDragStart, onResizeStart, onResetSize, fitContent } =
                useDraggableResizable({
                    storageKey: slice ? `${LAYOUT_STORAGE_KEY}_slice` : LAYOUT_STORAGE_KEY,
                    defaultSize: slice ? { width: 420, height: 590 } : { width: 384, height: 372 },
                    minSize: slice ? { width: 340, height: 330 } : { width: 320, height: 348 },
                    maxSize: { width: 720, height: Math.round(window.innerHeight * 0.86) },
                    interactingRef,
                });

            useEffect(() => {
                const panel = panelRef.current;
                if (!panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
            }, []);

            async function handleRescan() {
                if (refreshing) return;
                setRefreshing(true);
                try {
                    const target = state.purgeData
                        ? urisOf(state.purgeData.track)
                        : [Spicetify.Player.data?.item?.uri];
                    if (state.tab === "purge" && target.some(isTrackUri)) {
                        await startScanAndOpenPurge(target, { force: true, openIfEmpty: true });
                    } else {
                        await playlistIndex.sync({ force: true, concurrency: SCAN_CONCURRENCY });
                        Spicetify.showNotification(
                            t("rescanDone", { count: playlistIndex.playlists.size })
                        );
                    }
                } catch (err) {
                    console.error("[WhoAddedThis] Rescan failed:", err);
                    Spicetify.showNotification(t("scanError"), true);
                } finally {
                    setRefreshing(false);
                }
            }

            function handleSelectPurge() {
                if (state.tab === "purge" && state.purgeData) return;
                const currentUri = Spicetify.Player.data?.item?.uri;
                if (currentUri && isTrackUri(currentUri)) {
                    startScanAndOpenPurge(currentUri, { openIfEmpty: true });
                } else {
                    Spicetify.showNotification(t("noPlayingTrack"), true);
                }
            }

            const viewProps = { onDragStart };

            return h(
                "div",
                {
                    ref: panelRef,
                    className: `tp-panel tp-skin-${skin}${slice ? " tps" : ""}${interacting ? " tp-interacting" : ""}`,
                    role: "dialog",
                    "aria-label": t("appName"),
                    tabIndex: -1,
                    dir: "ltr",
                    style: {
                        left: `${pos.left}px`,
                        top: `${pos.top}px`,
                        width: `${size.width}px`,
                        height: `${size.height}px`,
                    },
                    onClick: (e) => e.stopPropagation(),
                },
                slice
                    ? h(SliceBar, {
                          tab: state.tab,
                          onSelectPurge: handleSelectPurge,
                          onLogoClick: () => setEgg(true),
                          onDragStart,
                      })
                    : h(
                          "div",
                          { className: "tp-sidebar" },
                          h(
                              "button",
                              {
                                  type: "button",
                                  className: "tp-brand",
                                  "aria-label": t("playEgg"),
                                  onClick: () => setEgg(true),
                              },
                              svgNode(ICONS.logo)
                          ),
                          h(RailButton, {
                              page: 1,
                              icon: ICONS.track,
                              label: t("tabPurge"),
                              active: state.tab === "purge",
                              onClick: handleSelectPurge,
                          }),
                          h(RailButton, {
                              page: 2,
                              icon: ICONS.library,
                              label: t("tabPlaylists"),
                              active: state.tab === "playlists",
                              onClick: () => updateOverlay({ tab: "playlists", playlist: null }),
                          }),
                          h(RailButton, {
                              page: 3,
                              icon: ICONS.copies,
                              label: t("tabCleanup"),
                              active: state.tab === "copies",
                              onClick: () => updateOverlay({ tab: "copies", kind: "copies", copiesOf: null }),
                          }),
                          h(RailButton, {
                              page: 4,
                              icon: ICONS.history,
                              label: t("tabHistory"),
                              active: state.tab === "history",
                              onClick: () => updateOverlay({ tab: "history" }),
                          }),
                          h(RailButton, {
                              page: 5,
                              icon: ICONS.stats,
                              label: t("tabStats"),
                              active: state.tab === "stats",
                              onClick: openStats,
                          }),
                          h(RailButton, {
                              page: 6,
                              icon: ICONS.settings,
                              label: settings.label,
                              marked: settings.marked,
                              active: state.tab === "settings",
                              onClick: () => updateOverlay({ tab: "settings" }),
                          }),
                          h("div", { className: "tp-sidebar-spacer" }),
                          settings.marked
                              ? h(RailButton, {
                                    icon: ICONS.download,
                                    label: settings.news,
                                    fresh: true,
                                    onClick: openUpdate,
                                })
                              : null,
                          h(RailButton, {
                              icon: refreshing ? ICONS.spinner : ICONS.refresh,
                              label: refreshing ? t("refreshing") : t("refresh"),
                              disabled: refreshing,
                              onClick: handleRescan,
                          }),
                          h(RailButton, {
                              icon: ICONS.skin,
                              label: `${t("appearanceSection")}: ${t(getNextSkinOption(skin).labelKey)}`,
                              onClick: cycleSkin,
                          }),
                          h(RailButton, {
                              icon: ICONS.support,
                              label: t("supportProject"),
                              onClick: () => openSupportPage(),
                          })
                      ),
                state.tab === "purge" && state.purgeData
                    ? h(slice ? SliceView : PurgeView, {
                          key: `${state.purgeData.track.uri}-${state.purgeData.refreshedAt}`,
                          purgeData: state.purgeData,
                          ...viewProps,
                      })
                    : state.tab === "ticks" && state.ticks
                      ? h(TicksView, {
                            key: state.ticks.openedAt,
                            ticks: state.ticks,
                            prefs,
                            refreshing,
                            ...viewProps,
                        })
                    : state.tab === "settings"
                      ? h(SettingsView, {
                            skin,
                            prefs,
                            refreshing,
                            onRescan: handleRescan,
                            onPlayEgg: () => setEgg(true),
                            ...viewProps,
                        })
                      : state.tab === "playlists"
                        ? playlistIndex.playlists.has(state.playlist)
                            ? h(TidyView, {
                                  key: state.playlist,
                                  kind: "playlist",
                                  only: state.playlist,
                                  prefs,
                                  slice,
                                  guards: prefs.protectedPlaylists,
                                  refreshing,
                                  ...viewProps,
                              })
                            : h(PlaylistsView, { prefs, refreshing, ...viewProps })
                        : state.tab === "copies"
                          ? h(state.kind === "copies" ? CopiesView : TidyView, {
                                key: state.kind,
                                kind: state.kind,
                                prefs,
                                slice,
                                only: state.copiesOf,
                                guards: prefs.protectedPlaylists,
                                refreshing,
                                ...viewProps,
                            })
                          : state.tab === "stats"
                            ? h(StatsView, viewProps)
                            : h(HistoryView, { undo: state.undo, ...viewProps }),
                state.news ? h(News, { ...state.news, onDragStart }) : null,
                state.guide
                    ? h(Guide, {
                          first: state.guide === "first",
                          prefs,
                          onDragStart,
                          fitContent,
                      })
                    : null,
                state.support ? h(SupportScreen, { onDragStart }) : null,
                ["n", "e", "s", "w", "ne", "se", "sw", "nw"].map((side) =>
                    h("div", {
                        key: side,
                        className: `tp-edge tp-edge-${side}`,
                        onMouseDown: (e) => onResizeStart(e, side),
                        onDoubleClick: onResetSize,
                    })
                ),
                egg ? h(EasterEgg, { onClose: () => setEgg(false), onDragStart }) : null
            );
        }

        const POWER_ROWS = 7; // of playlists and of songs

        // A search bar over Spotify: songs, playlists, and what the panel can do.
        // Enter opens, Ctrl+Enter adds.
        // The cover of the song drops into the cover of a playlist in the search bar.
        function dropInto(song, cover) {
            if (!song?.offsetWidth || !cover || isStill()) return;
            const [from, to] = [song, cover].map((el) => el.getBoundingClientRect());
            const piece = song.cloneNode();
            piece.className = "tp-power-drop";
            piece.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
            song.closest(".tp-power").append(piece);
            const x = to.left + to.width / 2 - from.left - from.width / 2;
            const y = to.top + to.height / 2 - from.top - from.height / 2;
            const flight = piece.animate(
                [
                    { transform: "none", easing: "cubic-bezier(0.3, 0, 0.6, 1)" },
                    { transform: `translate(${x}px, ${Math.min(0, y) - 22}px) scale(1.3)`, offset: 0.6 },
                    { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0.6 },
                ],
                { duration: 480, easing: "ease-in" }
            );
            const land = () => {
                piece.remove();
                cover.animate([{}, { transform: "scale(1.14, 0.88)" }, { transform: "none" }], 180);
            };
            flight.finished.then(land, () => piece.remove());
        }

        function PowerBar({ skin, prefs }) {
            const [query, setQuery] = useState("");
            const [active, setActive] = useState(null); // null: nothing chosen by hand
            const [, redraw] = useState(null);
            const [adding, setAdding] = useState(null); // the playlist that gets the song
            const [added, setAdded] = useState(() => new Set());
            const [playing, setPlaying] = useState(null); // the song, with its name
            const inputRef = useRef(null);
            const listRef = useRef(null);
            const barRef = useRef(null);
            const mountedRef = useRef(true);
            const uri = Spicetify.Player.data?.item?.uri;
            const song = isTrackUri(uri) ? uri : null;

            useEffect(() => {
                const before = document.activeElement;
                mountedRef.current = true;
                inputRef.current.focus();
                playlistIndex
                    .hydrate()
                    .then(() => playlistIndex.initialized && cleanupCounts.prepare())
                    .catch(() => {})
                    .then(() => mountedRef.current && redraw({}));
                return () => {
                    mountedRef.current = false;
                    if (before?.isConnected) before.focus({ preventScroll: true });
                };
            }, []);
            useEffect(() => {
                setAdded(new Set());
                setPlaying(null);
                if (!song) return;
                let alive = true;
                getTrackMetadata(song)
                    .then((track) => alive && setPlaying(track))
                    .catch(() => {});
                return () => {
                    alive = false;
                };
            }, [song]);
            useEffect(() => {
                listRef.current
                    ?.querySelector('[aria-selected="true"]')
                    ?.scrollIntoView({ block: "nearest" });
            }, [active, query]);

            const words = searchable(query).split(/\s+/).filter(Boolean);
            const page = (tab, more) => () => updateOverlay({ open: true, tab, ...more });
            const has = song ? placesOf({ uri: song }) : new Map();

            function commands() {
                const ready = playlistIndex.initialized && cleanupCounts.isReady();
                const counts = ready ? cleanupCounts.read() : {};
                const last = loadHistory().find((entry) => !entry.restored);
                const name = last?.track?.name;
                const command = (group, key, icon, run, more) => ({
                    id: key,
                    group,
                    icon,
                    label: t(key),
                    // The English name works in every language.
                    text: searchable(`${t(key)} ${group} ${TRANSLATIONS.en[key]}`),
                    run,
                    ...more,
                });
                const now = t("powerSong");
                const clean = t("tabCleanup");
                const go = t("powerPages");
                return [
                    ...(song
                        ? [
                              command(now, "ticksMenu", ICONS.plus, () => openTicks(song)),
                              command(now, "contextRemove", ICONS.trash, () =>
                                  startScanAndOpenPurge(song, { openIfEmpty: true })
                              ),
                          ]
                        : []),
                    ...CLEANUP_KINDS.filter(
                        ([kind]) => kind !== "versions" || prefs.findVersions
                    ).map(([kind, icon, key]) =>
                        command(clean, key, icon, page("copies", { kind, copiesOf: null }), {
                            count: counts[kind],
                        })
                    ),
                    command(go, "tabPlaylists", ICONS.library, page("playlists", { playlist: null })),
                    command(go, "tabHistory", ICONS.history, page("history")),
                    command(go, "tabStats", ICONS.stats, () => {
                        updateOverlay({ open: true });
                        openStats();
                    }),
                    command(go, "tabSettings", ICONS.settings, page("settings")),
                    name
                        ? command(go, "powerUndo", ICONS.undo, page("history", { undo: last.id }), {
                              label: t("powerUndo", { name }),
                          })
                        : null,
                    command(go, "refresh", ICONS.refresh, rescanAll),
                    command(go, "keysAll", ICONS.list, page("settings", { guide: "again" })),
                    command(
                        go,
                        "newsTitle",
                        ICONS.news,
                        page("settings", { news: { from: null, alone: false } })
                    ),
                ].filter(Boolean);
            }

            async function rescanAll() {
                Spicetify.showNotification(t("scanning"));
                try {
                    await playlistIndex.sync({ force: true, concurrency: SCAN_CONCURRENCY });
                    Spicetify.showNotification(
                        t("rescanDone", { count: playlistIndex.playlists.size })
                    );
                } catch (err) {
                    console.error("[WhoAddedThis] Rescan failed:", err);
                    Spicetify.showNotification(t("scanError"), true);
                }
            }

            function results() {
                const all = commands();
                if (words.length === 0) return all;
                const best = (rows) =>
                    rows
                        .map((row) => ({ row, rank: rankOf(row.text, words) }))
                        .filter(({ rank }) => rank > 0)
                        .sort((a, b) => b.rank - a.rank)
                        .map(({ row }) => row);
                const playlists = [...playlistIndex.playlists.values()].map((pl) => ({
                    id: pl.uri,
                    group: t("tabPlaylists"),
                    label: pl.name,
                    text: searchable(pl.name),
                    imageUrl: pl.imageUrl,
                    icon: ICONS.playlist,
                    run: page("playlists", { playlist: pl.uri }),
                    inside: has.has(pl.uri) || added.has(pl.uri),
                    also: song
                        ? { label: t("powerAdd"), stay: true, run: () => addTo(pl) }
                        : null,
                }));
                const tracks = trackSearch.find(words, POWER_ROWS).map((track) => ({
                    id: track.uri,
                    group: t("powerTracks"),
                    label: track.name,
                    small: track.artists,
                    imageUrl: track.imageUrl,
                    icon: ICONS.track,
                    run: () => startScanAndOpenPurge(track.uri, { openIfEmpty: true }),
                    also: { label: t("keyAdd"), run: () => openTicks(track.uri) },
                }));
                // Actions stay together under their headings. They only answer to the start
                // of a word, so they do not push the playlists down.
                const named = ({ text }) => words.every((word) => ` ${text}`.includes(` ${word}`));
                return [
                    ...all.filter(named),
                    ...best(playlists).slice(0, POWER_ROWS),
                    ...tracks,
                    ...(song
                        ? [
                              {
                                  id: "new",
                                  group: t("powerAdd"),
                                  label: t("newPlaylistNamed", { name: query.trim() }),
                                  icon: ICONS.plus,
                                  run: () =>
                                      quickAdd(song, newTarget(query.trim())).catch(() => {}),
                              },
                          ]
                        : []),
                ];
            }

            const rows = results();
            // A typo and Enter must not make a playlist.
            const at = Math.min(active ?? (rows[0]?.id === "new" ? -1 : 0), rows.length - 1);

            async function addTo(pl) {
                if (adding || has.has(pl.uri) || added.has(pl.uri)) return;
                setAdding(pl.uri);
                const done = await quickAdd(song, pl).catch(() => false);
                if (!mountedRef.current) return;
                setAdding(null);
                const row = listRef.current.querySelector('[aria-busy="true"] > :first-child');
                if (done) dropInto(barRef.current.querySelector(".tp-power-song img"), row);
                if (done) setAdded((prev) => new Set([...prev, pl.uri]));
            }

            function choose(row, second) {
                const action = second ? row?.also : row;
                if (!action) return;
                if (!action.stay) togglePower(false);
                action.run();
            }

            function onKeyDown(e) {
                e.stopPropagation(); // The panel and Spotify do not hear it.
                if (e.nativeEvent.isComposing) return;
                const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
                if (step && rows.length > 0) {
                    e.preventDefault();
                    setActive((at + step + rows.length) % rows.length);
                } else if (e.key === "Enter") {
                    e.preventDefault();
                    if (!e.repeat) choose(rows[at], e.ctrlKey || e.metaKey);
                } else if (e.key === "Tab") {
                    e.preventDefault(); // The focus stays here.
                } else if (e.key === "Escape") {
                    if (query) {
                        setQuery("");
                        setActive(null);
                    } else togglePower(false);
                }
            }

            const second = rows[at]?.also;
            return h(
                "div",
                {
                    ref: barRef,
                    className: `tp-power tp-skin-${skin}`,
                    dir: "ltr",
                    onMouseDown: (e) => {
                        if (e.target === e.currentTarget) togglePower(false);
                    },
                    onKeyDown,
                },
                h(
                    "div",
                    { className: "tp-power-box", role: "dialog", "aria-label": t("appName") },
                    h(
                        "div",
                        { className: "tp-power-top" },
                        h("span", { className: "tp-power-mark" }, svgNode(ICONS.logo)),
                        h("input", {
                            ref: inputRef,
                            type: "text",
                            role: "combobox",
                            "aria-expanded": true,
                            "aria-controls": "tp-power-list",
                            "aria-activedescendant": rows[at] ? `tp-power-${at}` : undefined,
                            placeholder: t("powerPlaceholder"),
                            "aria-label": t("powerPlaceholder"),
                            spellCheck: false,
                            value: query,
                            onChange: (e) => {
                                setQuery(e.target.value);
                                setActive(null);
                                listRef.current.scrollTop = 0;
                            },
                        }),
                        playing
                            ? h(
                                  "span",
                                  {
                                      className: "tp-power-song",
                                      title: `${t("powerSong")}: ${playing.name}`,
                                  },
                                  playing.imageUrl
                                      ? h("img", { src: playing.imageUrl, alt: "" })
                                      : null,
                                  h("b", null, playing.name)
                              )
                            : null
                    ),
                    h(
                        "div",
                        {
                            ref: listRef,
                            id: "tp-power-list",
                            className: "tp-power-list",
                            role: "listbox",
                            "aria-label": t("powerPlaceholder"),
                        },
                        rows.length === 0
                            ? h("div", { className: "tp-power-none" }, t("historyNoMatch"))
                            : null,
                        rows.map((row, i) =>
                            h(
                                React.Fragment,
                                { key: `${row.group}|${row.id}` },
                                row.group === rows[i - 1]?.group
                                    ? null
                                    : h(
                                          "div",
                                          { className: "tp-power-group", role: "presentation" },
                                          row.group
                                      ),
                                h(
                                    "div",
                                    {
                                        id: `tp-power-${i}`,
                                        className: "tp-power-row",
                                        role: "option",
                                        "aria-selected": i === at,
                                        "aria-busy": adding === row.id || undefined,
                                        onMouseDown: (e) => e.preventDefault(), // keeps the focus
                                        onMouseMove: () => i !== at && setActive(i),
                                        onClick: (e) => choose(row, e.ctrlKey || e.metaKey),
                                    },
                                    row.imageUrl
                                        ? h("img", { src: row.imageUrl, alt: "", loading: "lazy" })
                                        : h("span", { className: "tp-power-icon" }, svgNode(row.icon)),
                                    h(
                                        "span",
                                        { className: "tp-power-label" },
                                        h("b", null, row.label),
                                        row.small ? h("small", null, row.small) : null
                                    ),
                                    row.count > 0
                                        ? h("span", { className: "tp-power-count" }, row.count)
                                        : null,
                                    row.inside
                                        ? h(
                                              "span",
                                              { className: "tp-power-in" },
                                              svgNode(ICONS.check),
                                              t("moveHas")
                                          )
                                        : row.also && (i === at || adding === row.id)
                                          ? h(
                                                "button",
                                                {
                                                    type: "button",
                                                    tabIndex: -1,
                                                    className: "tp-power-also",
                                                    disabled: Boolean(adding),
                                                    onClick: (e) => {
                                                        e.stopPropagation();
                                                        choose(row, true);
                                                    },
                                                },
                                                svgNode(
                                                    adding === row.id ? ICONS.spinner : ICONS.plus
                                                ),
                                                row.also.label
                                            )
                                          : null
                                )
                            )
                        )
                    ),
                    h(
                        "div",
                        { className: "tp-power-foot", "aria-hidden": true },
                        h(Keys, { keys: ["↑", "↓"] }),
                        h("span", null, h(Keys, { keys: ["Enter"] }), t("powerOpen")),
                        second && !rows[at].inside
                            ? h("span", null, h(Keys, { keys: ["Ctrl", "Enter"] }), second.label)
                            : null,
                        h(
                            "span",
                            { className: "tp-power-esc" },
                            h(Keys, { keys: ["Esc"] }),
                            t("close")
                        )
                    )
                )
            );
        }

        return function OverlayApp() {
            const [state, setState] = useState(overlayState);
            const [skin, setSkinState] = useState(activeSkin);
            const [prefs, setPrefsState] = useState(userPrefs);
            const containerRef = useRef(null);
            const interactingRef = useRef(false);

            useEffect(() => {
                overlayListener = setState;
                skinListeners.add(setSkinState);
                prefsListeners.add(setPrefsState);
                return () => {
                    overlayListener = null;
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

            if (!state.open && !state.power) return null;

            return h(
                "div",
                { ref: containerRef },
                state.open
                    ? h(UnifiedWindow, {
                          // The layouts have their own sizes.
                          key: skin === "slice" ? "slice" : "classic",
                          state,
                          skin,
                          prefs,
                          interactingRef,
                      })
                    : null,
                state.power ? h(PowerBar, { key: "power", skin, prefs }) : null
            );
        };
    }

    function mountOverlay() {
        let rootEl = document.getElementById(ROOT_ID);
        if (!rootEl) {
            rootEl = document.createElement("div");
            rootEl.id = ROOT_ID;
            document.body.appendChild(rootEl);
        }
        const OverlayApp = createOverlayApp();
        const element = Spicetify.React.createElement(OverlayApp);
        if (typeof Spicetify.ReactDOM.createRoot === "function") {
            Spicetify.ReactDOM.createRoot(rootEl).render(element);
        } else {
            Spicetify.ReactDOM.render(element, rootEl);
        }
    }

    // -------------------------------------------------------------------------
    // Register UI Entrypoints & Background Warmup
    // -------------------------------------------------------------------------
    let menuItems = [];

    // Runs again when the language changes.
    function registerMenus() {
        for (const item of menuItems) item.deregister();

        // Track Right-Click Context Menu: Purge Track
        const context = new Spicetify.ContextMenu.Item(
            t("contextRemove"),
            (uris) => {
                startScanAndOpenPurge(uris, { openIfEmpty: true });
            },
            (uris) => Array.isArray(uris) && uris.some(isTrackUri),
            ICONS.menu
        );

        // Profile Dropdown Menu: Opens the exact same panel
        const profile = new Spicetify.Menu.Item(
            t("profileMenu"),
            false,
            () => {
                openPanelForCurrentTrack();
            },
            ICONS.menu
        );

        const ticks = new Spicetify.ContextMenu.Item(
            t("ticksMenu"),
            (uris) => openTicks(uris),
            (uris) => Array.isArray(uris) && uris.some(isTrackUri),
            ICONS.plus
        );

        const copies = new Spicetify.ContextMenu.Item(
            t("copiesMenu"),
            ([uri]) => updateOverlay({ open: true, tab: "copies", kind: "copies", copiesOf: uri }),
            (uris) =>
                Array.isArray(uris) && uris.length === 1 && playlistIndex.playlists.has(uris[0]),
            ICONS.menu
        );

        menuItems = [ticks, context, copies, profile];
        for (const item of menuItems) item.register();
    }

    // "ctrl+shift+t" for a key press, or null for keys that cannot be a shortcut.
    function shortcutOf(e) {
        const letter = e.code?.match(/^Key([A-Z])$/)?.[1];
        let key = null;
        if (/^[!-~]$/.test(e.key)) key = e.key.toLowerCase();
        // Keyboards without Latin letters
        else if (letter) key = letter.toLowerCase();
        else if (/^F\d+$/.test(e.key)) key = e.key.toLowerCase();
        // Alone it plays and pauses.
        else if (e.code === "Space" && (e.ctrlKey || e.altKey || e.metaKey)) key = "space";
        if (!key) return null;
        const held = ["ctrl", "alt", "shift", "meta"].filter((name) => e[`${name}Key`]);
        return [...held, key].join("+");
    }

    const SHORTCUT_PREFS = ["shortcut", "shortcutAdd", "shortcutPower"];

    function togglePower(on = !overlayState.power) {
        updateOverlay({ power: on });
    }

    // Before Spotify and also while typing, because nothing is typed with Ctrl. A single
    // letter only counts outside of text fields.
    function onPowerKey(e) {
        const { shortcutPower } = userPrefs;
        if (!shortcutPower || e.repeat || e.isComposing || shortcutOf(e) !== shortcutPower) return;
        if (isTyping(e) && !/^(ctrl|alt|meta)\+/.test(shortcutPower)) return;
        if (document.querySelector(".tp-keys-wait")) return; // It is being chosen.
        e.preventDefault();
        e.stopPropagation();
        togglePower();
    }

    const isTyping = ({ target }) =>
        Boolean(target?.isContentEditable || target?.closest?.("input, textarea, select"));

    function onShortcut(e) {
        if (e.repeat || e.defaultPrevented || isTyping(e)) return;
        const pressed = shortcutOf(e);
        if (!pressed) return;
        const { open, tab } = overlayState;
        if (pressed === userPrefs.shortcut) {
            e.preventDefault();
            if (open) closeOverlay();
            else openPanelForCurrentTrack();
        } else if (pressed === userPrefs.shortcutAdd) {
            e.preventDefault();
            const uri = Spicetify.Player.data?.item?.uri;
            if (open && tab === "ticks") closeOverlay();
            else if (isTrackUri(uri)) openTicks(uri);
            else Spicetify.showNotification(t("noPlayingTrack"), true);
        }
    }

    // The keys inside the panel press the button that has them in data-key.
    // The row next to one: up and down also work in a grid.
    function rowBeside(rows, from, key) {
        const at = rows.indexOf(from);
        if (key === "ArrowLeft") return rows[at - 1];
        if (key === "ArrowRight") return rows[at + 1];
        const down = key === "ArrowDown";
        const here = from.getBoundingClientRect();
        let best = null;
        for (const row of down ? rows.slice(at + 1) : rows.slice(0, at).reverse()) {
            const box = row.getBoundingClientRect();
            const far = down ? box.top - here.top : here.top - box.top;
            if (far < 2) continue;
            const aside = Math.abs(box.left - here.left);
            if (best && far > best.far + 2) break; // the next line
            if (!best || aside < best.aside) best = { row, far, aside };
        }
        return best?.row;
    }

    // From row to row, and from the search to the first one.
    function moveFocus(e, panel) {
        if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
        const { activeElement: focus } = document;
        const rows = [...panel.querySelectorAll('.tp-main :is([role="checkbox"], .tp-pl)')];
        const isRow = rows.includes(focus);
        const sideways = e.key === "ArrowLeft" || e.key === "ArrowRight";
        if (sideways && !(isRow && focus.closest(".tp-pl-grid"))) return false;
        if (!isRow) {
            const idle = !focus || focus === document.body || focus === panel;
            const search = focus?.matches(".tp-search-input:not([role])");
            if (!(idle || (search && e.key === "ArrowDown"))) return false;
        }
        const row = isRow ? rowBeside(rows, focus, e.key) : rows[0];
        if (row) {
            row.focus({ preventScroll: true });
            row.scrollIntoView({ block: "nearest" });
        } else if (isRow && e.key === "ArrowUp") {
            panel.querySelector(".tp-search-input")?.focus();
        }
        return isRow || Boolean(row);
    }

    const PANEL_KEYS = { a: "a", m: "m", "ctrl+z": "undo", "ctrl+a": "all" };

    function onPanelKey(e, panel) {
        const isArrow = /^Arrow/.test(e.key);
        if (!panel || (e.repeat && !isArrow) || e.defaultPrevented || e.isComposing) return;
        const { guide, news, support } = overlayState;
        // Something lies over the page, or a new shortcut is being chosen.
        if (guide || news || support) return;
        if (panel.querySelector(".tp-egg, .tp-menu-panel, .tp-keys-wait")) return;
        // Clicks can remove the focused button. In the rest of Spotify the keys stay its own.
        const { activeElement: focus } = document;
        if (focus && focus !== document.body && !panel.contains(focus)) return;

        if (isArrow) {
            if (!moveFocus(e, panel)) return;
            e.preventDefault();
            e.stopPropagation();
            return;
        }

        let el = null;
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            el = panel.querySelector('[data-key="save"]:enabled');
        } else if (isTyping(e)) {
            return;
        } else if (e.key === "/") {
            el = panel.querySelector(".tp-search-input");
        } else if (e.key === "Backspace") {
            el = panel.querySelector(".tp-back:enabled");
        } else {
            const pressed = shortcutOf(e)?.replace("meta+", "ctrl+");
            if (!pressed || SHORTCUT_PREFS.some((name) => userPrefs[name] === pressed)) return;
            const key = PANEL_KEYS[pressed] || (/^[1-6]$/.test(pressed) ? pressed : null);
            if (key) el = panel.querySelector(`[data-key="${key}"]:enabled`);
        }
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        if (el.matches("input")) el.focus();
        else el.click();
    }

    // The first start shows the shortcuts once.
    function showGuideOnce() {
        try {
            if (localStorage.getItem(GUIDE_STORAGE_KEY)) return;
            localStorage.setItem(GUIDE_STORAGE_KEY, "1");
        } catch {
            return; // It would come back on every start.
        }
        updateOverlay({ open: true, guide: "first" });
    }

    // The first start after an update shows what is new since the version before, once.
    function showNewsOnce(last) {
        try {
            localStorage.setItem(VERSION_STORAGE_KEY, VERSION);
            if (localStorage.getItem(VERSION_STORAGE_KEY) !== VERSION) return;
        } catch {
            return; // It would come back on every start.
        }
        if (!last || changesSince(last.version).length === 0) return;
        updateOverlay({ news: { from: last, alone: !overlayState.open }, open: true });
    }

    function init() {
        const last = lastVersion(); // before this start saves anything
        window.addEventListener("keydown", onShortcut);
        window.addEventListener("keydown", onPowerKey, true);
        detectLocale();
        stats.init();
        injectStyles();
        mountOverlay();
        subscribeToSpotifyEvents();
        observeNowPlayingBar();
        refreshCurrentTrackLiked();
        setTimeout(() => {
            showGuideOnce();
            showNewsOnce(last);
        }, GUIDE_DELAY_MS);

        registerMenus();

        // Show the saved index right away, then keep it current in the background
        const refreshIndex = async () => {
            updates.check();
            try {
                await playlistIndex.sync({ concurrency: BG_WARMUP_CONCURRENCY });
                await resumeRestores();
                await playlistIndex.recheckOld();
            } catch (err) {
                console.warn("[WhoAddedThis] Background check skipped:", err);
            }
        };
        playlistIndex.hydrate().catch((err) => {
            console.warn("[WhoAddedThis] Saved index not loaded:", err);
        });
        setTimeout(refreshIndex, BG_WARMUP_DELAY_MS);
        setInterval(refreshIndex, CHECK_INTERVAL_MS);

        console.log(
            `[WhoAddedThis] v${VERSION} loaded (locale: ${activeLocaleTag} -> ${activeLang}, skin: ${activeSkin}).`
        );
    }

    waitForSpicetify();
})();
