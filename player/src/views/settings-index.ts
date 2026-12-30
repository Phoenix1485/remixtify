import { useUi } from '@/state/ui'

/** Bereiche mit ihren einzelnen Einstellungen. Ein Test vergleicht die Liste mit den Ansichten. */
const INDEX: [section: string, name: string, titles: string[]][] = [
  ['allgemein', 'Allgemein', ['Sprache', 'Player-Position', 'DJ-Modus', 'Beim Schließen des Fensters', 'Mini-Player im Vordergrund', 'Bewegung', 'Hoher Kontrast', 'Transparenz verringern']],
  ['wiedergabe', 'Wiedergabe', ['Endlos weiterspielen', 'Überblendung', 'Beatmatching', 'Übergang von Hand einstellen', 'Lautstärke angleichen', 'Mono', 'Tempo für Gesprochenes']],
  ['klang', 'Klang', ['Equalizer', 'Automatischer Vorverstärker', 'Limiter', 'Effekt', 'Für den ganzen PC']],
  ['texte', 'Texte', ['Aufdeckung', 'Bewegung', 'Farbe', 'Schriftgröße', 'Bewegungsstärke', 'Texte online suchen', 'Übersetzung zeigen']],
  ['darstellung', 'Darstellung', ['Palette', 'Farben aus dem Cover', 'Akzentfarbe', 'Hintergrundfarbe', 'Deckkraft der Flächen', 'Unschärfe', 'Leuchten', 'Rundungen', 'Breite der Seitenleiste', 'Schriftart', 'Schriftgröße', 'Tempo der Animationen', 'Partikeldichte', 'Player-Design', 'Kinomodus', 'Textanimation', 'Theme als Datei', 'Auslieferungszustand', 'Transparenz und Unschärfe abschalten']],
  ['leistung', 'Leistung', ['Performance-Modus', 'Bildrate der Effekte']],
  ['speicher', 'Speicher', ['Eigene Musik', 'Geladene Podcast-Folgen', 'Coverbilder', 'Datenbank', 'Sicherung speichern', 'Sicherung einlesen']],
  ['verbindungen', 'Verbindungen', ['Demostücke', 'Spotify', 'Handy als Fernbedienung', 'ListenBrainz', 'Discord-Status', 'Discord-Anwendungs-ID']],
  ['tastatur', 'Tastatur', ['Globale Tasten']],
  ['info', 'Info', ['Updates', 'Automatisch suchen und laden']],
]

export interface Found { section: string; name: string; title: string }
export const SETTINGS: Found[] = INDEX.flatMap(([section, name, titles]) => titles.map((title) => ({ section, name, title })))

/** Öffnet den Bereich, scrollt zur Einstellung und hebt sie kurz hervor. */
export function openSetting({ section, title }: Found) {
  useUi.getState().go('settings', section)
  let tries = 0
  const seek = () => {
    const el = [...document.querySelectorAll<HTMLElement>('.page:not(.page-out) [data-setting]')].find((x) => x.dataset.setting === title)
    if (!el) return void (tries++ < 20 && setTimeout(seek, 50))
    el.scrollIntoView({ block: 'center' })
    el.dataset.found = 'true'
    setTimeout(() => delete el.dataset.found, 1900)
  }
  setTimeout(seek, 60)
}
