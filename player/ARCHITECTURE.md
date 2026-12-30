# Architektur

```
React-Oberfläche ──invoke──▶ commands.rs ──▶ Player ──Cmd──▶ Audio-Thread ──Ringpuffer──▶ Gerät
        ▲                                     │  ▲                │
        └───────────── Ereignisse ────────────┘  └── EngineEvent ─┘
                                              │
                                           SQLite
```

## Entscheidungen

**Tauri statt nativer WGPU-Oberfläche.** Geprüft wurde beides anhand der Anforderungen. Eine WGPU-Oberfläche käme ohne die Hilfsprozesse der WebView aus und läge beim Speicher deutlich niedriger. Dagegen stehen Textsatz mit wortweisen Masken, Umbruch und Kursiven, Eingabefelder mit IME, Bildschirmleser, Virtualisierung und Kontextmenüs. Das alles müsste neu entstehen, und genau diese Teile machen den Player aus. Der Preis ist der Speicher der WebView (Werte in PERFORMANCE.md). Aufwendige Hintergründe laufen als WebGL-Shader direkt auf der Grafikeinheit, der Ton vollständig in Rust. Wer die Oberfläche später nativ bauen will, kann Audiokern, Sitzung, Datenbank und Quellen unverändert weiterverwenden.

**WebGL2 statt WebGPU.** Die Szenen sind reine Fragment-Shader ohne Compute-Anteil. WebGPU brächte hier nichts, WebGL2 läuft auch auf älteren Treibern.

**Sitzung in Rust.** Queue, Shuffle, Wiederholung und Position liegen im Backend. Hauptfenster und Mini-Player zeigen denselben Zustand, und ein geschlossenes Fenster ändert nichts am Ton.

**Eigene DSP statt weiterer Bibliotheken.** Resampler, Zeitdehnung, Filter, Limiter und Analyse sind zusammen rund 1000 Zeilen und mit bekannten Signalen getestet.

## Rust (`src-tauri/src`)

| Modul | Aufgabe |
|---|---|
| `audio/source.rs` | `Source`-Schnittstelle, Dekodierung über Symphonia, Kapitel |
| `audio/synth.rs` | Demostücke als reine Funktion der Zeit, Sprünge sind samplegenau |
| `audio/resample.rs` | Sinc-Resampler, WSOLA-Zeitdehnung |
| `audio/mixer.rs` | Zwei Decks, Übergangskurven, Beatmatching, lückenloser Anschluss |
| `audio/dsp.rs` | Equalizer, Effekte, Vorverstärker, Limiter |
| `audio/analysis.rs` | Lautheit (BS.1770), Tempo, Taktanfang, Tonart, Wellenform |
| `audio/engine.rs`, `output.rs` | Audio-Thread, sperrfreier Ausgabepuffer, Geräte |
| `session.rs` | Reihenfolge und Queue ohne Seiteneffekte |
| `player.rs` | Verbindet Sitzung, Engine, Datenbank, Timer, Verlauf |
| `db.rs` | SQLite mit Migrationen |
| `providers/` | Local, Demo, Feeds, Spotify |
| `covers.rs`, `palette.rs` | Vorschaubilder, Farben in OKLab |
| `update.rs` | Suche, Download und signaturgeprüfte Installation neuer Versionen |
| `windows.rs`, `media.rs`, `discord.rs`, `perf.rs` | Systemanbindung |

Der Audiocallback liest nur Atomics und einen Ringpuffer. Ein Sprung setzt eine Zählmarke, ab der alte Frames verworfen werden. Die Position rechnet die Pufferlatenz heraus. Zwei Sekunden nach einer Pause hält der Stream an.

## Oberfläche (`src`)

| Ordner | Aufgabe |
|---|---|
| `lib/` | Uhr, Bildschleife, Coverflug, WebGL, Farben, Equalizer- und Übergangsrechnung |
| `state/` | Zustand-Stores für Sitzung, Bibliothek, Navigation, Einstellungen |
| `shell/` | Seitenleiste, Kopfzeile, Leiste, Queue, Seiten, Tastatur |
| `views/` | Ansichten |
| `stage/`, `looks/`, `cinema/` | Großer Player, Text, 30 Szenen, 14 Kinomodi |
| `overlays/` | Schnellsuche, Übergangseditor, Rückblick, Dialoge |

`lib/clock.ts` interpoliert zwischen den sekündlichen Meldungen des Backends auf der monotonen Uhr. `lib/ticker.ts` ist die einzige Bildschleife. Sie läuft nur mit Abonnenten und nie bei verstecktem Fenster. Zeitspur, Wortmasken und Uhren schreiben direkt ins DOM, React rendert dafür nicht.

## Quellen und Spotify

Jede Quelle meldet ihre Fähigkeiten (`providers/mod.rs`). Die Übersicht steht in der App unter Einstellungen, Info.

| | Lokal | Demo | Feed | Spotify |
|---|---|---|---|---|
| Eigene Wiedergabe | ja | ja | ja, nach dem Laden | ja, über das Web Playback SDK |
| Equalizer, Effekte | ja | ja | ja | nein |
| Übergänge, Mischen | ja | ja | nein | nein |
| Songtexte, Bilder im Takt | ja | ja | nein | nein |
| Verlauf, Rückblick | ja | ja | Position | nein |

Grundlage ist die [Spotify Developer Policy](https://developer.spotify.com/policy), Fassung mit Gültigkeit ab 7. Januar 2027: III.5 Songtexte und andere Dienste, III.6 Synchronisation mit Bildern, III.7 Mischen und Überblenden, III.11 Nachbau der Kernoberfläche ohne schriftliche Zustimmung, III.13 Auswertung, VI.2 Namensgebung. Deshalb laufen Spotify-Titel nie durch die eigene Engine, bekommen keine Songtexte, kein Kino und keine Übergänge und erscheinen nicht in Verlauf oder Rückblick. Cover bleiben unbeschnitten, unbewegt und ohne Auflage.

**Wiedergabe.** `state/spotify.ts` lädt `sdk.scdn.co/spotify-player.js` erst nach der Anmeldung und nur im Hauptfenster. Die App meldet sich damit als Spotify-Gerät „Remixtify“ an, gestartet wird über die Web API. Solange Spotify spielt, ersetzt `SpotifyBar` die lokale Leiste, und `external` leitet die Tastenkürzel um. Es spielt immer nur eine Quelle: Startet lokale Musik, pausiert Spotify, und umgekehrt.

**Bibliothek.** Playlists, Alben, Interpreten und Lieblingssongs liegen nur im Arbeitsspeicher und verschwinden beim Abmelden. Das Backend lässt nur eine feste Liste von Lesepfaden zu und erneuert den Zugang nie doppelt.

Anmeldung: Authorization Code mit PKCE im Systembrowser, Rückleitung auf `127.0.0.1` mit zufälligem Port, Prüfung von `state`. Das Refresh-Token liegt im Anmeldeinformationsspeicher des Betriebssystems, das Access-Token nur im Speicher.

**Vor einer Veröffentlichung klären:** Wer die App mit Spotify-Anbindung weitergibt, braucht nach III.11 vermutlich eine schriftliche Zustimmung, weil die Oberfläche einem Musikclient entspricht. Für den eigenen Gebrauch gilt der Personal-Zugang: der Inhaber der Client-ID und bis zu fünf eingetragene Konten. Ohne Spotify-Anbindung stellt sich die Frage nicht.
