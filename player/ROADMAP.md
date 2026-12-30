# Roadmap

Remixtify ist ein lokaler Musikplayer mit Rust-Audiokern und einer Oberfläche nach dem Bauplan `Spotify-Redesign.md`.

Das bestehende Projekt Remixify im Wurzelverzeichnis bleibt unverändert. Es passt ein fremdes Programm an, Remixtify ist ein eigenständiges.

## Phasen

| Phase | Inhalt | Abnahme |
|---|---|---|
| 0 Analyse | Bauplan, HTML-Studie, 27 Referenzbilder, Spotify-Richtlinie | Entscheidungen in ARCHITECTURE.md |
| 1 Audiokern | Dekodierung, Resampling, Zeitdehnung, EQ, Limiter, Übergänge, Analyse | Rust-Tests mit bekannten Signalen |
| 2 Sitzung und Daten | Queue, Shuffle, Wiederholung, SQLite, Scan, Verlauf, Wiederherstellung | Neustart behält Reihenfolge und Pins |
| 3 Quellen | Local, Demo, Feed, Spotify mit Bibliothek und Wiedergabe | Spotify bleibt außerhalb der eigenen Audiokette |
| 4 Fenster und Layout | Geometrie bei 1280 × 800, Seitenleiste, Leiste, Navigation | Vergleich mit Referenzbildern |
| 5 Übergänge | Cover zwischen Leiste, Player, Text und Kino | In jedem Zustand genau ein Cover |
| 6 Player-Designs | 6 aus der Referenz, 24 eigene | Jede Szene übersetzt und zeichnet |
| 7 Text und Kino | Wortmaske, 32 Kombinationen, 14 Modi | Halbe Wortzeit füllt halbe Wortbreite |
| 8 Klang und Mix | Equalizer Basic/Pro, Übergangseditor, Rückblick | Kurve im Editor entspricht der Engine |
| 9 Personalisierung | Design-Editor, Themes als JSON | Import prüft Typ und Wertebereich |
| 10 System | Mediensteuerung, Mini-Player, Discord, Geräte, Timer | Beide Fenster zeigen dieselbe Zeit |
| 11 Leistung | Performance-Modus, Messungen | PERFORMANCE.md mit Messwerten |
| 12 Qualität | Unit-, Rust- und End-to-End-Tests, sieben Auflösungen, Skalierungen | TESTING.md |
| 13 Auslieferung | Installer, Dokumentation | NSIS-Paket startet |

Den Stand je Phase führt PROGRESS.md.
