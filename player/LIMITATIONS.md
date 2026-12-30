# Bekannte Einschränkungen

**Nicht mit echten Konten geprüft**
- Spotify: Anmeldung, Bibliothek und Wiedergabe sind gegen einen nachgestellten Dienst getestet. Das echte Web Playback SDK lädt in der App, mit einem echten Premium-Konto lief es noch nicht.
- Spotify verlangt Premium, eine eigene Client-ID und erlaubt je Client-ID höchstens fünf weitere Konten.
- Der Mini-Player, der Discord-Status, der Equalizer, Songtexte und Kinomodi gelten nur für lokale Musik.
- Spotify verlangt sein Logo neben Inhalten. Die App nennt die Herkunft bisher nur als Text.
- Discord: Der Status braucht eine eigene Anwendungs-ID und ein laufendes Discord. Geprüft sind nur Eingabe und Fehlerfall.

**Plattformen**
- Gebaut und getestet ist nur Windows 11. Der Code hat Zweige für macOS (Overlay-Titelleiste) und Linux, beide sind ungebaut.
- Der Installer hat kein Windows-Zertifikat, SmartScreen warnt beim ersten Start. Updates sind mit einem eigenen Schlüssel signiert, die App prüft das vor der Installation.
- Automatische Updates gibt es nur für Windows x64.
- Die eigenen Fensterknöpfe zeigen kein Snap-Layout-Menü beim Überfahren. Win+Pfeiltasten und Ziehen an den Rand funktionieren.

**Audio**
- Opus, WMA und DSD werden nicht dekodiert.
- Kapitel in M4B kommen aus der Nero-Liste (`chpl`). Dateien, die nur eine QuickTime-Kapitelspur haben, erscheinen ohne Kapitel.
- Die Takterkennung nimmt ein gleichbleibendes Tempo und 4/4 an. Unter einer Sicherheit von 0,35 blendet die App das Tempo aus und bietet kein Beatmatching an.
- Die Tonart ist eine Schätzung. Parallele Dur- und Molltonarten können verwechselt werden.
- Die Ausgabe läuft im gemeinsamen Modus des Systems, nicht exklusiv.

**Inhalte**
- Songtexte kommen aus LRC-Dateien, Tags oder eigener Eingabe. Es gibt keine Onlinesuche, weil dafür Rechte fehlen.
- Podcast-Folgen werden vor dem Abspielen vollständig geladen.
- „Musikvideo“ zeigt ein eigenes, berechnetes Motiv. Videodateien spielt die App nicht ab.

**Oberfläche**
- Der Arbeitsspeicher liegt wegen WebView2 deutlich über dem einer nativen App, siehe PERFORMANCE.md.
- Berührungsgesten (Player hochziehen, nach unten schließen) fehlen. Auf schmalen Fenstern übernehmen Tasten diese Wege.
- Die Studien zum Werbevideo (fallende Würfel, Fenstermosaik) sind bewusst nicht enthalten, der Bauplan trennt sie vom Produkt.

**Referenzen**
- Das TikTok-Video ließ sich ohne Anmeldung nicht abrufen. Für den Clip gilt die Beschreibung im Bauplan, für die Optik die 27 Galeriebilder.
