# Fortschritt

Stand 30. Dezember 2026. Alle Phasen aus ROADMAP.md sind umgesetzt.

| Phase | Stand | Nachweis |
|---|---|---|
| 0 Analyse | fertig | 27 Referenzbilder verglichen, Developer Policy gelesen. TikTok ohne Anmeldung nicht abrufbar |
| 1 Audiokern | fertig | 27 Rust-Tests im Audiokern, 86 insgesamt |
| 2 Sitzung und Daten | fertig | Neustart-Test, Migrationen |
| 3 Quellen | fertig, Spotify und Discord ohne echtes Konto | Gegenserver-Tests, E2E `spotify`, echtes SDK bis zur Anmeldung |
| 4 Fenster und Layout | fertig | Geometrietest |
| 5 Übergänge | fertig | 0/25/50/75/100 %, zehn Wechsel |
| 6 Player-Designs | fertig, 30 | alle übersetzen und zeichnen |
| 7 Text und Kino | fertig, 32 und 14 | E2E `text` |
| 8 Klang und Mix | fertig | E2E `system` |
| 9 Personalisierung | fertig | Import prüft Werte |
| 10 System | fertig | Mini-Player zeigt dieselbe Zeit |
| 11 Leistung | gemessen | PERFORMANCE.md |
| 12 Qualität | fertig | TESTING.md |
| 13 Auslieferung | NSIS-Installer ohne Windows-Zertifikat, Updates über GitHub | `src-tauri/target/release/bundle/nsis` |

## Unterwegs gefunden und behoben

- Bild blieb beim Moduswechsel verschwunden, wenn die Kinoansicht noch lud. Der Coverflug ersetzt jetzt wartende Ziele.
- Der dunkle Hof hinter der Steuerung lag unter der Szene. Gemessener Kontrast stieg von 1,2:1 auf mindestens 6,1:1.
- Gespeicherte Übergänge weit vor dem Titelende griffen nicht, weil der Folgetitel zu spät geladen wurde.
- Klick auf eine Textzeile konnte durch Rundung die Zeile davor markieren.
- M4B-Kapitel fehlten, der Container-Leser liefert sie nicht. Eigener Leser für die Nero-Liste.
- Testfenster lag sichtbar auf dem Bildschirm. Jetzt außerhalb, mit Prüfung bei jedem Start.
- Beim schnellen erneuten Öffnen der Schnellsuche blieb der alte Suchbegriff stehen.
- Die Speichermessung lief endlos, wenn Windows eine Prozessnummer neu vergeben hatte. Kinder zählen jetzt nur noch einmal und nie, wenn sie älter sind als ihre Eltern.
- Zwei schnelle Änderungen am Equalizer konnten sich gegenseitig überschreiben.
- Knöpfe der Leiste lagen zwischen 1100 und 1366 Pixeln übereinander.
- Die Vinylrillen wurden pro Bild neu gezeichnet. Seitenleiste und Bibliothek waren nicht virtualisiert.

## Offen für dich

1. Spotify-Client-ID und Discord-Anwendungs-ID eintragen und die Verbindungen einmal echt ausprobieren.
2. Vor einer Weitergabe mit Spotify-Anbindung die Zustimmung nach III.11 klären.
3. Installer mit einem Windows-Zertifikat signieren.
4. Den Update-Schlüssel sichern. Ohne ihn nehmen installierte Apps keine Updates mehr an.

## Weiterarbeiten

- Oberfläche: `npm run app:dev`. Einstieg `src/App.tsx`, Navigation `src/state/ui.ts`, Coverflug `src/lib/flight.ts`.
- Neues Player-Design: Eintrag in `src/looks/index.ts`, Texte in `src/lib/en.ts`, sonst nichts.
- Neuer Kinomodus: Komponente in `src/cinema/scenes.tsx`, Eintrag in `src/cinema/modes.ts`.
- Neue Musikquelle: Modul unter `src-tauri/src/providers`, Fähigkeiten in `providers/mod.rs`.
- Datenbankänderung: weitere Zeile in `MIGRATIONS` (`db.rs`), bestehende nie ändern.
