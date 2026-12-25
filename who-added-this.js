// NAME: Who Added This?!
// AUTHOR: HasanJWS
// VERSION: 1.2.0
// DESCRIPTION: Remove a track from every playlist you can edit and Liked Songs at once, then undo it if you change your mind.

(function WhoAddedThis() {
    "use strict";

    const VERSION = "1.2.0";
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
    const CDN_DELAY_MS = 12 * 60 * 60 * 1000;
    const FROM_MARKETPLACE = /^https:\/\/cdn\.jsdelivr\./.test(
        globalThis.document?.currentScript?.src || ""
    );
    const GUIDE_DELAY_MS = 1500; // lets the badge find its place first
    const GUIDE_STORAGE_KEY = "spicetify_track_purger_guide_v1";
    const SUPPORT_STORAGE_KEY = "spicetify_track_purger_support_v2";
    const STATS_STORAGE_KEY = "spicetify_track_purger_stats_v1";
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
            historyTitle: "Removal History",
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
            lockHint: "Click a playlist to lock or unlock it.",
            noLocked: "No playlist is locked yet.",
            copiesLockedHint: "This playlist is locked, so nothing is removed here.",
            copiesEmptyOpen: "Only locked playlists have duplicates.",
            updateSection: "Version",
            versionRow: "Version {version}",
            updateNone: "Up to date",
            updateOut: "{version} is out",
            updateGet: "You have {version}. Download the new file and install it again.",
            updateRestart: "You have {version}. Restart Spotify to get the new one.",
            updateSoon: "{version} arrives within 12 hours",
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
            historyTitle: "Kaldırma Geçmişi",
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
            lockHint: "Kilitlemek veya kilidi açmak için playliste tıkla.",
            noLocked: "Henüz kilitli playlist yok.",
            copiesLockedHint: "Bu playlist kilitli, buradan hiçbir şey silinmez.",
            copiesEmptyOpen: "Yalnızca kilitli playlistlerde kopya var.",
            updateSection: "Sürüm",
            versionRow: "Sürüm {version}",
            updateNone: "Güncel",
            updateOut: "{version} çıktı",
            updateGet: "Sende {version} var. Yeni dosyayı indirip tekrar kur.",
            updateRestart: "Sende {version} var. Yenisi için Spotify'ı yeniden başlat.",
            updateSoon: "{version} 12 saat içinde geliyor",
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
            historyTitle: "Historial de eliminaciones",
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
            lockHint: "Haz clic en una playlist para bloquearla o desbloquearla.",
            noLocked: "Aún no hay playlists bloqueadas.",
            copiesLockedHint: "Esta playlist está bloqueada, así que no se elimina nada.",
            copiesEmptyOpen: "Solo las playlists bloqueadas tienen duplicados.",
            updateSection: "Versión",
            versionRow: "Versión {version}",
            updateNone: "Al día",
            updateOut: "Ya está la {version}",
            updateGet: "Tienes la {version}. Descarga el archivo nuevo e instálalo otra vez.",
            updateRestart: "Tienes la {version}. Reinicia Spotify para obtener la nueva.",
            updateSoon: "La {version} llega en 12 horas como máximo",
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
            historyTitle: "Histórico de remoções",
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
            lockHint: "Clique em uma playlist para bloquear ou desbloquear.",
            noLocked: "Nenhuma playlist bloqueada ainda.",
            copiesLockedHint: "Esta playlist está bloqueada, então nada é removido.",
            copiesEmptyOpen: "Só playlists bloqueadas têm duplicadas.",
            updateSection: "Versão",
            versionRow: "Versão {version}",
            updateNone: "Atualizada",
            updateOut: "A {version} saiu",
            updateGet: "Você tem a {version}. Baixe o arquivo novo e instale de novo.",
            updateRestart: "Você tem a {version}. Reinicie o Spotify para receber a nova.",
            updateSoon: "A {version} chega em até 12 horas",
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
            historyTitle: "Entfernungsverlauf",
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
            lockHint: "Klicke auf eine Playlist, um sie zu sperren oder zu entsperren.",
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
            updateSoon: "{version} kommt in den nächsten 12 Stunden",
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
            historyTitle: "Historique des suppressions",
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
            lockHint: "Cliquez sur une playlist pour la verrouiller ou la déverrouiller.",
            noLocked: "Aucune playlist verrouillée.",
            copiesLockedHint: "Cette playlist est verrouillée, rien n'y est retiré.",
            copiesEmptyOpen: "Seules les playlists verrouillées ont des doublons.",
            updateSection: "Version",
            versionRow: "Version {version}",
            updateNone: "À jour",
            updateOut: "La {version} est sortie",
            updateGet: "Vous avez la {version}. Téléchargez le nouveau fichier et réinstallez-le.",
            updateRestart: "Vous avez la {version}. Redémarrez Spotify pour obtenir la nouvelle.",
            updateSoon: "La {version} arrive d'ici 12 heures",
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
            historyTitle: "История удалений",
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
            lockHint: "Нажмите на плейлист, чтобы закрыть его на замок или открыть.",
            noLocked: "Закрытых плейлистов пока нет.",
            copiesLockedHint: "Этот плейлист закрыт, из него ничего не удаляется.",
            copiesEmptyOpen: "Дубликаты есть только в закрытых плейлистах.",
            updateSection: "Версия",
            versionRow: "Версия {version}",
            updateNone: "Последняя версия",
            updateOut: "Вышла {version}",
            updateGet: "У вас {version}. Скачайте новый файл и установите его заново.",
            updateRestart: "У вас {version}. Перезапустите Spotify, чтобы получить новую.",
            updateSoon: "{version} появится в течение 12 часов",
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
            historyTitle: "削除履歴",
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
            lockHint: "プレイリストをクリックするとロック・解除できます。",
            noLocked: "ロック中のプレイリストはまだありません。",
            copiesLockedHint: "このプレイリストはロック中のため、何も削除されません。",
            copiesEmptyOpen: "重複があるのはロック中のプレイリストだけです。",
            updateSection: "バージョン",
            versionRow: "バージョン {version}",
            updateNone: "最新です",
            updateOut: "{version} が出ました",
            updateGet: "現在は {version} です。新しいファイルをダウンロードして、もう一度インストールしてください。",
            updateRestart: "現在は {version} です。Spotifyを再起動すると新しくなります。",
            updateSoon: "{version} は12時間以内に届きます",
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
            historyTitle: "제거 기록",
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
            lockHint: "플레이리스트를 클릭하면 잠그거나 잠금 해제합니다.",
            noLocked: "아직 잠긴 플레이리스트가 없습니다.",
            copiesLockedHint: "이 플레이리스트는 잠겨 있어 아무것도 삭제되지 않습니다.",
            copiesEmptyOpen: "잠긴 플레이리스트에만 중복이 있습니다.",
            updateSection: "버전",
            versionRow: "버전 {version}",
            updateNone: "최신 버전",
            updateOut: "{version} 출시됨",
            updateGet: "현재 {version}입니다. 새 파일을 내려받아 다시 설치하세요.",
            updateRestart: "현재 {version}입니다. Spotify를 다시 시작하면 업데이트됩니다.",
            updateSoon: "{version}이(가) 12시간 안에 도착합니다",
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
            historyTitle: "移除历史",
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
            lockHint: "点击歌单即可锁定或解锁。",
            noLocked: "还没有锁定的歌单。",
            copiesLockedHint: "此歌单已锁定，不会移除任何内容。",
            copiesEmptyOpen: "只有已锁定的歌单有重复歌曲。",
            updateSection: "版本",
            versionRow: "版本 {version}",
            updateNone: "已是最新",
            updateOut: "{version} 已发布",
            updateGet: "当前为 {version}。请下载新文件并重新安装。",
            updateRestart: "当前为 {version}。重启 Spotify 即可更新。",
            updateSoon: "{version} 将在 12 小时内送达",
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
            historyTitle: "Cronologia rimozioni",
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
            lockHint: "Fai clic su una playlist per bloccarla o sbloccarla.",
            noLocked: "Nessuna playlist bloccata.",
            copiesLockedHint: "Questa playlist è bloccata, qui non si rimuove nulla.",
            copiesEmptyOpen: "Solo le playlist bloccate hanno duplicati.",
            updateSection: "Versione",
            versionRow: "Versione {version}",
            updateNone: "Aggiornata",
            updateOut: "È uscita la {version}",
            updateGet: "Hai la {version}. Scarica il nuovo file e installalo di nuovo.",
            updateRestart: "Hai la {version}. Riavvia Spotify per avere la nuova.",
            updateSoon: "La {version} arriva entro 12 ore",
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
            skipAfterRemove: saved?.skipAfterRemove === true,
            shortcut: typeof saved?.shortcut === "string" ? saved.shortcut : "t", // "": off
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

        isNewer(version) {
            const parts = (text) => /^(\d+)\.(\d+)\.(\d+)$/.exec(text)?.slice(1).map(Number);
            const theirs = parts(version);
            const ours = parts(VERSION);
            const at = theirs ? theirs.findIndex((n, i) => n !== ours[i]) : -1;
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

    // Opens the page of a playlist, Liked Songs or a track inside Spotify.
    function openInSpotify(key, highlightUri) {
        const [, type, id] = String(key).split(":");
        const path = key === LIKED_KEY ? "/collection/tracks" : `/${type}/${id}`;
        const query = highlightUri ? `?highlight=${highlightUri}` : "";
        Spicetify.Platform.History.push(path + query);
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
            .tp-row-gone { opacity: 0; transform: translateX(28px); }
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
            .tp-copies-closed svg { width: 14px; height: 14px; }

            /* All playlists */
            .tp-lists-tools { display: flex; gap: 6px; padding: 2px 14px 8px; flex-shrink: 0; }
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
            .tp-tiles b { display: block; font-size: 21px; line-height: 1.2; letter-spacing: -0.02em; color: var(--tp-ink); font-variant-numeric: tabular-nums; }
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
            .tp-panel:not(.tps) .tp-copies-done { padding: 9px 12px; }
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
            .tp-footer-slim { min-height: 36px; padding-block: 3px; }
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

            /* Into the bin, and back out. The script moves the pieces. */
            .tp-copies .tps-strip { transition: opacity 0.2s ease, background 0.15s ease; }
            .tp-copies-gone { opacity: 0.35; }
            .tp-copies-done small { display: block; margin-top: 1px; font-size: 11.5px; color: var(--tp-dim); }
            .tps-toss { position: relative; z-index: 2; height: 84px; flex-shrink: 0; pointer-events: none; }
            .tps-bin, .tps-lid { position: absolute; left: calc(50% - 31px); bottom: 2px; transform-origin: 50% 100%; opacity: 0; }
            .tps-bin svg, .tps-lid svg { display: block; }
            .tps-lid g { transform-origin: 74px 24px; }
            .tps-fly { position: absolute; will-change: transform; }
            .tps-fly > .tps-pic { will-change: transform; }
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
            .tps .tp-switch-on::after { background: var(--tp-on-cut); }
            .tp-version-row { display: flex; align-items: center; gap: 4px; }

            @container (max-width: 355px) {
                .tps-slide-label { font-size: 14.5px; gap: 7px; }
            }
            @container (max-height: 460px) {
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
                .tp-panel, .tp-result-mark, .tp-select-list, .tp-keys kbd, .tp-guide, .tp-guide-mark, .tp-guide-rows > div { animation: none; }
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
        const parts = uri.split(":");
        return parts[parts.length - 1] || "";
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
                    seen.add(item.uri);
                    const rawImg = item.images?.[0]?.url || item.image?.url || "";
                    out.push({
                        uri: item.uri,
                        id: getIdFromUri(item.uri),
                        name: item.name || t("untitledPlaylist"),
                        imageUrl: normalizeImageUrl(rawImg),
                        totalLength: typeof item.totalLength === "number" ? item.totalLength : null,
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

    // Returns { entry, removed, failures }.
    async function purgeTrack(track, { liked, playlists }, onStep = () => {}) {
        const uris = urisOf(track);
        const entry = createEntry(track);
        const failures = [];
        let removed = 0;

        if (liked) {
            onStep(LIKED_KEY, "working");
            try {
                for (const part of chunks(track.likedUris || uris, LIKED_CHUNK)) {
                    const old = { likedUris: entry.likedUris, first: !entry.removedFromLiked };
                    // Also written down first. Liking a track twice changes nothing.
                    entry.likedUris = [...(entry.likedUris || []), ...part];
                    entry.removedFromLiked = true;
                    const undoNote = () => {
                        entry.likedUris = old.likedUris;
                        entry.removedFromLiked = !old.first;
                        if (old.first) deleteHistoryEntry(entry.id);
                        else updateHistoryEntry(entry.id, entry);
                    };
                    const saved = old.first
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

        const any = entry.removedFromLiked || entry.removedFromPlaylists.length > 0;
        if (stats.record(entry)) updateHistoryEntry(entry.id, entry);
        return { entry: any ? entry : null, removed, failures };
    }

    // Every track that is in one playlist more than once. Locked playlists are marked.
    // Local files have no track ID, so they cannot be compared.
    const trackCopies = (occurrences) =>
        occurrences.filter((occ) => isTrackUri(occ.uri)).sort((a, b) => a.index - b.index);

    function findDuplicates() {
        const groups = [];
        for (const pl of playlistIndex.playlists.values()) {
            const seen = new Set();
            const tracks = [];
            for (const [id, occurrences] of pl.tracksById) {
                const copies = trackCopies(occurrences);
                // A relinked track is listed under both of its IDs.
                const spots = copies.map((occ) => occ.index).join();
                if (copies.length < 2 || seen.has(spots)) continue;
                seen.add(spots);
                tracks.push({
                    id,
                    key: `${pl.uri}|${id}`,
                    uri: copies[0].uri,
                    name: t("unknownTrack"),
                    ...playlistIndex.trackMeta.get(id),
                    indexes: copies.map((occ) => occ.index),
                    extra: copies.length - 1,
                });
            }
            if (tracks.length === 0) continue;
            tracks.sort((a, b) => a.indexes[0] - b.indexes[0]);
            groups.push({
                uri: pl.uri,
                id: pl.id,
                name: pl.name,
                imageUrl: pl.imageUrl,
                locked: isProtected(pl.uri),
                tracks,
            });
        }
        return groups.sort((a, b) => a.name.localeCompare(b.name, activeLocaleTag || "en"));
    }

    // Keeps the first copy of each track. Unlike purgeTrack, this has no fallback:
    // the Web API can only remove all copies of a track, and an old index could point
    // at the wrong one. Such a playlist counts as failed and stays as it is.
    async function purgeDuplicates(groups, onStep = () => {}) {
        const entry = createEntry({ name: "", artists: "" });
        const failures = [];
        let removed = 0;

        for (const group of groups) {
            if (isProtected(group.uri)) continue;
            const { name } = entry.track;
            try {
                const items = await getPlaylistItems(group.uri);
                const pl = playlistIndex.playlists.get(group.uri) || group;
                playlistIndex.storePlaylistContents({ ...pl, totalLength: items.length }, items);
                const { tracksById } = playlistIndex.playlists.get(group.uri);
                const extras = new Map();
                for (const { id } of group.tracks) {
                    for (const { uri, uid } of trackCopies(tracksById.get(id) || []).slice(1)) {
                        if (!uid) throw new Error("entry without uid");
                        extras.set(uid, { uri, uid });
                    }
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
                entry.track.name = t("copiesCount", { count: removed + extras.size });
                await removeRecorded(entry, record, async () => {
                    for (const part of chunks([...extras.values()], 100)) {
                        await Spicetify.Platform.PlaylistAPI.remove(group.uri, part);
                    }
                });
                removed += extras.size;
                onStep(group.uri, true);

                const rest = items.filter((item) => !isExtra(item));
                playlistIndex.storePlaylistContents({ ...pl, totalLength: rest.length }, rest);
                playlistIndex.markDirty(group.uri);
                playlistIndex.scheduleSync();
            } catch (err) {
                console.error(`[WhoAddedThis] Failed to remove copies from ${group.name}:`, err);
                failures.push(group.name);
                onStep(group.uri, false);
                const cutOff = entry.removedFromPlaylists.at(-1)?.uri === group.uri;
                if (cutOff) {
                    playlistIndex.markDirty(group.uri);
                    playlistIndex.scheduleSync();
                } else {
                    entry.track.name = name;
                    updateHistoryEntry(entry.id, entry);
                }
            }
        }
        const any = entry.removedFromLiked || entry.removedFromPlaylists.length > 0;
        if (stats.record(entry)) updateHistoryEntry(entry.id, entry);
        return { entry: any ? entry : null, removed, failures };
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
                    const request = indexedDB.open(INDEX_DB_NAME, 2);
                    request.onupgradeneeded = () => {
                        // Older entries have no track positions: scan once more.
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

        async load() {
            this.userUri = await getCurrentUserUri();
            const db = this.userUri && (await this.open());
            if (!db) return [];
            return new Promise((resolve) => {
                try {
                    const range = IDBKeyRange.bound(this.key(""), this.key("\uffff"));
                    const request = db
                        .transaction("playlists")
                        .objectStore("playlists")
                        .getAll(range);
                    request.onsuccess = () => resolve(request.result);
                    request.onerror = () => resolve([]);
                } catch {
                    resolve([]);
                }
            });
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

        // About what it takes up on disk, in bytes.
        async size() {
            const plain = (_, value) => (value instanceof Map ? [...value] : value);
            const records = await this.load();
            return new Blob(records.map((record) => JSON.stringify(record, plain))).size;
        },
    };

    // -------------------------------------------------------------------------
    // Playlist Index (saved between sessions, reads only what changed)
    // -------------------------------------------------------------------------
    const playlistIndex = {
        playlists: new Map(),
        trackToPlaylists: new Map(),
        trackMeta: new Map(),
        dirtyPlaylists: new Set(),
        failedPlaylists: new Set(),
        syncTimer: null,
        activeSyncPromise: null,
        progressListeners: new Set(),
        initialized: false,
        checkedAt: null, // when the last sync ended
        hydratePromise: null,
        rechecking: false,

        // Loads the index saved in an earlier session.
        hydrate() {
            this.hydratePromise ??= indexStore.load().then((records) => {
                for (const { key, meta, ...entry } of records) {
                    if (this.playlists.has(entry.uri)) continue;
                    this.playlists.set(entry.uri, entry);
                    for (const id of entry.tracksById.keys()) this.linkTrack(id, entry.uri);
                    for (const [id, details] of meta) this.trackMeta.set(id, details);
                }
                if (records.length > 0) {
                    this.initialized = true;
                    updateNowPlayingButton();
                }
            });
            return this.hydratePromise;
        },

        linkTrack(trackId, playlistUri) {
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
                        this.storePlaylistContents(pl, items);
                    } catch {
                        // Still old, so the next round tries again
                    }
                }
            } finally {
                this.rechecking = false;
                updateNowPlayingButton();
            }
        },

        removePlaylistFromReverseIndex(playlistUri) {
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
                const meta = item.name
                    ? {
                          name: item.name,
                          artists:
                              (item.artists || []).map((a) => a.name).join(", ") ||
                              t("unknownArtist"),
                          album: item.album?.name || "",
                          imageUrl: normalizeImageUrl(item.album?.images?.[0]?.url || ""),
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
                    updateOverlay({ open: true, tab: "playlists" });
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
        tab: "purge", // "purge" | "playlists" | "copies" | "history" | "stats" | "settings"
        purgeData: null, // { track, scanResult, refreshedAt }
        copiesOf: null, // the one playlist whose duplicates are shown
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
        updateOverlay({ open: false, guide: null, support: null });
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

            // Keep the panel reachable when the Spotify window shrinks.
            useEffect(() => {
                const onWindowResize = () => {
                    const next = fitSize(sizeRef.current);
                    setSize(next);
                    setPos(({ left, top }) => ({
                        left: Math.max(10, Math.min(left, window.innerWidth - next.width - 10)),
                        top: Math.max(10, Math.min(top, window.innerHeight - next.height - 10)),
                    }));
                };
                window.addEventListener("resize", onWindowResize);
                return () => window.removeEventListener("resize", onWindowResize);
            }, []);

            function onDragStart(e) {
                if (e.button !== 0) return;
                if (e.target.closest("button, input, a")) return;
                e.preventDefault();

                const startX = e.clientX;
                const startY = e.clientY;
                const origLeft = posRef.current.left;
                const origTop = posRef.current.top;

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
                };

                const onUp = () => {
                    setInteracting(false);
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

        function Header({ title, subtitle, info, track, onDragStart }) {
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
                        h("div", { className: "tp-title", title }, title),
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
            onToggle,
            onProtect,
        }) {
            return h(
                "div",
                {
                    className: `tp-row${step === "done" ? " tp-row-gone" : ""}`,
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
                    : h("span", { className: "tp-row-label", title: label }, label),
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

        function EmptyState({ icon, text }) {
            return h(
                "div",
                { className: "tp-empty", role: "status" },
                h("span", { className: "tp-empty-icon" }, svgNode(icon)),
                text
            );
        }

        // Selection, removal and undo, shared by every layout.
        function usePurge(purgeData) {
            const { track, scanResult } = purgeData;
            const [removeLiked, setRemoveLiked] = useState(
                Boolean(scanResult.liked) && !isProtected(LIKED_KEY)
            );
            const [selectedMap, setSelectedMap] = useState(() => {
                const map = {};
                for (const pl of scanResult.playlists) map[pl.uri] = !isProtected(pl.uri);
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
            const open = scanResult.playlists.filter((pl) => !isProtected(pl.uri));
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

            function removedMessage(removed) {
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
                    { liked: removeLiked, playlists: selectedPlaylists },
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
                if (result.failures.length === 0) {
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
            const removing = phase === "removing";

            const header = h(Header, {
                title: track.name,
                subtitle: track.artists,
                track,
                onDragStart,
            });

            if (outcome) {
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
                                          onClick: purge.undo,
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
                { className: "tp-main" },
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
                        ? h(EmptyState, {
                              icon: ICONS.emptyTrack,
                              text: t("notFound", { name: track.name }),
                          })
                        : null,
                    scanResult.liked
                        ? h(PlaceRow, {
                              key: LIKED_KEY,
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
                            onToggle: () => purge.toggle(pl.uri),
                            onProtect: () => purge.toggleProtected(pl.uri),
                        })
                    )
                ),
                h(
                    Footer,
                    null,
                    totalFound > 0
                        ? h(
                              RemoveButton,
                              {
                                  label: t("removeCount", { count: totalSelected }),
                                  question: t("removeAsk", { count: totalSelected }),
                                  busy: removing,
                                  disabled: totalSelected === 0,
                                  onRemove: purge.remove,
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
                    : h(Blocks, { blocks, order: Math.min(order, 8) })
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

        // Throws the cover and then every playlist into a bin, one after another, or
        // brings them back in reverse. Runs beside the real work, but a playlist only
        // flies once Spotify has confirmed it (isReady).
        function Toss({ kind, keys, findFrame, isReady, coverOf, onPiece, onEnd }) {
            const trayRef = useRef(null);

            useEffect(() => {
                const tray = trayRef.current;
                const [lid, layer, bin] = tray.children;
                // The list ends in rounded corners above the bin, not in a straight cut.
                const list = tray.closest(".tp-panel").querySelector(".tps-list, .tp-scroll");
                const strip = list?.querySelector(".tps-strip");
                if (strip) {
                    const [box, row] = [list, strip].map((el) => el.getBoundingClientRect());
                    const { borderRadius } = getComputedStyle(strip);
                    list.style.clipPath = `inset(0 ${box.right - row.right}px 0 ${row.left - box.left}px round 0 0 ${borderRadius} ${borderRadius})`;
                }
                const flap = lid.querySelector("g");
                const out = kind === "out";
                // Many pieces fly closer together, then several at once.
                const many = keys.length > 40;
                const gap = many
                    ? Math.max(24, 4000 / keys.length)
                    : Math.max(110, Math.min(360, 2600 / keys.length));
                const atOnce = many ? Math.ceil((keys.length * gap) / 4500) : 1;
                const flight = many ? 440 : Math.min(560, gap + 240);
                let alive = true;

                const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
                const play = (el, frames, duration, options) =>
                    el
                        .animate(frames, { duration, fill: "both", easing: "ease", ...options })
                        .finished.catch(() => {});
                const both = (frames, duration) =>
                    Promise.all([play(lid, frames, duration), play(bin, frames, duration)]);

                // How far the list must scroll to show the whole row.
                function distance(frame) {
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
                    const pic = frame.querySelector(".tps-pic");
                    const [from, base] = [pic, tray].map((el) => el.getBoundingClientRect());
                    const piece = document.createElement("span");
                    piece.className = "tps-fly";
                    piece.style.cssText = `left:${from.left - base.left}px;top:${from.top - base.top}px;width:${from.width}px;height:${from.height}px;--round:${getComputedStyle(pic).borderRadius}`;
                    const copy = pic.cloneNode(true);
                    const cover = coverOf?.(key);
                    if (cover && copy.src) copy.src = cover;
                    piece.append(copy);
                    layer.append(piece);
                    if (!out) onPiece(key, true);

                    const dx = base.left + base.width / 2 - (from.left + from.width / 2);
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
                            bin,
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
                    await play(
                        flap,
                        [{ transform: "none" }, { transform: "rotate(48deg) translateY(-3px)" }],
                        150
                    );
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
                    await play(
                        flap,
                        [{ transform: "rotate(48deg) translateY(-3px)" }, { transform: "none" }],
                        130,
                        { easing: "ease-in" }
                    );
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
                h("span", { className: "tps-lid" }, svgNode(ICONS.lid)),
                h("span", null),
                h("span", { className: "tps-bin" }, svgNode(ICONS.bin))
            );
        }

        function SliceView({ purgeData, onDragStart }) {
            const { track, scanResult } = purgeData;
            const purge = usePurge(purgeData);
            const { phase, steps, outcome, removeLiked, selectedMap, totalFound, totalSelected } =
                purge;
            const [toss, setToss] = useState(null);
            const listRef = useRef(null);
            const mainRef = useRef(null);
            // What is in the bin on screen. The animation runs behind the real steps.
            const [away, setAway] = useState(() => new Set());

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
                    };
                });
                return scanResult.liked
                    ? [{ key: LIKED_KEY, name: t("likedSongs"), liked: true }, ...list]
                    : list;
            }, [scanResult]);

            const toggleRef = useRef(null);
            toggleRef.current = purge.toggle;
            const onToggle = React.useCallback((key) => toggleRef.current(key), []);
            const protectRef = useRef(null);
            protectRef.current = purge.toggleProtected;
            const onProtect = React.useCallback((key) => protectRef.current(key), []);
            const answerRef = useRef(null);
            answerRef.current = purge.answer;
            const onAnswer = React.useCallback((yes) => answerRef.current(yes), []);

            const latest = useRef(null);
            latest.current = { steps, phase };

            const view = toss ? (toss.kind === "in" ? "removing" : "restoring") : phase;
            const undoing = view === "restoring";
            const removed = view === "removed" || undoing;
            const isChecked = (key) =>
                key === LIKED_KEY ? removeLiked : Boolean(selectedMap[key]);
            const isAway = (key) =>
                toss || undoing ? away.has(key) : phase !== "restored" && steps[key] === "done";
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

            function startToss(kind, keys) {
                if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
                setToss({ id: Date.now(), kind, keys });
            }

            function remove() {
                setAway(new Set());
                const keys = places.map((p) => p.key).filter(isChecked);
                startToss("in", [COVER_KEY, ...keys]);
                purge.remove();
            }

            function undo() {
                const keys = [COVER_KEY, ...places.map((p) => p.key).filter(isAway)];
                const animated = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                setAway(new Set(animated ? keys : []));
                startToss("out", keys.reverse());
                purge.undo();
            }

            // true: go, false: skip, null: not known yet
            function isReady(key) {
                const { steps: now, phase: at } = latest.current;
                if (key === COVER_KEY || toss.kind === "out" || now[key] === "done") return true;
                return now[key] === "failed" || at !== "removing" ? false : null;
            }

            function findFrame(key) {
                return key === COVER_KEY
                    ? mainRef.current.querySelector(".tps-cover")
                    : Array.from(listRef.current.children)
                          .find((el) => el.dataset.strip === key)
                          ?.querySelector(".tps-art");
            }

            function onPiece(key, isGone) {
                setAway((prev) => {
                    const next = new Set(prev);
                    if (isGone) next.add(key);
                    else next.delete(key);
                    return next;
                });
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
                            ? h("span", { className: "tps-cover-icon" }, svgNode(ICONS.trash))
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
                            h("span", { className: "tp-link", ...openProps(track.uri) }, track.name)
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
                        ? h(EmptyState, {
                              icon: ICONS.emptyTrack,
                              text: t("notFound", { name: track.name }),
                          })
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
                toss
                    ? h(Toss, {
                          key: toss.id,
                          kind: toss.kind,
                          keys: toss.keys,
                          findFrame,
                          isReady,
                          onPiece,
                          onEnd: () => setToss(null),
                      })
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
                                      className: `tp-btn tp-btn-primary tps-close${view === "restored" ? " tps-close-grow" : ""}`,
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
                                    : t("slideRemove"),
                              count: view === "select" ? totalSelected : 0,
                              icon: removed ? ICONS.undoLarge : ICONS.slide,
                              armedIcon: removed ? ICONS.check : ICONS.trash,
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
                    open: openProps(track.uri),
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
                    className: `tps-strip${picked > 0 ? "" : " tps-kept"}${away > 0 && away >= picked ? " tp-copies-gone" : ""}`,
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
                        else if (!locked && !group.locked) onPick();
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
                            : picked === total || group.locked
                              ? String(total)
                              : `${picked} / ${total}`
                    ),
                    group.locked
                        ? h(
                              "span",
                              { className: "tp-copies-locked", title: t("copiesLockedHint") },
                              svgNode(ICONS.lockClosed)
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

        function CopiesView({ slice, only, guards, refreshing, onDragStart }) {
            const [groups, setGroups] = useState(null); // null while reading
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
                if (!slice || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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

            // Locking or unlocking moves a playlist to the other list.
            useEffect(() => setGroups((prev) => prev && findDuplicates()), [guards]);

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
            const open = shown.filter((pl) => !pl.locked);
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
                    locked: Boolean(busy),
                    onOpen: () => updateOverlay({ copiesOf: pl.uri }),
                    onPick: () => togglePlaylist(pl),
                });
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
                          empty || !groups || cleared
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
                          title: t("tabCopies"),
                          info: `${t("copiesHint")} ${t("copiesPick")}`,
                          subtitle:
                              open.length > 0
                                  ? t("copiesSummary", {
                                        count: count(open),
                                        playlists: open.length,
                                    })
                                  : null,
                          onDragStart,
                      }),
                open.length === 0 && closed.length > 0 && !one && !cleared
                    ? h("div", { className: "tp-setting-desc" }, t("copiesEmptyOpen"))
                    : null,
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
                              ? one.tracks.map((track) =>
                                    h(CopyRow, {
                                        key: track.key,
                                        track,
                                        checked: !one.locked && !off.has(track.key),
                                        locked: Boolean(busy) || one.locked,
                                        readOnly: one.locked,
                                        gone:
                                            Boolean(toss) &&
                                            away((piece) => piece.track.key === track.key) >=
                                                track.extra &&
                                            !off.has(track.key),
                                        onToggle,
                                    })
                                )
                              : [
                                    ...open.map(card),
                                    closed.length > 0
                                        ? h(
                                              "div",
                                              { key: "locked", className: "tp-copies-closed" },
                                              svgNode(ICONS.lockClosed),
                                              t("protectedSection")
                                          )
                                        : null,
                                    ...closed.map(card),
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
                outcome && !cleared
                    ? h(
                          "div",
                          { className: "tp-copies-done", role: "status" },
                          progress
                              ? h(
                                    "div",
                                    null,
                                    h("b", null, t("copiesRestoring", progress)),
                                    h("small", null, t("restoreSafe"))
                                )
                              : h("b", null, describe(outcome)),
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
                    : null,
                cleared
                    ? null
                    : slice && open.length > 0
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
                            { slim: slice },
                            open.length > 0
                                ? h(RemoveButton, {
                                      label: t("removeCount", { count: selected }),
                                      question: t("copiesAsk", { count: selected }),
                                      busy: busy === "removing",
                                      disabled: selected === 0 || Boolean(busy),
                                      onRemove: remove,
                                  })
                                : null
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
            const button = (icon, label, active, onClick, marked = false) =>
                h(
                    "button",
                    {
                        type: "button",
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
                button(ICONS.track, t("tabPurge"), tab === "purge", onSelectPurge),
                button(ICONS.library, t("tabPlaylists"), tab === "playlists", () =>
                    updateOverlay({ tab: "playlists" })
                ),
                button(ICONS.copies, t("tabCopies"), tab === "copies", () =>
                    updateOverlay({ tab: "copies", copiesOf: null })
                ),
                button(ICONS.history, t("tabHistory"), tab === "history", () =>
                    updateOverlay({ tab: "history" })
                ),
                button(ICONS.stats, t("tabStats"), tab === "stats", openStats),
                button(
                    ICONS.settings,
                    settings.label,
                    tab === "settings",
                    () => updateOverlay({ tab: "settings" }),
                    settings.marked
                ),
                button(ICONS.close, t("close"), false, closeOverlay)
            );
        }

        function HistoryCard({ entry, busy, onRestore, onDelete }) {
            const [expanded, setExpanded] = useState(false);
            const playlists = entry.removedFromPlaylists || [];
            // Only fold when it saves more than one tag.
            const shown = expanded || playlists.length <= 5 ? playlists : playlists.slice(0, 4);

            return h(
                "div",
                { className: `tp-history-card${entry.restored ? " tp-history-restored" : ""}` },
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
                                  svgNode(entry.track?.uri ? ICONS.track : ICONS.copies)
                              ),
                        entry.track?.uri ? h(OpenHint) : null
                    ),
                    h(
                        "div",
                        { className: "tp-title-wrap" },
                        h(
                            "div",
                            { className: "tp-title tp-title-sm", title: entry.track?.name },
                            entry.track?.name || t("unknownTrack")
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

        function HistoryView({ onDragStart }) {
            const [entries, setEntries] = useState(() => loadHistory());
            const [query, setQuery] = useState("");
            const [restoringId, setRestoringId] = useState(null);
            const [confirmClear, setConfirmClear] = useState(false);

            const q = query.trim().toLowerCase();
            const filtered = q
                ? entries.filter((e) =>
                      [
                          e.track?.name,
                          e.track?.artists,
                          ...(e.removedFromPlaylists || []).map((p) => p.name),
                      ].some((text) => (text || "").toLowerCase().includes(q))
                  )
                : entries;

            async function handleRestore(entry) {
                if (restoringId) return;
                setRestoringId(entry.id);
                const failures = await restoreEntry(entry);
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
                { className: "tp-main" },
                h(Header, {
                    title: t("historyTitle"),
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
                h(
                    Footer,
                    { slim: true },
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
        function PlaylistsView({ prefs, refreshing, onDragStart }) {
            const [query, setQuery] = useState("");
            const [onlyLocked, setOnlyLocked] = useState(false);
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
            const all = [
                ...playlistIndex.playlists.values(),
                // Locked, but no longer there or not editable: can still be unlocked.
                ...Object.entries(guards)
                    .filter(([uri]) => uri !== LIKED_KEY && !playlistIndex.playlists.has(uri))
                    .map(([uri, info]) => ({ uri, ...info })),
            ].sort((a, b) => a.name.localeCompare(b.name, locale));
            all.unshift({ uri: LIKED_KEY, name: t("likedSongs") });

            const isLocked = ({ uri }) => Object.hasOwn(guards, uri);
            const locked = all.filter(isLocked).length;
            const needle = query.trim().toLocaleLowerCase(locale);
            const shown = all.filter(
                (pl) =>
                    (!onlyLocked || isLocked(pl)) &&
                    pl.name.toLocaleLowerCase(locale).includes(needle)
            );

            function card(pl) {
                const on = isLocked(pl);
                const toggle = () => setProtected(pl.uri, on ? null : pl);
                const copies = extras.get(pl.uri);
                return h(
                    "div",
                    {
                        key: pl.uri,
                        className: `tp-pl${on ? " tp-pl-locked" : ""}`,
                        role: "button",
                        tabIndex: 0,
                        "aria-pressed": on,
                        "aria-label": `${pl.name}, ${on ? t("unprotect") : t("protect")}`,
                        ...rowHandlers(false, toggle, toggle, () => openInSpotify(pl.uri)),
                    },
                    h(
                        "span",
                        {
                            className: `tp-pl-art tp-open${pl.uri === LIKED_KEY ? " tp-pl-liked" : ""}`,
                            ...openProps(pl.uri),
                        },
                        pl.imageUrl
                            ? h("img", {
                                  src: pl.imageUrl,
                                  alt: "",
                                  loading: "lazy",
                                  draggable: false,
                              })
                            : svgNode(pl.uri === LIKED_KEY ? ICONS.heart : ICONS.playlist),
                        h(OpenHint)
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
                                          updateOverlay({ tab: "copies", copiesOf: pl.uri });
                                      },
                                  },
                                  svgNode(ICONS.copies),
                                  copies
                              )
                            : null
                    ),
                    h(LockButton, { on, onToggle: toggle })
                );
            }

            return h(
                "div",
                { className: "tp-main tp-lists" },
                h(Header, {
                    title: t("tabPlaylists"),
                    subtitle: t("playlistsSummary", { count: all.length, locked }),
                    info: `${t("lockHint")} ${t("protectedDesc")}`,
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
                            placeholder: t("playlistsSearch"),
                            "aria-label": t("playlistsSearch"),
                            value: query,
                            onChange: (e) => setQuery(e.target.value),
                        })
                    ),
                    h(
                        "button",
                        {
                            type: "button",
                            className: "tp-tool",
                            title: t("onlyLocked"),
                            "aria-label": t("onlyLocked"),
                            "aria-pressed": onlyLocked,
                            onClick: () => setOnlyLocked(!onlyLocked),
                        },
                        svgNode(ICONS.lockClosed),
                        locked
                    ),
                    h(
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
                    { className: "tp-scroll" },
                    !loaded
                        ? h(EmptyState, { icon: ICONS.spinner, text: t("scanning") })
                        : shown.length === 0
                          ? h(EmptyState, {
                                icon: needle ? ICONS.emptySearch : ICONS.lockOpen,
                                text: needle ? t("historyNoMatch") : t("noLocked"),
                            })
                          : h(
                                "div",
                                { className: grid ? "tp-pl-grid" : "tp-pl-list" },
                                ...shown.map(card)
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
        function Guide({ first, shortcut, onDragStart, fitContent }) {
            const buttonRef = useRef(null);
            const bodyRef = useRef(null);
            // Every shortcut is in sight without scrolling.
            React.useLayoutEffect(() => fitContent(bodyRef.current, 420), []);
            useEffect(() => {
                buttonRef.current.focus({ preventScroll: true, focusVisible: false });
            }, []);
            const rows = [
                [shortcutKeys(shortcut), t("shortcutDesc")],
                [[t("keySpace")], t("keyTick")],
                [["P"], t("keyLock")],
                [["O"], t("keyOpen")],
                [["Esc"], t("keyClose")],
                [[t("keyRightClick")], t("keyMenu")],
            ];
            function done() {
                updateOverlay({ guide: null });
                if (first) openPanelForCurrentTrack();
            }
            return h(
                "div",
                { className: "tp-guide", role: "dialog", "aria-label": t("keysAll") },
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

        function ShortcutSetting({ value }) {
            const [listening, setListening] = useState(false);
            function onKeyDown(e) {
                if (!listening) return;
                if (e.key === "Tab") return;
                e.preventDefault();
                e.stopPropagation();
                const shortcut = e.key === "Backspace" ? "" : shortcutOf(e.nativeEvent);
                if (e.key !== "Escape") {
                    if (shortcut === null) return; // wait for a usable key
                    updatePrefs({ shortcut });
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
                    "aria-description": t("shortcutDesc"),
                    onKeyDown,
                    onBlur: () => setListening(false),
                },
                h(
                    "span",
                    null,
                    h(
                        "span",
                        { className: "tp-toggle-title" },
                        t("shortcutLabel"),
                        h(Info, { text: t("shortcutDesc"), inButton: true })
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
                    { className: "tp-tiles" },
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

        const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        // Counts up from zero.
        function CountUp({ value, delay = 0, time = 900 }) {
            const [shown, setShown] = useState(() => (still() ? value : 0));
            useEffect(() => {
                if (still()) return;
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
                    title: t("settingsTitle"),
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
                        h(ShortcutSetting, { value: prefs.shortcut }),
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
        }) {
            return h(
                "button",
                {
                    type: "button",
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
                              icon: ICONS.track,
                              label: t("tabPurge"),
                              active: state.tab === "purge",
                              onClick: handleSelectPurge,
                          }),
                          h(RailButton, {
                              icon: ICONS.library,
                              label: t("tabPlaylists"),
                              active: state.tab === "playlists",
                              onClick: () => updateOverlay({ tab: "playlists" }),
                          }),
                          h(RailButton, {
                              icon: ICONS.copies,
                              label: t("tabCopies"),
                              active: state.tab === "copies",
                              onClick: () => updateOverlay({ tab: "copies", copiesOf: null }),
                          }),
                          h(RailButton, {
                              icon: ICONS.history,
                              label: t("tabHistory"),
                              active: state.tab === "history",
                              onClick: () => updateOverlay({ tab: "history" }),
                          }),
                          h(RailButton, {
                              icon: ICONS.stats,
                              label: t("tabStats"),
                              active: state.tab === "stats",
                              onClick: openStats,
                          }),
                          h(RailButton, {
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
                        ? h(PlaylistsView, { prefs, refreshing, ...viewProps })
                        : state.tab === "copies"
                          ? h(CopiesView, {
                                slice,
                                only: state.copiesOf,
                                guards: prefs.protectedPlaylists,
                                refreshing,
                                ...viewProps,
                            })
                          : state.tab === "stats"
                            ? h(StatsView, viewProps)
                            : h(HistoryView, viewProps),
                state.guide
                    ? h(Guide, {
                          first: state.guide === "first",
                          shortcut: prefs.shortcut,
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
                const timer = setTimeout(() => {
                    window.addEventListener("mousedown", onMouseDown);
                }, 0);

                return () => {
                    clearTimeout(timer);
                    window.removeEventListener("keydown", onKeyDown);
                    window.removeEventListener("mousedown", onMouseDown);
                };
            }, [state.open]);

            if (!state.open) return null;

            return h(
                "div",
                { ref: containerRef },
                h(UnifiedWindow, {
                    // The layouts have their own sizes.
                    key: skin === "slice" ? "slice" : "classic",
                    state,
                    skin,
                    prefs,
                    interactingRef,
                })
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

        const copies = new Spicetify.ContextMenu.Item(
            t("copiesMenu"),
            ([uri]) => updateOverlay({ open: true, tab: "copies", copiesOf: uri }),
            (uris) =>
                Array.isArray(uris) && uris.length === 1 && playlistIndex.playlists.has(uris[0]),
            ICONS.menu
        );

        menuItems = [context, copies, profile];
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
        if (!key) return null;
        const held = ["ctrl", "alt", "shift", "meta"].filter((name) => e[`${name}Key`]);
        return [...held, key].join("+");
    }

    function onShortcut(e) {
        if (!userPrefs.shortcut || e.repeat || e.defaultPrevented) return;
        if (e.target?.isContentEditable || e.target?.closest?.("input, textarea, select")) return;
        if (shortcutOf(e) !== userPrefs.shortcut) return;
        e.preventDefault();
        if (overlayState.open) closeOverlay();
        else openPanelForCurrentTrack();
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

    function init() {
        window.addEventListener("keydown", onShortcut);
        detectLocale();
        stats.init();
        injectStyles();
        mountOverlay();
        subscribeToSpotifyEvents();
        observeNowPlayingBar();
        refreshCurrentTrackLiked();
        setTimeout(showGuideOnce, GUIDE_DELAY_MS);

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
