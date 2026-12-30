import { useEffect, useState } from "react"
import { REPO, useCopy, useLang } from "./copy"
import type { Part } from "./engine/director"
import { Action, Big, Flow } from "./parts"

interface Release {
  id: string; slug: string; version: string; title: string; summary: string; body: string; category: string; release_date: string
  links: { kind: string; label: string; url: string }[]
  media: { kind: string; title?: string; url: string; thumbnail_url?: string; alt_text?: string; mime_type?: string; width?: number; height?: number }[]
  devlogs: { title: string; summary?: string; body?: string; url?: string }[]
  related: { type: string; label?: string; slug: string; version: string; title: string }[]
  risks: { severity: string; category: string; title: string; summary: string; mitigation?: string }[]
}

const part: Part = { look: "city", art: "nachtfahrten", track: "nachtfaehre", dim: 0.6 }

function safe(url?: string) {
  if (!url) return undefined
  try {
    const u = new URL(url, location.origin)
    return u.origin === location.origin || u.protocol === "https:" ? u.href : undefined
  } catch {
    return undefined
  }
}

export function Changelogs() {
  const c = useCopy().log
  const lang = useLang()
  const [items, setItems] = useState<Release[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [run, setRun] = useState(0)

  useEffect(() => {
    const stop = new AbortController()
    setFailed(false)
    fetch("/api/v1/changelogs?limit=50", { signal: stop.signal, headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? (r.json() as Promise<{ items: Release[] }>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => setItems(d.items ?? []))
      .catch(() => !stop.signal.aborted && setFailed(true))
    return () => stop.abort()
  }, [run])

  return (
    <Flow id="log" part={part} className="log">
        <Big as="h1" id="log-h" lines={[c.title]} />
        <p className="lead">{c.text}</p>
        <div className="actions">
          <Action href={`${REPO}/releases`}>{c.releases}</Action>
          <Action kind="quiet" href="/">{c.back}</Action>
        </div>
        <h2 className="log-h2">{c.archive}</h2>
        {failed && <div className="log-state" role="alert"><p>{c.error}</p><Action kind="quiet" onClick={() => setRun((x) => x + 1)}>{c.retry}</Action></div>}
        {!failed && !items && <p className="log-state" role="status">{c.loading}</p>}
        {!failed && items?.length === 0 && <p className="log-state">{c.empty}</p>}
        {!failed && items?.map((x) => (
          <article key={x.id} id={x.slug} className="log-item" lang="en">
            <header>
              <b>{x.version}</b>
              <time dateTime={x.release_date}>{new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${x.release_date}T00:00:00Z`))}</time>
            </header>
            <div>
              <h3>{x.title}</h3>
              <p>{x.summary}</p>
              <p>{x.body}</p>
              {x.media.map((m) => {
                const src = safe(m.url)
                if (!src) return null
                if (m.kind === "image") return <img key={m.url} src={src} alt={m.alt_text || m.title || ""} width={m.width ?? 1440} height={m.height ?? 805} loading="lazy" />
                if (m.kind === "video") return <video key={m.url} controls preload="metadata" width={m.width ?? 1440} height={m.height ?? 805} poster={safe(m.thumbnail_url)}><source src={src} type={m.mime_type} /></video>
                if (m.kind === "audio") return <audio key={m.url} controls preload="none" src={src} />
                return <a key={m.url} href={src}>{m.title || src}</a>
              })}
              {x.devlogs.map((d) => <p key={d.title}><b>{d.title}.</b> {d.summary} {d.body} {safe(d.url) && <a href={safe(d.url)}>{d.title}</a>}</p>)}
              {x.risks.map((r) => <p key={r.title} className="log-risk"><b>{c.risk}: {r.title}.</b> {r.summary} {r.mitigation}</p>)}
              <p className="log-links">
                {x.links.map((l) => safe(l.url) && <a key={l.url + l.label} href={safe(l.url)}>{l.label}</a>)}
                {x.related.map((r) => <a key={r.type + r.slug} href={`#${r.slug}`}>{c.related}: {r.version} {r.title}</a>)}
              </p>
            </div>
          </article>
        ))}
    </Flow>
  )
}
