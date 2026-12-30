# Leistung

Gemessen am 30. Dezember 2026 mit `npm run bench` an der Release-Fassung. Rohdaten: `docs/bench/`.

**Rechner** · Ryzen 7 5800X (16 Threads), GeForce RTX 4070 Ti, 32 GB, Windows 11, Bildschirm mit 240 Hz. **Bedingungen** · Zeichenfläche 1280 × 800 bei Skalierung 1, stumme Audiosenke. **Während der Messung lief DayZ im Vordergrund.** Die Werte zeigen also den Betrieb neben einem Spiel. Auf einem ruhigen Rechner können sie abweichen, gemessen ist das nicht.

CPU ist der Anteil an allen 16 Threads, GPU der Anteil der 3D-Einheit. Speicher ist der Arbeitssatz, die WebView-Zahl summiert sieben Prozesse und zählt gemeinsam genutzte Seiten mehrfach.

| Zustand | Rust MB | WebView MB | CPU % | GPU % | Bilder/s | p99 ms |
|---|---|---|---|---|---|---|
| Start, nichts läuft | 40 | 442 | 0 | 0,3 | 240 | 4,5 |
| Startseite, Musik läuft | 43 | 461 | 3,8 | 0,6 | 240 | 4,5 |
| Player Vinyl | 43 | 505 | 7,5 | 1,3 | 240 | 4,5 |
| Player Galaxie | 43 | 510 | 3,7 | 1,1 | 240 | 4,5 |
| Player Liquid Glass | 43 | 501 | 4,3 | 0,7 | 240 | 4,5 |
| Player Feuer | 43 | 499 | 4,1 | 1,0 | 240 | 4,5 |
| Player Galaxie, Performance-Modus | 43 | 500 | 3,2 | 0,5 | 240 | 4,6 |
| Textansicht | 42 | 521 | 7,3 | 1,9 | 239 | 4,6 |
| Kino Flug | 43 | 581 | 8,8 | 2,7 | 223 | 4,8 |
| Minimiert, Musik läuft | 42 | 418 | 0,3 | 0 | – | – |

Die Bilder pro Sekunde beschreiben die Bildschleife der Oberfläche. Szenen zeichnen höchstens so oft, wie die Einstellung „Bildrate der Effekte“ erlaubt (Standard 60).

**Start** · Prozessstart bis bedienbare Oberfläche: 1,5 bis 2,3 s bei frischem Datenordner, das schließt das Anlegen des WebView-Profils ein. Die Seite selbst steht nach rund 0,12 s.

**10.000 Titel** · Start 1,7 s, Suche bis zum fertigen Bild 299 ms, Scrollen mit 10.000 px/s bei p99 21 ms, 580 MB WebView, 31 Zeilen im DOM.

## Speicher ab Version 2.0.7

Gemessen am 30. Dezember 2026 bei 2400 × 1350 mit nachgestelltem Spotify-Konto, gleicher Ablauf vorher und nachher. „Privat“ ist der Speicher, der nur der App gehört, dieselbe Zahl wie im Task-Manager. „Summe“ zählt geteilte Seiten je Prozess erneut und ist deshalb viel höher.

| Zustand | privat vorher | privat jetzt | Summe vorher | Summe jetzt |
|---|---|---|---|---|
| Startseite, lokale Musik läuft | 264 MB | 191 MB | 689 MB | 521 MB |
| Nach allen Seiten, Player und Kino, Fenster im Hintergrund | 318 MB | 143 MB | 756 MB | 291 MB |

- Der Spotify-Player samt Kopierschutz (rund 75 MB) lädt erst beim ersten Spotify-Titel und verschwindet zwei Minuten nach dem Wechsel zu lokaler Musik.
- Die JavaScript-Engine läuft auf Speicher statt Tempo eingestellt, ein Reserveprozess entfällt.
- Nach zehn Sekunden im Hintergrund gibt die WebView Speicher ab, Effekte laufen dort mit 15 Bildern.
- Listen laden Spotify-Cover mit 64 statt 300 Pixeln. Der große Player gibt seine Grafik nach zwölf statt sechzig Sekunden frei.

Seitenwechsel laufen im Mittel mit 4,3 bis 5,2 ms je Bild, gemessen über 750 ms bei 240 Hz.

## Was die Messung verändert hat

| Punkt | vorher | nachher | Ursache |
|---|---|---|---|
| Player Vinyl | 160 Bilder/s, GPU 7,2 % | 240 Bilder/s, GPU 1,3 % | Rillen wurden je Bild neu gezeichnet, jetzt eigene Ebene |
| 10.000 Titel, Start | 3,9 s | 1,7 s | Seitenleiste und Bibliothek nicht virtualisiert |
| 10.000 Titel, Speicher | 1010 MB | 580 MB | dieselbe |
| 10.000 Titel, Scrollen p99 | 46 ms | 21 ms | Tooltip-Logik je Zeile entfernt |
| 10.000 Titel, Suche | 479 ms | 299 ms | Schreibweisen werden zwischengespeichert |

Die Vorher-Werte stehen in `docs/bench/2026-12-30-vorher.json` (die Zeilen für 10.000 Titel aus demselben Lauf).

## Mechanismen

- Eine Bildschleife für alles, ohne Abonnenten steht sie. Verstecktes oder minimiertes Fenster stoppt sie, dazu die Pegelanalyse.
- Performance-Modus: halbe Szenenauflösung, 30 Bilder, weniger Partikel, Titelanalyse pausiert. „Automatisch“ schaltet ihn ein, sobald ein anderes Fenster im Vordergrund ist.
- Beim Minimieren bittet die App WebView2, Speicher abzugeben. Zwei Sekunden nach einer Pause ruht der Audiostream.
- Titelanalyse läuft im Windows-Hintergrundmodus für CPU und Datenträger.
- Vorschaubilder in vier Größen statt Originalcovern.

## Nicht gemessen

Schwächere Grafikeinheiten, Akkulaufzeit, Dauerbetrieb über Stunden und der Vergleich mit anderen Playern.

## Speicherlecks

`npm run leak` wechselt je Runde fünf Seiten, drei Ansichten, drei Kinomodi und drei Designs und räumt dann auf. DOM-Knoten (1743) und Listener (708) blieben zwischen Runde 6 und 24 gleich. Der JS-Heap wuchs von 10,2 auf 11,2 MB, der Arbeitssatz der WebView von 544 auf 594 MB und flachte dabei ab. Ein Test über Stunden steht aus.
