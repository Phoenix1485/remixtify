import { open, save } from '@tauri-apps/plugin-dialog'
import { api, message } from '@/lib/api'
import { count } from '@/lib/format'
import { t } from '@/lib/i18n'
import { toast } from '@/state/toast'

const AUDIO = ['mp3', 'flac', 'wav', 'm4a', 'm4b', 'aac', 'mp4', 'ogg', 'oga']

export async function addFolder(path: string, kind = 'auto') {
  try {
    const r = await api.addFolder(path, kind)
    const bad = r.failed.length ? ` ${t('{n} nicht lesbar.', { n: count(r.failed.length, 'Datei', 'Dateien') })}` : ''
    toast({ text: r.found ? t('{n} neu aufgenommen.', { n: count(r.added, 'Titel', 'Titel') }) + bad : t('In diesem Ordner liegen keine Audiodateien.') })
  } catch (e) {
    toast({ text: message(e), tone: 'error' })
  }
}

export async function pickFolder(kind = 'auto') {
  const path = await open({ directory: true, title: t('Musikordner auswählen') })
  if (typeof path === 'string') await addFolder(path, kind)
}

export async function importPaths(paths: string[]) {
  if (!paths.length) return
  try {
    const r = await api.importPaths(paths)
    toast(
      r.failed.length && !r.added
        ? { text: t('Diese Dateien lassen sich nicht aufnehmen: {x}', { x: r.failed[0]! }), tone: 'error' }
        : { text: t('{n} neu aufgenommen.', { n: count(r.added, 'Titel', 'Titel') }) },
    )
  } catch (e) {
    toast({ text: message(e), tone: 'error' })
  }
}

export async function pickFile(extensions: string[], name: string): Promise<string | null> {
  const p = await open({ filters: [{ name, extensions }] })
  return typeof p === 'string' ? p : null
}
export const pickAudio = () => pickFile(AUDIO, 'Audio')

export async function saveText(contents: string, defaultPath: string, ext: string) {
  const path = await save({ defaultPath, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] })
  if (!path) return false
  await api.writeFile(path, contents)
  return true
}
