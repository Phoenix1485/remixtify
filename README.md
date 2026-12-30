# Remixtify V2

Musikplayer für Spotify und lokale Musik unter Windows 11: eigener Audiokern in Rust, Liquid-Glass-Oberfläche in React, 30 Player-Designs, 14 Kinomodi. Keine Telemetrie.

Mit Spotify Premium meldest du dich in der App an und hörst deine Playlists, Alben und Lieblingssongs direkt darin. Die App führt durch die einmalige Einrichtung.

> Inoffizielles Projekt, nicht mit Spotify verbunden.

## Installieren

[Neueste Version herunterladen](https://github.com/Phoenix1485/remixtify/releases/latest) und `Remixtify_…_x64-setup.exe` starten. Der Installer hat kein Windows-Zertifikat, SmartScreen warnt deshalb beim ersten Mal.

Neue Versionen lädt die App im Hintergrund von GitHub. Ist eine bereit, erscheint oben der Knopf „Update“. Installiert wird erst, wenn du es bestätigst.

## Aufbau

| Ordner | Inhalt |
|---|---|
| [`player/`](player/README.md) | Die App mit Dokumentation und Tests |
| `pages/` | Update-Kanal auf GitHub Pages. Die Dateien darin versorgen noch installierte V1-Versionen, `latest.json` für V2 kommt beim Release dazu |
| `website/`, `api/`, `cmd/changelog-api`, `internal/changelogapi` | Website und Changelog-API, Start mit `docker compose up --build -d` |
| `designs/`, `social-card-output/` | Entwürfe und Vorschaubilder |

## V1

Der frühere Patcher für Spotify Desktop liegt unverändert im Branch [`v1`](https://github.com/Phoenix1485/remixtify/tree/v1). Er bekommt keine Updates mehr, installierte Versionen laufen weiter.
