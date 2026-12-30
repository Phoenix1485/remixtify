# Bekannte Einschränkungen

**Echte Konten**
- Spotify: Alle Funktionen sind gegen einen nachgestellten Dienst getestet. Mit einem echten Premium-Konto bestätigt sind Anmeldung und Wiedergabe.
- Spotify verlangt Premium, eine eigene Client-ID und erlaubt je Client-ID höchstens fünf weitere Konten.
- Equalizer, Effekte und Übergänge gelten nur für lokale Musik, den Ton von Spotify kann die App nur messen, nicht verändern. „Ähnliches hören“ gibt es für Spotify nicht, die Schnittstelle dafür wurde abgeschafft.
- Der Verlauf von Spotify kennt nur die letzten 50 Titel und ihre volle Länge, nicht die gehörte Zeit. Läuft die App länger nicht, können Titel fehlen.
- Eine Liste spielt immer nur eine Quelle am Stück.
- Vom Handy aus erscheint Remixtify erst als Spotify-Gerät, wenn in der App ein Spotify-Titel lief oder „Andere Geräte“ offen war. Spielt Spotify auf einem anderen Gerät, folgen die Szenen dem Takt nicht.
- Songtexte und Effekte zu Spotify-Titeln widersprechen der Spotify Developer Policy (III.5, III.6). Spotify kann dafür die Client-ID sperren.
- Spotify verlangt sein Logo neben Inhalten. Die App nennt die Herkunft bisher nur als Text.
- Discord: Der Status braucht eine eigene Anwendungs-ID und ein laufendes Discord. Geprüft sind nur Eingabe und Fehlerfall.

- DJ-Mix, Endlos-Wiedergabe, intelligente Playlists und die Meldung an ListenBrainz gelten nur für lokale Musik.
- Lokale Titel und Spotify stehen in einer Bibliothek, spielen aber nie in einer gemeinsamen Warteschlange. Lieblingssongs haben deshalb einen Umschalter.

- „Für den ganzen PC“ braucht Equalizer APO und überträgt nur die Kurve, keine Effekte. Sie wirkt dann auf alle Programme am gewählten Gerät. Geprüft ist die Übergabe der Datei, nicht der Klang mit einer echten Installation.

**Fernbedienung**
- Sie arbeitet ohne Verschlüsselung (http) und ist nur für das eigene Netz gedacht. In fremden Netzen gehört sie ausgeschaltet.
- Der QR-Code nennt die Adresse des PCs im Netz. Ändert der Router sie, muss der Code neu gescannt werden.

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
- Songtexte kommen aus LRC-Dateien, Tags, eigener Eingabe oder der freien Datenbank LRCLIB. Neue und seltene Titel fehlen dort oft, bei Hardstyle etwa ein großer Teil. Eigenen Text macht man mit der Leertaste zeitgenau. Fehlt ein Remix, erscheint der Text der Originalfassung ohne Zeitmarken.
- Tags schreibt die App in eine Kopie und tauscht die Datei danach aus. Schreibgeschützte Dateien lässt sie unverändert.
- Podcast-Folgen werden vor dem Abspielen vollständig geladen.
- „Musikvideo“ zeigt ein eigenes, berechnetes Motiv. Videodateien spielt die App nicht ab.

**Oberfläche**
- Der Arbeitsspeicher liegt wegen WebView2 deutlich über dem einer nativen App, siehe PERFORMANCE.md.
- Berührungsgesten (Player hochziehen, nach unten schließen) fehlen. Auf schmalen Fenstern übernehmen Tasten diese Wege.
- Die Studien zum Werbevideo (fallende Würfel, Fenstermosaik) sind bewusst nicht enthalten, der Bauplan trennt sie vom Produkt.

**Referenzen**
- Das TikTok-Video ließ sich ohne Anmeldung nicht abrufen. Für den Clip gilt die Beschreibung im Bauplan, für die Optik die 27 Galeriebilder.
