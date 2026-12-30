# Bewegung

Zentrale Werte stehen in `src/lib/motion.ts` und als CSS-Variablen in `src/styles`. Das Tempo (50–200 %) skaliert alle, „Reduziert“ kürzt auf höchstens 120 ms und lässt Wege weg.

## Kurven

| Name | Wert | Einsatz |
|---|---|---|
| glide | .22, 1, .36, 1 | Cover, Paneele, Seiten |
| touch | .2, .8, .2, 1 | Hover, Tasten |
| blend | .4, 0, .2, 1 | Szenenwechsel |
| settle, marker | Federn, 0,32 s und 0,28 s | Auswahlflächen |

## Dauern

| Auslöser | Bewegung | ms |
|---|---|---|
| Taste | 1 → 0,96 → 1 | 70 / 120 |
| Hover Cover | 1 → 1,025, Play von +6 px | 170 |
| Herz | 1 → 0,84 → 1,16 → 1 | 260 |
| Filter | Fläche wandert | 190 |
| Seite | alt −8 px, neu von +16 px, zurück gespiegelt | 120 / 240, 35 versetzt |
| Queue | 28 px von rechts | 280 |
| Schnellsuche | −8 px, 98 % | 180 / 120 |
| Kontextmenü | 97 % ab Auslösepunkt | 140 / 95 |
| Titelwechsel | Cover 97 % / 103 %, Text 6 px, Farbe | 300 / 180 / 720 |
| Textzeile zentrieren | gemessener Weg | 380 |

## Der Coverflug

Leiste → Player 420 ms, zurück 320 ms, Player ↔ Text 460 ms, Kino 460 ms.

`src/lib/flight.ts` kennt alle Plätze, an denen das Cover liegen kann. Genau einer ist sichtbar. Beim Wechsel blendet die Klasse Start und Ziel aus und führt eine einzige Kopie in echten Maßen, also ohne Skalierung des Bildinhalts. Im letzten Bild tauschen Kopie und Ziel in derselben Anweisung.

- **Unterbrechen:** Ein neuer Flug startet vom sichtbaren Rechteck. Das gilt auch für die Gegenrichtung.
- **Ziele, die noch nicht da sind:** Der Flug wartet, das alte Cover bleibt sichtbar. Wechselt das Ziel währenddessen, ersetzt es das wartende.
- **Größenänderung:** Das Ziel wird pro Bild neu gemessen.
- **Vinyl:** Das Label übergibt seinen Drehwinkel und dreht auf kürzestem Weg zurück.

Die Bediengruppen wechseln über CSS-Übergänge mit Verzögerung und laufen aus jedem Zwischenstand zurück: alte Gruppe 130 ms, neue ab 145 ms.

## Textanimation

Zwei deckungsgleiche Lagen je Wort, die helle mit Maske. Pro Bild ändern sich nur Wörter der aktiven Zeile, deren Füllstand sich geändert hat.

| Aufdeckung | Bewegung | Farbe |
|---|---|---|
| Ganze Zeile, Wortsprung, laufende Maske, Lichtsaum | Ruhig, Anheben 3 px, Vergrößern 3 %, Nachrücken 6 px | Weiß, Akzent |

4 × 4 × 2 = 32. Textansicht und Kino speichern getrennt. Ab vier Sekunden Pause erscheinen drei Punkte.

## Kinomodi

| Modus | Bewegung |
|---|---|
| Cover | Karten rücken in 460 ms auf den Nachbarplatz |
| Magazin | Motiv 100 → 104 % in 16 s, Linie zeichnet sich in 240 ms |
| Musikvideo | Motiv 500 ms eingeblendet, Text unabhängig |
| Bühne | Wortflächen 95 → 100 % in 100 ms, Liste rückt in 260 ms |
| Textfokus | Zeilen 35 ms versetzt aus der Maske, fester Umbruch |
| Rampenlicht | Schein verschiebt sich in 450 ms, nur geänderte Ziffern wechseln |
| Glaskarten | Plätze tauschen in 500 ms |
| Umgebung | Sieben Segmente füllen sich, Grund driftet 20 s |
| Scheibe | Text auf dem Bogen, Fortschritt als Kreisbogen |
| Umlaufbahn | Ellipsen in 28–48 s, Tiefe bestimmt Größe und Reihenfolge |
| Flug | Projektion mit 1/z, hinter dem Text abgeblendet |
| Große Uhr | gefüllte Ziffern werden von unten freigelegt |
| Tunnel | 14 Rahmen in 8 s |
| Nachrichten | Blase 92 → 100 % in 230 ms, Seite je Zeile oder Stimme |

Die Steuerung erscheint in 140 ms und verschwindet nach 2,6 s Ruhe in 220 ms. Offene Menüs und Tastaturfokus halten sie.

## Shader und Ruhe

`src/lib/gl.ts` zeichnet eine Szene, während eines Wechsels kurz zwei. In Pause bleibt das letzte Bild stehen und die Schleife endet. Bei verstecktem oder minimiertem Fenster stoppen alle Schleifen und die Pegelanalyse. Eine Minute nach dem Schließen gibt der Player seinen Grafikspeicher frei.

## Seiten und Kategorien

Neue Seiten kommen aus der Richtung der Navigation (340 ms), ihre Abschnitte und Kacheln bauen sich versetzt auf (45 und 28 ms Abstand). `Swap` tauscht Inhalte beim Wechsel einer Auswahl aus der Richtung, in der die neue Auswahl liegt. `Marker` gleitet in Navigation und Einstellungen von Eintrag zu Eintrag. Alles ändert nur Deckkraft und Lage. Reduzierte Bewegung schaltet es ab.
