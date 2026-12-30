# Einstellungen

Alle Werte wirken sofort und liegen als JSON in der lokalen Datenbank (`%LOCALAPPDATA%\dev.remixtify.player`). Beim Laden prüft die App Typ und Wertebereich, Unbekanntes fällt weg. „T“ heißt: Teil des Theme-Exports.

| Bereich | Einstellung | Werte | Standard | T |
|---|---|---|---|---|
| Allgemein | Sprache | Deutsch, English | Deutsch | |
| | Beim Schließen des Fensters | Fragen, Weiterspielen, Beenden | Fragen | |
| | Mini-Player im Vordergrund | an, aus | an | |
| | Bewegung | System, Voll, Reduziert | System | |
| | Hoher Kontrast | an, aus | aus | |
| | Transparenz verringern | an, aus | aus | |
| Wiedergabe | Endlos weiterspielen | an, aus | an | |
| | Überblendung | 0–20 s | 0 | |
| | Beatmatching | an, aus | an | |
| | Lautstärke angleichen | an, aus (−14 LUFS) | an | |
| | Mono | an, aus | aus | |
| | Tempo für Gesprochenes | 0,75–2,5 | 1 | |
| Klang | Equalizer | an, aus | aus | |
| | Modus | Basic 6 Bänder ±6 dB, Pro 8 Bänder ±12 dB | Basic | |
| | Preset | 22 mitgelieferte, davon 12 für Techno, Hard und House, dazu eigene | Neutral | |
| | Für den ganzen PC (Equalizer APO) | an, aus, als Datei speichern | aus | |
| | Vorverstärker, Limiter | an, aus | an | |
| | Effekt | Ohne, Festival, Raum, Weite, Kassette, Nachtmodus, 0–100 % | Ohne | |
| Allgemein | Player-Position | Unten, Rechts | Unten | |
| | DJ-Modus | an, aus | aus | |
| Texte | Aufdeckung, Bewegung, Farbe | je Ansicht, 32 Kombinationen | Maske, Anheben | ja |
| | Schriftgröße | 70–160 % | 100 % | ja |
| | Bewegungsstärke | 0–150 % | 100 % | ja |
| | Texte online suchen (LRCLIB) | an, aus | an | |
| | Übersetzung zeigen | an, aus | an | |
| Darstellung | Modus | Liquid Glass, Classic, OLED Schwarz, Performance | Liquid Glass | ja |
| | Palette | Nachtblau, Violett, Bernstein, Rubin, Petrol | Violett | ja |
| | Farben aus dem Cover | an, aus | an | ja |
| | Akzent, Hintergrund | Hexwert oder aus Palette | Palette | ja |
| | Deckkraft | 20–100 % | 65 % | ja |
| | Unschärfe | 0–48 px | 24 | ja |
| | Leuchten | 0–100 % | 50 % | ja |
| | Rundungen | 0–150 % | 100 % | ja |
| | Breite der Seitenleiste | 232–360 px | 288 | ja |
| | Schriftart | Inter, System, Source Serif 4, Atkinson Hyperlegible | Inter | ja |
| | Schriftgröße | 85–135 % | 100 % | ja |
| | Tempo der Animationen | 0,5–2 | 1 | ja |
| | Partikeldichte | 0–100 % | 60 % | ja |
| | Player-Design | 30 | Galaxie | ja |
| | Kinomodus | 14 | Cover | ja |
| Leistung | Performance-Modus | Aus, Automatisch, An | Automatisch | |
| | Bildrate der Effekte | 30, 60, 120, 144, Bildschirm | 60 | |
| Speicher | Folgen leeren, Cover aufräumen, Sicherung speichern und einlesen | | | |
| Verbindungen | Demostücke | an, aus | | |
| | Discord-Status und Anwendungs-ID | | aus | |
| | Handy als Fernbedienung | an, aus | aus | |
| | ListenBrainz | User Token, liegt in der Windows-Anmeldeinformationsverwaltung | aus | |
| Tastatur | Globale Tasten | an, aus, acht Befehle frei belegbar | aus | |
| Startseite | Abschnitte | Reihenfolge und Sichtbarkeit | alle | |
| Bibliothek | Quelle | Alle, Lokal, Spotify | Alle | |
| Info | Updates automatisch suchen und laden | an, aus | an | |
| Profil | Name, Hörverlauf führen, Verlauf löschen | | Verlauf an | |

**Theme-Datei** · JSON mit `format: "remixtify-theme"`, `version` und `theme`. Name, Verlauf, IDs und Suchbegriffe sind nie enthalten.

**Sicherung** · JSON mit `format: "remixtify-backup"`. Einlesen ergänzt den Bestand und lässt sich wiederholen. Titel finden sich über Pfad, Fingerabdruck oder Namen wieder. Zugänge und Schlüssel sind nie enthalten.

## Umgebungsvariablen für Tests

| Variable | Wirkung |
|---|---|
| `REMIXTIFY_DATA` | anderes Datenverzeichnis |
| `REMIXTIFY_AUDIO=null` | stumme Senke statt Audiogerät |
| `REMIXTIFY_SPOTIFY` | Adresse eines nachgestellten Spotify-Servers, gilt nur zusammen mit `REMIXTIFY_TEST` |
| `REMIXTIFY_LYRICS` | Adresse eines nachgestellten Textdienstes, ohne sie fragen Tests nichts ab |
| `REMIXTIFY_LISTENBRAINZ` | Adresse eines nachgestellten ListenBrainz-Servers, nur mit `REMIXTIFY_TEST` |
| `REMIXTIFY_APO` | Ordner anstelle der Installation von Equalizer APO, nur mit `REMIXTIFY_TEST` |
| `REMIXTIFY_SYSTEM` | legt auch im Test das Symbol im Infobereich an und belegt globale Tasten |
| `REMIXTIFY_TEST` | Fenster außerhalb des Bildschirms, ohne Fokus und Taskleiste |
