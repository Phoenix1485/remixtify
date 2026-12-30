import { createContext, useContext } from "react"

export const DOWNLOAD = "https://github.com/Phoenix1485/remixtify/releases/latest"
export const REPO = "https://github.com/Phoenix1485/remixtify"

const de = {
  title: "Remixtify: Musikplayer für Windows 11",
  skip: "Zum Inhalt",
  nav: { label: "Hauptmenü", looks: "Designs", lyrics: "Songtexte", sound: "Klang", spotify: "Spotify", get: "Laden", lang: "Switch to English" },
  bar: { label: "Player", play: "Demomusik abspielen", pause: "Pause", next: "Nächster Abschnitt", still: "Animationen anhalten", move: "Animationen fortsetzen", failed: "Dein Browser kann die Demo nicht abspielen." },
  hero: {
    lines: ["Musikplayer", "mit 30", "Gesichtern"],
    text: "Remixtify spielt deine Dateien und dein Spotify unter Windows 11. Das Cover bestimmt die Farben, die Musik bewegt das Bild.",
    get: "Für Windows laden",
    play: "Demo anhören",
    pause: "Demo anhalten",
    fine: "Kostenlos und quelloffen (MIT)",
    swap: "Nächstes Design",
  },
  app: {
    lines: ["Eine Bibliothek", "für alles"],
    text: "Lokale Alben, Spotify-Playlists, Podcasts und Hörbücher liegen nebeneinander. Mit Strg+K durchsuchst du alles auf einmal.",
    alt: "Startseite von Remixtify mit Begrüßung, Playlists, Alben und der Musikleiste unten",
  },
  looks: { lines: ["30 Designs, alle live"], text: "Jeder Streifen ist eine Szene aus der App. Fahr darüber und mach eine auf.", list: "Player-Designs" },
  lyrics: { lines: ["Songtexte im", "Lichtkegel"], text: "Jedes Wort leuchtet auf, wenn es gesungen wird. Fehlt der Text in der Datenbank LRCLIB, fügst du ihn ein und tippst ihn mit der Leertaste mit." },
  cinema: {
    lines: ["14 Kinomodi"],
    text: "Dieselbe Textzeile, jedes Mal anders inszeniert. Für den zweiten Bildschirm oder den Abend auf dem Sofa.",
    modes: ["Textfokus", "Scheibe", "Umlaufbahn", "Bühne", "Tunnel", "Nachrichten"],
    more: "Dazu Cover, Magazin, Musikvideo, Rampenlicht, Glaskarten, Umgebung, Flug und Große Uhr.",
    list: "Gezeigte Kinomodi",
  },
  sound: {
    lines: ["Equalizer zum Anfassen"],
    word: "LAUTER",
    text: "Zieh an den Buchstaben. Jeder steht für ein Band, und die Demomusik klingt sofort anders. In der App gibt es dazu acht Profi-Bänder, vier Effekte und einen Limiter.",
    bass: "Mehr Bass",
    flat: "Neutral",
    band: "Band",
  },
  mix: {
    lines: ["Übergänge wie", "ein Reißverschluss"],
    text: "Remixtify erkennt Tempo und Tonart, gleicht die Takte an und blendet über. Elf Voreinstellungen, jede im Editor verschiebbar.",
    slider: "Übergang von Scherbenlicht zu Glashaus",
    rate: "Glashaus läuft 1,6 % langsamer, damit beide Takte sitzen.",
  },
  files: {
    lines: ["Aus Dateinamen", "werden Alben"],
    text: "Zieh einen Ordner ins Fenster. Remixtify liest Tags und Cover, findet Duplikate und merkt sich, wo ein Hörbuch aufgehört hat.",
    formats: "MP3, FLAC, WAV, AAC, ALAC, OGG Vorbis und M4B mit Kapiteln. Ohne Konto, ohne Telemetrie.",
  },
  sources: {
    lines: ["Lokal oder Spotify"],
    text: "Den Ton von Spotify darf die App messen, aber nicht verändern. Deshalb gehen dort ein paar Dinge nicht.",
    switch: "Musikquelle",
    local: "Eigene Dateien",
    spotify: "Spotify Premium",
    yes: "geht",
    no: "geht nicht",
    rows: [["30 Player-Designs", 1], ["14 Kinomodi", 1], ["Songtexte Wort für Wort", 1], ["Verlauf und Rückblick", 1], ["Mini-Player", 1], ["Discord-Status", 1], ["Equalizer und Effekte", 0], ["Crossfade und Beatmatching", 0], ["Ähnliches hören", 0]] as [string, 0 | 1][],
    noteLocal: "Alles funktioniert, auch ohne Internet.",
    noteSpotify: "Nötig sind Premium und eine eigene Client-ID. Die App führt dich durch die Einrichtung.",
  },
  faq: {
    lines: ["Vor dem Installieren"],
    items: [
      ["Warum warnt Windows beim ersten Start?", "Der Installer hat kein Windows-Zertifikat, deshalb meldet sich SmartScreen. Über „Weitere Informationen“ und „Trotzdem ausführen“ geht es weiter. Der Quellcode liegt offen auf GitHub."],
      ["Wie kommen Updates?", "Die App fragt beim Start und alle sechs Stunden bei GitHub nach und lädt neue Versionen im Hintergrund. Installiert wird erst, wenn du es bestätigst."],
      ["Was schickt die App ins Netz?", "Keine Nutzungsdaten. Sie fragt GitHub nach Updates, LRCLIB nach Songtexten und Spotify nach deiner Musik, wenn du dich anmeldest."],
      ["Was ist aus dem alten Remixtify geworden?", "Version 1 hat das Spotify-Programm umgebaut. Version 2 ist ein eigener Player und fasst Spotify nicht mehr an. Die alte Fassung liegt im Branch v1 und bekommt keine Updates mehr."],
      ["Läuft es auf macOS oder Linux?", "Bisher ist nur Windows 11 gebaut und getestet."],
    ],
  },
  end: { lines: ["Hol dir", "Remixtify"], text: "Für Windows 11, rund 8 MB.", get: "Für Windows laden" },
  foot: { note: "Inoffizielles Projekt, nicht mit Spotify verbunden. Alle gezeigten Titel und Cover sind Demos aus der App.", code: "Quellcode", versions: "Versionen", license: "MIT-Lizenz" },
  log: {
    title: "Versionen",
    text: "Version 2 erscheint auf GitHub. Darunter steht das Archiv der früheren Versionen.",
    releases: "Versionen auf GitHub ansehen",
    archive: "Archiv",
    back: "Zur Startseite",
    loading: "Lädt das Archiv.",
    error: "Das Archiv ist gerade nicht erreichbar. Die aktuellen Versionen stehen auf GitHub.",
    retry: "Noch einmal laden",
    empty: "Im Archiv liegt noch nichts. Die aktuellen Versionen stehen auf GitHub.",
    risk: "Hinweis",
    related: "Verwandt",
  },
}

export type Copy = typeof de

const en: Copy = {
  title: "Remixtify: music player for Windows 11",
  skip: "Skip to content",
  nav: { label: "Main menu", looks: "Designs", lyrics: "Lyrics", sound: "Sound", spotify: "Spotify", get: "Download", lang: "Auf Deutsch umschalten" },
  bar: { label: "Player", play: "Play the demo music", pause: "Pause", next: "Next section", still: "Pause animations", move: "Resume animations", failed: "Your browser cannot play the demo." },
  hero: {
    lines: ["Music player", "with 30", "faces"],
    text: "Remixtify plays your files and your Spotify on Windows 11. The cover sets the colours, the music moves the picture.",
    get: "Download for Windows",
    play: "Hear the demo",
    pause: "Pause the demo",
    fine: "Free and open source (MIT)",
    swap: "Next design",
  },
  app: {
    lines: ["One library", "for everything"],
    text: "Local albums, Spotify playlists, podcasts and audiobooks sit side by side. Ctrl+K searches all of them at once.",
    alt: "Remixtify home page with greeting, playlists, albums and the player bar at the bottom",
  },
  looks: { lines: ["30 designs, all live"], text: "Every strip is a scene from the app. Move across and open one.", list: "Player designs" },
  lyrics: { lines: ["Lyrics in", "the beam"], text: "Each word lights up as it is sung. If the LRCLIB database has no lyrics, paste them and tap along with the space bar." },
  cinema: {
    lines: ["14 cinema modes"],
    text: "The same line of lyrics, staged differently each time. For your second screen or an evening on the sofa.",
    modes: ["Text focus", "Disc", "Orbit", "Stage", "Tunnel", "Messages"],
    more: "Plus Covers, Magazine, Music video, Spotlight, Glass cards, Ambient, Flight and Big clock.",
    list: "Cinema modes shown",
  },
  sound: {
    lines: ["An equalizer you can grab"],
    word: "LOUDER",
    text: "Pull the letters. Each one is a band, and the demo music changes right away. The app adds eight pro bands, four effects and a limiter.",
    bass: "More bass",
    flat: "Flat",
    band: "Band",
  },
  mix: {
    lines: ["Transitions that", "zip shut"],
    text: "Remixtify detects tempo and key, lines up the beats and fades across. Eleven presets, each one adjustable in the editor.",
    slider: "Transition from Scherbenlicht to Glashaus",
    rate: "Glashaus plays 1.6% slower so both beats line up.",
  },
  files: {
    lines: ["File names", "become albums"],
    text: "Drop a folder into the window. Remixtify reads tags and covers, finds duplicates and remembers where an audiobook stopped.",
    formats: "MP3, FLAC, WAV, AAC, ALAC, OGG Vorbis and M4B with chapters. No account, no telemetry.",
  },
  sources: {
    lines: ["Local or Spotify"],
    text: "The app may measure Spotify's sound but not change it. That is why a few things do not work there.",
    switch: "Music source",
    local: "Your own files",
    spotify: "Spotify Premium",
    yes: "works",
    no: "does not work",
    rows: [["30 player designs", 1], ["14 cinema modes", 1], ["Lyrics word by word", 1], ["History and recap", 1], ["Mini player", 1], ["Discord status", 1], ["Equalizer and effects", 0], ["Crossfade and beatmatching", 0], ["Play similar songs", 0]],
    noteLocal: "Everything works, even offline.",
    noteSpotify: "You need Premium and your own client ID. The app walks you through the setup.",
  },
  faq: {
    lines: ["Before you install"],
    items: [
      ["Why does Windows show a warning?", "The installer has no Windows certificate, so SmartScreen steps in. Choose “More info” and “Run anyway” to continue. The source code is public on GitHub."],
      ["How do updates arrive?", "The app asks GitHub at launch and every six hours, then downloads new versions in the background. Nothing is installed until you confirm."],
      ["What does the app send?", "No usage data. It asks GitHub for updates, LRCLIB for lyrics and Spotify for your music if you sign in."],
      ["What happened to the old Remixtify?", "Version 1 rebuilt the Spotify app. Version 2 is a player of its own and no longer touches Spotify. The old code stays in the v1 branch without further updates."],
      ["Does it run on macOS or Linux?", "So far only Windows 11 is built and tested."],
    ],
  },
  end: { lines: ["Get", "Remixtify"], text: "For Windows 11, about 8 MB.", get: "Download for Windows" },
  foot: { note: "Unofficial project, not affiliated with Spotify. All songs and covers shown are demos from the app.", code: "Source code", versions: "Versions", license: "MIT license" },
  log: {
    title: "Versions",
    text: "Version 2 is released on GitHub. Below is the archive of earlier versions.",
    releases: "See versions on GitHub",
    archive: "Archive",
    back: "Back to the home page",
    loading: "Loading the archive.",
    error: "The archive is not reachable right now. Current versions are on GitHub.",
    retry: "Load again",
    empty: "The archive is still empty. Current versions are on GitHub.",
    risk: "Note",
    related: "Related",
  },
}

export type Lang = "de" | "en"
export const COPY: Record<Lang, Copy> = { de, en }
export const LangContext = createContext<Lang>("de")
export const useLang = () => useContext(LangContext)
export const useCopy = () => COPY[useLang()]
