export const CINEMA = [
  { id: 'covers', name: 'Cover', note: 'Sieben Cover vor unscharfer Farbfläche, der Text darunter' },
  { id: 'magazine', name: 'Magazin', note: 'Fensterhohes Motiv links, große kursive Serifen rechts' },
  { id: 'video', name: 'Musikvideo', note: 'Hochformatmotiv, der Text läuft über die Bildkanten' },
  { id: 'stage', name: 'Bühne', note: 'Nächste Titel, Motiv und Versalien auf Farbflächen' },
  { id: 'focus', name: 'Textfokus', note: 'Der Text nimmt fast die ganze Fläche ein' },
  { id: 'spotlight', name: 'Rampenlicht', note: 'Große Uhr und drei zentrierte Textstufen' },
  { id: 'cards', name: 'Glaskarten', note: 'Überlappende Hochformatkarten mit Text im Glas' },
  { id: 'ambient', name: 'Umgebung', note: 'Fortschrittssegmente, Restzeit und Warteschlange' },
  { id: 'disc', name: 'Scheibe', note: 'Rundes Cover, der Text folgt dem Bogen' },
  { id: 'orbit', name: 'Umlaufbahn', note: 'Kleine Cover kreisen vor und hinter dem Motiv' },
  { id: 'flight', name: 'Flug', note: 'Cover ziehen aus der Tiefe am Text vorbei' },
  { id: 'clock', name: 'Große Uhr', note: 'Die Ziffern füllen sich mit dem Titel' },
  { id: 'tunnel', name: 'Tunnel', note: 'Lichtrahmen laufen auf dich zu' },
  { id: 'messages', name: 'Nachrichten', note: 'Der Text als Unterhaltung' },
] as const

export type CinemaId = (typeof CINEMA)[number]['id']
export const cinemaId = (id: string): CinemaId => (CINEMA.some((m) => m.id === id) ? (id as CinemaId) : 'covers')
