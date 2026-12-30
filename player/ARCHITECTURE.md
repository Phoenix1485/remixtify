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
| `online.rs` | Songtexte aus LRCLIB |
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
| Songtexte, Player-Designs, Kino | ja | ja | nein | ja |
| Verlauf, Rückblick | ja | ja | Position | ja, laut Spotify |

Grundlage ist die [Spotify Developer Policy](https://developer.spotify.com/policy), Fassung mit Gültigkeit ab 7. Januar 2027: III.5 Songtexte und andere Dienste, III.6 Synchronisation mit Bildern, III.7 Mischen und Überblenden, III.11 Nachbau der Kernoberfläche ohne schriftliche Zustimmung, III.13 Auswertung, VI.2 Namensgebung. Spotify-Titel laufen nie durch die eigene Engine.

**Bewusste Abweichung.** Auf Wunsch des Projektinhabers gelten Songtexte, Player-Designs, Kinomodi und die Auswertung im Rückblick auch für Spotify-Titel. Das widerspricht III.5, III.6 und III.13 der Policy und den Gestaltungsregeln für Cover. Spotify kann dafür die Client-ID sperren.

**Wiedergabe.** `state/spotify.ts` lädt `sdk.scdn.co/spotify-player.js` erst beim ersten Spotify-Titel und nur im Hauptfenster. Die App meldet sich damit als Spotify-Gerät „Remixtify“ an, gestartet wird über die Web API. `receive` macht aus dem laufenden Titel über `showForeign` einen gewöhnlichen `Track` mit negativer Nummer. Player, Text, Kino, Warteschlange, Farben und Tastenkürzel arbeiten dadurch ohne Sonderwege damit, `external` leitet die Bedienung an Spotify weiter. Es spielt immer nur eine Quelle.

**Cover.** `Covers::add_guest` hält die letzten 60 Spotify-Cover im Arbeitsspeicher. So können Farben und Szenen damit rechnen, auf der Platte landet nichts.

**Bewegung und DJ-Modus.** `audio/loopback.rs` misst über die Prozessaufnahme von Windows den Ton der eigenen WebView, nur solange Spotify spielt und eine sichtbare Ansicht Pegel braucht. Andere Programme sind nicht enthalten, gespeichert wird nichts. `spectrum.rs` berechnet daraus Bänder, Bass und Schläge, für lokale Musik aus dem eigenen Signal. Der DJ-Modus zeichnet damit `DjBackdrop` und gibt allen Szenen über `uPunch` einen Stoß. Lässt sich nichts messen, bewegt eine ruhige Welle die Szenen.

**Player rechts.** `SidePlayer` ersetzt ab 1100 Pixeln Breite die untere Leiste. Die Reihenfolge der Spotify-Warteschlange kennt keine Schnittstelle, deshalb übergibt `takePlan` sie beim nächsten Titelwechsel als neue Liste.

**Verlauf und Meistgehörtes.** `syncPlays` übernimmt die letzten 50 Wiedergaben von Spotify in die Tabelle `spotify_plays`, beim Start, nach jedem Titel und alle zehn Minuten. `state/plays.ts` legt sie mit den lokalen zusammen. Meistgehörtes kommt von Spotify (`/me/top`), ohne diese Freigabe aus dem Verlauf. Abmelden löscht die Einträge.

**Suche.** `state/find.ts` mischt beide Quellen. Was lokal vorliegt, erscheint nur einmal und trägt den Hinweis „Lokal“.

**Befehle von außen.** Infobereich, globale Tasten und Handy laufen alle durch `control.rs`. Spielt Spotify, geht der Befehl als Ereignis an die Oberfläche, sonst direkt an den Player.

**Fernbedienung.** `remote.rs` liefert eine einzelne Seite und eine kleine Schnittstelle. Jede Anfrage braucht den 128-Bit-Schlüssel aus dem QR-Code, er steht hinter `#` und damit in keinem Protokoll. Beenden und Fenster öffnen sind von dort gesperrt.

**Intelligente Playlists.** Gespeichert sind nur Regeln. `lib/smart.ts` füllt daraus beim Laden `items`, alle Ansichten behandeln sie wie andere Playlists.

**Endlos und DJ-Mix.** `similar.rs` hängt Vorschläge an die Warteschlange, sobald sie leerläuft, markiert mit `auto`. Der DJ-Mix ordnet in `lib/djmix.ts`, die Übergänge wählt `dj_transition` im Mixer. Eigene, gespeicherte Übergänge gehen vor.

**Mini-Player.** Der Spotify-Player lebt im Hauptfenster, `state/relay.ts` überträgt Stand und Tasten.

**Songtexte.** `online.rs` fragt LRCLIB nach Interpret, Titel, Album und Dauer, liest Wort- und Zeilenzeiten und legt Treffer in der Datenbank ab. Zeitmarken gelten nur, wenn die Dauer auf drei Sekunden passt. Eigener Text geht immer vor. Gesucht wird vom genauen Titel über jeden Interpreten bis zur anderen Fassung. `TapSync` setzt Zeitmarken im Takt der Leertaste.

**Bibliothek.** Playlists, Alben, Interpreten und Lieblingssongs liegen nur im Arbeitsspeicher und verschwinden beim Abmelden. Das Backend lässt nur eine feste Liste von Lesepfaden zu und erneuert den Zugang nie doppelt.

Anmeldung: Authorization Code mit PKCE im Systembrowser, Rückleitung auf `127.0.0.1` mit zufälligem Port, Prüfung von `state`. Das Refresh-Token liegt im Anmeldeinformationsspeicher des Betriebssystems, das Access-Token nur im Speicher.

**Vor einer Veröffentlichung klären:** Wer die App mit Spotify-Anbindung weitergibt, braucht nach III.11 vermutlich eine schriftliche Zustimmung, weil die Oberfläche einem Musikclient entspricht. Für den eigenen Gebrauch gilt der Personal-Zugang: der Inhaber der Client-ID und bis zu fünf eingetragene Konten. Ohne Spotify-Anbindung stellt sich die Frage nicht.
