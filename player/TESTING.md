# Tests

| Ebene | Befehl | Umfang |
|---|---|---|
| Texte | `npm run i18n` | jeder Schlüssel hat eine englische Fassung |
| Typen, Lint | `npm run typecheck`, `npm run lint` | TypeScript strict, ESLint ohne Warnungen |
| Frontend | `npm test` | Uhr, Coverflug, Farben, Equalizer, Übergänge, Rückblick, Suche, Navigation, Einstellungen, Wortmaske, Umbruch |
| Rust | `npm run clippy`, `npm run test:rust` | Audiokern, Analyse, Sitzung, Datenbank, Scan, Feeds, Palette, Spotify gegen Gegenserver, Player mit stummer Senke |
| Ende zu Ende | `npm run test:e2e` | die gebaute App über das DevTools-Protokoll |
| Messung | `npm run bench` | siehe PERFORMANCE.md |

Stand 30. Dezember 2026: 104 Rust-, 53 Frontend- und 101 End-to-End-Tests bestanden.

Einzelne E2E-Gruppen: `npm run test:e2e -- text system`. Gruppen: `uebergaenge`, `text`, `bibliothek`, `dateien`, `ansichten`, `spotify`, `funktionen`, `system`. Mit `SHOTS=<Ordner>` legen `funktionen`, `dateien` und `spotify` Bilder ab. Mehr als drei Gruppen gleichzeitig verfälschen zeitkritische Tests. `dateien` erzeugt seine Audiodateien mit ffmpeg.

Testläufe öffnen das Fenster bei −20000 Pixeln, ohne Fokus und Taskleiste, mit stummer Senke und eigenem Datenordner. Liegt das Fenster doch auf einem Bildschirm, bricht der Lauf ab.

## Abnahmepunkte aus dem Bauplan

| Punkt | Nachweis |
|---|---|
| 1 Geometrie, letzte Listenzeile | `uebergaenge` misst Leiste, Begrüßung, Cover. `bibliothek` scrollt ans Ende |
| 2 Sitzung, doppelte Titel, Objekt ohne Bild | `bibliothek`, `system` (Zeit im Mini-Player), Demostück „Warteraum“ ohne Cover |
| 3 Ein Cover bei 0/25/50/75/100 %, zehn Wechsel, Palette | `uebergaenge`, zusätzlich `flight.test.ts` |
| 4 Wortmaske, Sprung, 50 % | `text`, Tempo in `dateien` |
| 5 Playlist, Rückgängig, Neustart | `bibliothek` |
| 6 14 Modi, fehlender Text, Escape | `text`, `uebergaenge` |
| 7 Größen, große Schrift, Tastatur | `ansichten` (neun Größen, drei Skalierungen), `system` |

## Audiokern mit bekannten Signalen

- Resampler: über 60 dB Störabstand bei 1 kHz, 44,1 → 48 kHz
- Zeitdehnung: 440 Hz bleiben 440 Hz bei Tempo 0,75, 1,5 und 2
- Lautheit: Sinus mit −23 dBFS ergibt −23 LUFS (EBU Tech 3341)
- Tempo: vier Demostücke mit 104 bis 132 BPM auf 0,1 BPM genau, Taktanfang unter 30 ms
- Limiter: Spitzen mit vierfachem Pegel bleiben unter der Grenze

## Von Hand

`node tests/e2e/spotify-sdk.mjs` lädt das echte Web Playback SDK und erwartet, dass Spotify den erfundenen Zugang ablehnt.

`node tests/e2e/update.mjs` fragt den echten Update-Kanal ab, lädt eine neuere Version und prüft den Knopf. Es installiert nichts.

`node tests/e2e/system.mjs` prüft das Symbol im Infobereich und globale Tasten am echten System.

`node tests/e2e/shots.mjs <Ordner> [Filter]` erzeugt Bilder aller Ansichten bei 1280 × 800 für den Vergleich mit den Referenzen.
