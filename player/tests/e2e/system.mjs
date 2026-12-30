// Prüft Infobereich und globale Tasten am echten System. Von Hand, denn beides ist kurz für den ganzen Rechner sichtbar.
// Aufruf: node tests/e2e/system.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { launch } from './app.mjs'

if (process.platform !== 'win32') throw new Error('Nur für Windows')
const app = await launch({ env: { REMIXTIFY_SYSTEM: '1' } })
try {
  const ev = (f, a) => app.page.evaluate(f, a)
  // Tasten, die kein Programm benutzt: Strg+Alt+Umschalt+F22 und F23.
  assert.deepEqual(await ev(() => window.__remixtify.api.setShortcuts({ volumeUp: 'Control+Alt+Shift+F22', toggle: 'Control+Alt+Shift+F23' })), {})
  await ev(() => window.__remixtify.api.setVolume(0.5, false))
  await app.play('Fuge', 3)
  const press = (vk) => execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, System.UIntPtr e);' -Name K -Namespace W; $z=[UIntPtr]::Zero; foreach($k in 17,18,16,${vk}){[W.K]::keybd_event($k,0,0,$z)}; Start-Sleep -Milliseconds 60; foreach($k in ${vk},16,18,17){[W.K]::keybd_event($k,0,2,$z)}`])
  press(0x85)
  await app.page.waitForFunction(() => Math.abs(window.__remixtify.useSession.getState().volume - 0.55) < 0.001, null, { timeout: 4000 })
  console.log('ok    Globale Taste ändert die Lautstärke')
  press(0x86)
  await app.page.waitForFunction(() => !window.__remixtify.useSession.getState().playing, null, { timeout: 4000 })
  console.log('ok    Globale Taste pausiert')
  await ev(() => window.__remixtify.api.setShortcuts({}))
  press(0x85)
  await app.page.waitForTimeout(500)
  assert.ok(Math.abs((await ev(() => window.__remixtify.api.playback())).volume - 0.55) < 0.001)
  console.log('ok    Ohne Belegung wirkt sie nicht mehr')
  // Windows führt sichtbare Symbole über ein verstecktes Fenster des Prozesses.
  const found = execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -TypeDefinition 'using System;using System.Text;using System.Runtime.InteropServices;public class T{delegate bool P(IntPtr h,IntPtr l);[DllImport("user32.dll")]static extern bool EnumWindows(P p,IntPtr l);[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr h,StringBuilder s,int n);public static string All(uint id){var o="";EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==id){var s=new StringBuilder(200);GetClassName(h,s,200);o+=s+";";}return true;},IntPtr.Zero);return o;}}'; [T]::All(${app.pid})`]).toString()
  assert.match(found, /tray_icon/)
  console.log('ok    Symbol im Infobereich angelegt')
} finally {
  await app.close()
}
process.exit(0)
