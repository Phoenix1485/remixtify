import { StrictMode, useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import "@fontsource-variable/archivo/wdth.css"
import "./styles.css"
import { Changelogs } from "./Changelogs"
import { COPY, DOWNLOAD, LangContext, useCopy, type Lang } from "./copy"
import { audio, useAudioFailed, usePlaying, useTrack } from "./engine/audio"
import { cover } from "./engine/cover"
import { director } from "./engine/director"
import { stage } from "./engine/stage"
import { still, useStill } from "./engine/still"
import { TRACKS } from "./engine/synth.js"
import { ticker } from "./engine/ticker"
import { Glyph, Mark, Slot } from "./parts"
import { Cinema } from "./sections/Cinema"
import { Files } from "./sections/Files"
import { Hero } from "./sections/Hero"
import { Library } from "./sections/Library"
import { Looks } from "./sections/Looks"
import { Lyrics } from "./sections/Lyrics"
import { Mix } from "./sections/Mix"
import { End, Faq, Footer, Sources } from "./sections/Rest"
import { Sound } from "./sections/Sound"

const LOG = location.pathname.replace(/\/$/, "") === "/changelogs"

function Backdrop() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const art = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const [a, b] = [stage.mount(canvas.current!), cover.mount(art.current!)]
    return () => (a(), b())
  }, [])
  return (
    <>
      <canvas ref={canvas} className="scene" aria-hidden="true" />
      <div ref={art} className="cover" aria-hidden="true">
        <span className="cover-disc" />
        <span className="cover-flip">
          <img src="/covers/duene.webp" width="900" height="900" alt="" fetchPriority="high" />
          <img src="/covers/mosaik.webp" width="900" height="900" alt="" />
        </span>
      </div>
    </>
  )
}

function Top({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const c = useCopy().nav
  return (
    <header className="top">
      <a className="brand" href="/"><Mark />Remixtify</a>
      {!LOG && (
        <nav aria-label={c.label}>
          <a href="#looks">{c.looks}</a>
          <a href="#lyrics">{c.lyrics}</a>
          <a href="#sound">{c.sound}</a>
          <a href="#spotify">{c.spotify}</a>
        </nav>
      )}
      <button type="button" className="lang" aria-label={c.lang} onClick={() => setLang(lang === "de" ? "en" : "de")}>{lang === "de" ? "EN" : "DE"}</button>
      <a className="top-get" href={DOWNLOAD}>{c.get}</a>
    </header>
  )
}

/** Dieselbe schwebende Leiste wie in der App. Der Fortschritt ist die Seite. */
function Bar() {
  const c = useCopy().bar
  const playing = usePlaying()
  const failed = useAudioFailed()
  const calm = useStill()
  const t = TRACKS[useTrack()]
  const line = useRef<HTMLSpanElement>(null)
  useEffect(() => ticker.add(() => {
    line.current!.style.transform = `scaleX(${(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4)})`
  }), [])
  return (
    <aside className="bar" aria-label={c.label}>
      <span className="bar-art"><Slot id="bar" /></span>
      <p className="bar-name" key={t.title}><b>{t.title}</b><span>{failed ? c.failed : t.artist}</span></p>
      <button type="button" className="bar-play" aria-label={playing ? c.pause : c.play} onClick={() => void audio.toggle()}><Glyph name={playing ? "pause" : "play"} /></button>
      {!LOG && <button type="button" aria-label={c.next} onClick={() => director.next()}><Glyph name="next" /></button>}
      <button type="button" aria-label={calm ? c.move : c.still} aria-pressed={calm} onClick={still.toggle}><Glyph name={calm ? "still" : "move"} /></button>
      <span className="bar-line" aria-hidden="true"><span ref={line} /></span>
    </aside>
  )
}

function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem("lang")
    return saved === "de" || saved === "en" ? saved : navigator.language.startsWith("de") ? "de" : "en"
  })
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = LOG ? `${COPY[lang].log.title}, Remixtify` : COPY[lang].title
  }, [lang])
  const change = (l: Lang) => {
    localStorage.setItem("lang", l)
    setLang(l)
  }
  return (
    <LangContext value={lang}>
      <a className="skip" href="#content">{COPY[lang].skip}</a>
      <Backdrop />
      <Top lang={lang} setLang={change} />
      <main id="content" tabIndex={-1}>
        {LOG ? <Changelogs /> : (
          <>
            <Hero />
            <Library />
            <Looks />
            <Lyrics />
            <Cinema />
            <Sound />
            <Mix />
            <Files />
            <Sources />
            <Faq />
            <End />
          </>
        )}
      </main>
      <Footer />
      <Bar />
    </LangContext>
  )
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>)
