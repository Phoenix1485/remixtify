# Remixtify

Musikplayer für lokale Musik und Spotify unter Windows 11 mit eigenem Audiokern in Rust und einer Liquid-Glass-Oberfläche. Keine Telemetrie. Für lokale Musik braucht es kein Konto.

Das Projekt setzt den Bauplan `Spotify-Redesign.md` um. Der frühere Spotify-Patcher (V1) liegt im Branch `v1`.

## Starten

Voraussetzungen: Node.js 22, Rust ab 1.90, unter Windows die C++-Buildtools und WebView2 (in Windows 11 enthalten).

```powershell
cd player
npm install
npm run app:dev      # Entwicklung mit Live-Reload
npm run app:build    # Release und Installer unter src-tauri/target/release/bundle/nsis
```

Beim ersten Start bietet die App einen Musikordner oder vierzehn auf dem Gerät erzeugte Demostücke an.

## Updates

Die App fragt kurz nach dem Start und danach alle sechs Stunden bei GitHub Pages nach einer neuen Version, lädt sie im Hintergrund und zeigt oben den Knopf „Update“. Installiert wird erst nach Bestätigung. Abschalten: Einstellungen, Info. Dabei geht nur eine normale HTTPS-Anfrage an GitHub, ohne Kennung.

Jeder Push auf `main`, der die App ändert, baut über `.github/workflows/release.yml` die Version `2.0.<Laufnummer>`, legt das Release an und aktualisiert `latest.json`. Das Paket ist mit dem Schlüssel aus dem Secret `TAURI_SIGNING_PRIVATE_KEY` signiert.

## Prüfen

```powershell
npm run check        # Texte, Typen, Lint, Frontend-Tests, Clippy, Rust-Tests
npm run test:e2e     # steuert die gebaute App, stumm und außerhalb des Bildschirms
node tests/e2e/system.mjs  # Infobereich und globale Tasten, von Hand
npm run bench        # misst Start, Speicher, CPU, GPU und Bildzeiten
```

## Funktionen

**Bibliothek** · Startseite, Suche, Schnellsuche (Strg+K), Vollansicht mit Liste, Raster, Filtern, Pins und Ordnern, Lieblingssongs, Playlists mit Editor, intelligente Playlists nach Regeln, Alben, Interpreten, Titeldetails mit Credits, „Ähnliches hören“, Verlauf, Profil, Rückblick.

**Lokale Dateien** · Ordner einlesen, Drag-and-drop, verschobene Dateien wiedererkennen, Duplikate, Tags und Cover bearbeiten, Hörbücher mit Kapiteln und Lesezeichen, Podcasts über RSS. Formate: MP3, FLAC, WAV, M4A/M4B (AAC, ALAC), OGG Vorbis.

**Wiedergabe** · Eine Sitzung für alle Fenster, Warteschlange mit eigenen Eintrags-IDs, Shuffle, Wiederholung, lückenlose Übergänge, Endlos-Wiedergabe mit ähnlichen Titeln, Weiterspielen im Infobereich, globale Tasten, Sleep-Timer mit Ausblendung, Tempo für Gesprochenes, Ausgabegerät, Medientasten des Systems, Mini-Player, Vollbild.

**Klang** · Equalizer Basic (6 Bänder) und Pro (8 Bänder mit Frequenz, Verstärkung, Güte), Spektrum, eigene Presets, Vorverstärker, Limiter, fünf Effekte, 22 Presets, Lautheitsangleichung, Crossfade, Beatmatching, Übergangseditor mit elf Voreinstellungen und Vorschau, DJ-Mix nach Tempo und Tonart, Erkennung von Tempo und Tonart.

**Darstellung** · 30 Player-Designs, 14 Kinomodi, wortgenaue Texte mit 32 Kombinationen, Farben aus dem Cover, Design-Editor, Themes als JSON, DJ-Modus im Takt der Musik, Player unten oder rechts, Modi Liquid Glass, Classic, OLED Schwarz und Performance, Deutsch und Englisch.

**Spotify** · Anmelden und die eigenen Playlists, Alben, Interpreten und Lieblingssongs direkt in der App hören, dazu Suche im Katalog, Herz, Warteschlange und Gerätewechsel. Songtexte, Player-Designs, Kinomodi, Verlauf, Rückblick, Mini-Player und Discord-Status gelten auch hier, die Suche findet lokale Musik und Spotify zusammen. Nötig sind Premium und eine eigene Client-ID, die App führt durch die Einrichtung.

**Handy** · Fernbedienung im eigenen WLAN per QR-Code: Steuerung, Warteschlange, Suche. Aus, bis du sie einschaltest.

**Sicherung** · Playlists, Verlauf, Texte und Einstellungen in einer Datei, auch für den Umzug auf einen anderen Rechner. Rückblick als Bild.

**Discord und ListenBrainz** · Status mit eigener Anwendungs-ID, Hörverlauf mit eigenem Zugang. Beides aus, bis du es einrichtest.

## Dokumentation

| Datei | Inhalt |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Aufbau, Datenfluss, Entscheidungen, Spotify-Grenzen |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Maße, Farben, Material, Begründungen, alle 30 Designs |
| [ANIMATIONS.md](ANIMATIONS.md) | Kurven, Dauern, Coverflug, Kinomodi |
| [SETTINGS.md](SETTINGS.md) | Jede Einstellung mit Wertebereich |
| [PERFORMANCE.md](PERFORMANCE.md) | Messwerte und Bedingungen |
| [TESTING.md](TESTING.md) | Testebenen und Abnahme |
| [LIMITATIONS.md](LIMITATIONS.md) | Bekannte Einschränkungen |
| [ROADMAP.md](ROADMAP.md) · [PROGRESS.md](PROGRESS.md) | Phasen und Stand |

## Tasten

Leertaste Wiedergabe · Strg+K Schnellsuche · Strg+F Suchfeld · L Text · Q Warteschlange · F Kino · F11 Vollbild · M stumm · S Shuffle · R Wiederholung · H Herz · ←/→ fünf Sekunden im großen Player · Strg+←/→ Titelwechsel · Strg+↑/↓ Lautstärke · Alt+←/→ Seitenverlauf · Alt+↑/↓ Zeile verschieben · Esc oberste Ebene schließen
