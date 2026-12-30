# Designsystem

**Einordnung** · Desktop-Musikplayer für Menschen, die nebenbei hören und abends davor sitzen. Nächtliche Glasoberfläche, ENERGY 2 / RHYTHM 2 / MOTION 3.

**Fokus** · Pro Ansicht führt ein Element: Begrüßung auf der Startseite, Cover im Player, aktive Zeile im Text. **Wiederkehrendes Motiv** · der unregelmäßige Lichtring aus Begrüßung, App-Zeichen und Rückblick.

## Vorgaben, die von den antislop-Regeln abweichen

Der Auftrag verlangt sie ausdrücklich, sie bleiben deshalb und sind hier begründet.

| Element | Regel | Umsetzung |
|---|---|---|
| Dunkel als einzige Grundstimmung | R-21 | „Ultra Dark Mode“ und OLED sind Vorgabe, die Szenen brauchen dunklen Grund |
| Glas | R-10 | Hintergrundunschärfe nur auf Musikleiste und Schnellsuche, alles andere ist getönt ohne Filter |
| Lucide-Icons | R-04 | Im Stack festgelegt. Transport, Herz und Zeichen sind eigene, gefüllte Formen |
| Inter | R-06 | Im Bauplan genannt, austauschbar. Für Kinomodi kommt Source Serif 4 kursiv dazu |
| Violett-blaue Grundpalette | R-01 | Eine von fünf Paletten aus dem Bauplan, normalerweise bestimmt das Cover die Farbe |

## Geometrie bei 1280 × 800

| Teil | Soll | Umsetzung |
|---|---|---|
| Seitenleiste | 8, 8, 288 × 784, Radius 26 | exakt, 232–360 einstellbar, eingeklappt 72 |
| Begrüßung | 316, 62, 944 × 144, Radius 22 | deutlich flacher als die Referenz: Der laufende Titel steht schon in der Leiste, die Listen darunter sind ohne Scrollen sichtbar |
| Musikleiste | 306, 720, 966 × 72, Radius 36 | exakt |
| Cover im Player | 122, 132, 574 | Abweichung unter 8 px |
| Cover im Text | 20, 96, 380 | Abweichung unter 3 px |
| Schnellsuche | 608 breit, y 104, 510 hoch | exakt |

Der E2E-Test `uebergaenge` prüft diese Werte. Stufen: ab 1440 vier Schnellzugriffe, 1100–1439 drei Spalten, darunter eingeklappte Leiste, unter 760 eigene Handyansicht. Die Queue legt sich über den Inhalt, sobald weniger als 680 px frei blieben. Auf hohen Bildschirmen wächst die Bediengruppe im Player mit (Faktor 1,2, 1,5 und 2).

## Farbe

Vier Rollen: Grund, Licht, Zweitlicht, Aktion. Jede Palette liefert alle vier. Aus Covern berechnet `palette.rs` sie in OKLab mit festen Helligkeiten, dadurch bleibt Text lesbar. Graustufen behalten die gewählte Palette. Die Akzentfarbe wird bei Bedarf aufgehellt, bis sie 4,5:1 erreicht.

| Palette | Grund | Licht | Zweitlicht | Aktion |
|---|---|---|---|---|
| Nachtblau | #101829 | #275078 | #353D75 | #9CE2FF |
| Violett | #19162E | #353D75 | #573682 | #C6B4FF |
| Bernstein | #231812 | #885330 | #6B3A1F | #FFD28D |
| Rubin | #200E19 | #792338 | #5B2450 | #FFABB8 |
| Petrol | #061C25 | #0B5262 | #14334C | #8AEFFF |

Text #FAF9FF, sekundär #C6C7D9, schwach #A2A3BA, Herz #FF86AD.

**Lesbarkeit auf Szenen** · Hinter der Steuerung liegt ein dunkler, weicher Hof. Gemessen über alle 30 Designs mit zwei hellen Covern: Selbst am 97. Perzentil der Helligkeit hinter dem Text bleiben mindestens 6,1:1 für Sekundärtext.

## Material und Form

Radien 8, 14, 22, 26 mal Rundungsfaktor. Pillen nur für Tasten und Filter. Schatten tragen Leiste, Menüs, Dialoge und Cover, sonst nichts. Tippziele mindestens 44 px auf schmalen Fenstern. Fokus: 2 px hell, 3 px Abstand.

## Modi

| Modus | Unterschied |
|---|---|
| Liquid Glass | Farbfläche, schwebende Leiste, 24 px Unschärfe |
| Classic | fast schwarz, halbe Rundung, durchgehende Leiste, ohne Unschärfe |
| OLED Schwarz | #000000, deckende Flächen |
| Performance | wie Glass ohne Unschärfe, Szenen mit halber Auflösung |

## Player-Designs

Die ersten sechs folgen den Referenzbildern, 24 sind eigene Erweiterungen. Jedes ist eine eigene GLSL-Funktion in `src/looks/index.ts` und nimmt Palette, Pegel, Partikeldichte, Leuchten und Coverposition auf.

| Nr. | Name | Bewegung | Herkunft |
|---|---|---|---|
| 1 | Vinyl | Drehende Platte mit Tonarm, der dem Titelfortschritt folgt | Referenz |
| 2 | Schwarzes Loch | Geneigte Akkretionsscheibe in zwei Geschwindigkeiten hinter dem runden Cover | Referenz |
| 3 | Galaxie | Violetter Nebel und Partikel in drei Tiefen | Referenz |
| 4 | Liquid Glass | Verschmelzende Glaskörper mit Lichtsaum, nur der Hintergrund wird gebrochen | Referenz |
| 5 | Neon | Perspektivraster, das zum Horizont hin ausläuft, vor einer segmentierten Sonne | Referenz |
| 6 | Feuer | Zwei Rauschfelder ziehen nach oben, darüber steigen Funken | Referenz |
| 7 | Polarlicht | Senkrechte Lichtvorhänge über einem ruhigen Horizont | Erweiterung |
| 8 | Tiefsee | Lichtnetz von der Oberfläche und aufsteigende Blasen | Erweiterung |
| 9 | Regenfenster | Tropfen auf Glas brechen die Lichter dahinter | Erweiterung |
| 10 | Schneefall | Ruhiger Schnee in vier Tiefen mit wechselndem Wind | Erweiterung |
| 11 | Dünen | Sandkämme ziehen in Parallaxe, die Sonne bleibt stehen | Erweiterung |
| 12 | Tusche | Farbe löst sich in Wasser auf, geführt von verschachteltem Rauschen | Erweiterung |
| 13 | Seide | Weite Stofffalten mit wanderndem Glanz | Erweiterung |
| 14 | Prisma | Zerlegte Lichtstrahlen treffen sich hinter dem Cover | Erweiterung |
| 15 | Höhenlinien | Eine langsam wandernde Landkarte aus Isolinien | Erweiterung |
| 16 | Buntglas | Bleiverglasung, deren Felder nacheinander aufleuchten | Erweiterung |
| 17 | Kaleidoskop | Achtfach gespiegelte Muster, die sich langsam falten | Erweiterung |
| 18 | Wellenlinien | Gestaffelte Linien, deren Hub dem Bass und den Mitten folgt | Erweiterung |
| 19 | Strahlenkranz | Balkenkranz um das Cover, die Länge folgt dem Spektrum | Erweiterung |
| 20 | Magnetfeld | Feldlinien zweier Pole, die einander langsam umkreisen | Erweiterung |
| 21 | Wetterfront | Wolkenschichten mit weichem Glimmen, ohne Blitze | Erweiterung |
| 22 | Glut | Dunkle Kohle, in deren Rissen es atmet | Erweiterung |
| 23 | Nebelwald | Baumreihen im Dunst, jede Ebene mit eigenem Tempo | Erweiterung |
| 24 | Stadtlichter | Unscharfe Lichter einer Stadt, die im Takt atmen | Erweiterung |
| 25 | Dünnschicht | Schillernde Interferenz wie auf einer Seifenhaut | Erweiterung |
| 26 | Kristall | Facetten mit einzeln wanderndem Licht | Erweiterung |
| 27 | Sonar | Ringe gehen vom Cover aus und werden im Bass stärker | Erweiterung |
| 28 | Blockregen | Fallende Säulen aus kleinen Feldern | Erweiterung |
| 29 | Papierschnitt | Geschnittene Bögen mit weichem Schatten | Erweiterung |
| 30 | Lavalampe | Schwere Blasen steigen auf, teilen sich und sinken | Erweiterung |
