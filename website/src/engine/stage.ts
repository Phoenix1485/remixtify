import { LOOKS } from "./looks"
import { LIGHTHOUSE, RING } from "./extra-scenes"
import { levels } from "./audio"
import { ARTS, PALETTES, rgb, type Art } from "./palettes"
import { both, clamp, damp, lerp, ticker } from "./ticker"
import { still } from "./still"

const VERTEX = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`

/** Bausteine der App, dazu drei eigene Schritte: Riffelglas je Streifen, Portal ab dem Cover, Sog am Zeiger. */
const PRELUDE = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;uniform float uTime,uBass,uMid,uHigh,uDensity,uGlow,uProgress,uBeat,uPunch,uDim;
uniform vec3 uGround,uLight,uSecond,uAction;uniform vec4 uCover,uStrip,uPortal,uPointer,uAux;
#define PI 3.14159265
#define TAU 6.2831853
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 hash2(vec2 p){return vec2(hash(p),hash(p+17.17));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=rot(.6)*p*2.03+7.1;a*=.5;}return s;}
float fbm3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*noise(p);p=rot(.6)*p*2.03+7.1;a*=.5;}return s;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec2 coverPos(){return vec2(uCover.x-.5*uRes.x,.5*uRes.y-uCover.y)/uRes.y;}
float coverR(){return .5*uCover.z/uRes.y;}
vec3 base(vec2 uv){vec3 c=mix(uGround*.7,uLight,.55*exp(-1.6*dot(uv-vec2(-.45,.3),uv-vec2(-.45,.3))));
return mix(c,uSecond,.4*exp(-1.8*dot(uv-vec2(.6,.25),uv-vec2(.6,.25))));}
float stars(vec2 p,float d,float size){vec2 i=floor(p),f=fract(p)-.5;vec2 h=hash2(i);if(h.x>d)return 0.;
vec2 o=(hash2(i+3.3)-.5)*.7;float r=length(f-o);return smoothstep(size,0.,r)*(.35+.65*h.y);}
vec3 scene(vec2 uv,vec2 st);
void main(){vec2 f=gl_FragCoord.xy,px=f;float shade=1.;vec3 add=vec3(0.);
if(uStrip.y>0.){float e=(f.x-uStrip.x)/uStrip.y*2.-1.;float bend=sign(e)*pow(abs(e),4.);
px.x=f.x-uStrip.x-.5*uStrip.y+.5*uRes.x+bend*uStrip.z*uRes.y;shade=1.-uStrip.w*.62*pow(abs(e),7.);
add=uAction*uStrip.w*.20*smoothstep(.80,.97,-e)*smoothstep(1.,.985,-e);}
vec2 uv=(px-.5*uRes)/uRes.y;vec2 q=uv-uPointer.xy;uv-=uPointer.zw*exp(-16.*dot(q,q));float a=1.;
if(uPortal.w>0.){vec2 p=uv-uPortal.xy;float r=length(p),t=atan(p.y,p.x);
float R=uPortal.z*(1.+.10*sin(3.*t+.7+uTime*.9)+.06*sin(5.*t-1.1-uTime*.7))+uPortal.z*.10*(noise(vec2(cos(t),sin(t))*1.8+uTime*.8)-.5);
float d=r-R;a=smoothstep(.004,-.004,d);float rim=exp(-14.*abs(d));uv-=p/(r+1e-4)*rim*.16*uPortal.w;
add+=mix(uAction,vec3(1.),.35)*exp(-70.*abs(d))*.9*uPortal.w;}
uv*=1.-.05*uPunch;vec2 st=uv*uRes.y/uRes+.5;
vec3 c=scene(uv,st)*(1.+.22*uPunch)*shade;c=c*(1.-uDim)+add;
c+=(hash(f+fract(uTime))-.5)/255.;
outColor=vec4(clamp(c,0.,1.)*a,a);}
`

const SOURCES: Record<string, string> = { ...Object.fromEntries(LOOKS.map((l) => [l.id, l.glsl])), lighthouse: LIGHTHOUSE, ring: RING }
const NAMES = ["uRes", "uTime", "uBass", "uMid", "uHigh", "uDensity", "uGlow", "uProgress", "uBeat", "uPunch", "uDim", "uGround", "uLight", "uSecond", "uAction", "uCover", "uStrip", "uPortal", "uPointer", "uAux"] as const
type Name = (typeof NAMES)[number]
interface Program { program: WebGLProgram; ready: boolean; u: Record<Name, WebGLUniformLocation | null> }
interface Scene { id: string; art: Art }

export interface Rect { x: number; y: number; size: number }

const COLORS = Object.fromEntries(ARTS.map((a) => [a, { ground: rgb(PALETTES[a].ground), light: rgb(PALETTES[a].light), second: rgb(PALETTES[a].second), action: rgb(PALETTES[a].action) }])) as Record<Art, Record<"ground" | "light" | "second" | "action", [number, number, number]>>

class Stage {
  private gl: WebGL2RenderingContext | null = null
  private canvas: HTMLCanvasElement | null = null
  private programs = new Map<string, Program>()
  private parallel: { COMPLETION_STATUS_KHR: number } | null = null
  private current: Scene = { id: "blackhole", art: "duene" }
  private previous: Scene | null = null
  private pending: Scene | null = null
  private portal = 1
  private quality = 1
  private slow = 0
  private smooth = { bass: 0, mid: 0, high: 0 }
  private pointer = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 }
  private box = { w: 1, h: 1 }
  private off: (() => void) | null = null
  private dimNow = 0
  private elapsed = 40
  private warm: string[] = []
  dim = 0
  cover: Rect = { x: 0, y: 0, size: 1 }
  aux = [0, 0, 0, 0]
  /** Breitenanteile der 30 Streifen. Null zeigt eine einzige Szene. */
  strips: { widths: Float32Array; edge: number; art: (i: number) => Art } | null = null
  onPortal: ((s: Scene) => void) | null = null

  mount(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" })
    document.documentElement.dataset.gl = String(!!this.gl)
    if (!this.gl) return () => {}
    this.parallel = this.gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null
    const lost = (e: Event) => {
      e.preventDefault()
      this.programs.clear()
    }
    const size = () => {
      this.box = { w: innerWidth, h: canvas.clientHeight }
      this.resize()
    }
    const move = (e: PointerEvent) => {
      this.pointer.tx = (e.clientX - this.box.w / 2) / this.box.h
      this.pointer.ty = (this.box.h / 2 - e.clientY) / this.box.h
    }
    canvas.addEventListener("webglcontextlost", lost)
    addEventListener("resize", size)
    addEventListener("pointermove", move, { passive: true })
    size()
    this.off = ticker.add((_, dt) => this.frame(dt))
    return () => {
      this.off?.()
      canvas.removeEventListener("webglcontextlost", lost)
      removeEventListener("resize", size)
      removeEventListener("pointermove", move)
      this.programs.clear()
      this.gl = null
    }
  }

  get settled() {
    return !this.previous
  }

  get at() {
    return this.pointer
  }

  /** Übersetzt Szenen vor dem Bedarf, eine nach der anderen. */
  prepare(ids: string[]) {
    this.warm.push(...ids.filter((i) => !this.warm.includes(i)))
  }

  show(id: string, art: Art, instant = false) {
    const last = this.pending ?? this.current
    if (last.id === id && last.art === art) return
    const next = { id, art }
    if (instant || still.on) {
      this.current = next
      this.previous = this.pending = null
      this.portal = 1
      return
    }
    this.program(id)
    if (this.previous) this.pending = next
    else this.open(next)
  }

  private open(next: Scene) {
    this.previous = this.current
    this.current = next
    this.portal = 0
    this.onPortal?.(next)
  }

  private resize() {
    const c = this.canvas!
    const s = Math.min(1.25, devicePixelRatio, 1700 / this.box.w) * this.quality
    const [w, h] = [Math.max(2, Math.round(this.box.w * s)), Math.max(2, Math.round(this.box.h * s))]
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h]
  }

  /** Senkt die Auflösung, wenn die Grafikkarte nicht nachkommt. */
  private watch(dt: number) {
    // Solange Shader übersetzt werden, sagt die Bildzeit nichts über die Last.
    if (this.warm.length) return
    this.slow = dt > 24 ? this.slow + 1 : Math.max(0, this.slow - 1)
    if (this.slow > 40 && this.quality > 0.4) {
      this.quality = Math.max(0.4, this.quality * 0.75)
      this.slow = 0
      this.resize()
    }
  }

  private program(id: string): Program | null {
    const gl = this.gl!
    let p = this.programs.get(id)
    if (!p) {
      const make = (type: number, src: string) => {
        const s = gl.createShader(type)!
        gl.shaderSource(s, src)
        gl.compileShader(s)
        return s
      }
      const program = gl.createProgram()!
      const parts = [make(gl.VERTEX_SHADER, VERTEX), make(gl.FRAGMENT_SHADER, PRELUDE + SOURCES[id])]
      for (const s of parts) gl.attachShader(program, s)
      gl.linkProgram(program)
      for (const s of parts) gl.deleteShader(s)
      p = { program, ready: false, u: {} as Program["u"] }
      this.programs.set(id, p)
    }
    if (!p.ready) {
      if (this.parallel && !gl.getProgramParameter(p.program, this.parallel.COMPLETION_STATUS_KHR)) return null
      if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.error("Shader", id, gl.getProgramInfoLog(p.program))
        return null
      }
      for (const n of NAMES) p.u[n] = gl.getUniformLocation(p.program, n)
      p.ready = true
    }
    return p
  }

  private frame(dt: number) {
    const gl = this.gl
    if (!gl || gl.isContextLost()) return
    this.watch(dt)
    if (this.warm.length && this.program(this.warm[0]!)) this.warm.shift()
    if (!still.on) this.elapsed += dt / 1000
    for (const k of ["bass", "mid", "high"] as const) this.smooth[k] = lerp(this.smooth[k], still.on ? 0 : levels[k], damp(dt, 70))
    this.dimNow = lerp(this.dimNow, this.dim, damp(dt, 260))
    const m = this.pointer
    const k = damp(dt, 130)
    const [ox, oy] = [m.x, m.y]
    m.x = lerp(m.x, m.tx, k)
    m.y = lerp(m.y, m.ty, k)
    const f = still.on ? 0 : 1
    m.vx = lerp(m.vx, clamp((m.x - ox) * 3.2 * f, -0.16, 0.16), damp(dt, 90))
    m.vy = lerp(m.vy, clamp((m.y - oy) * 3.2 * f, -0.16, 0.16), damp(dt, 90))

    const [W, H] = [gl.drawingBufferWidth, gl.drawingBufferHeight]
    gl.viewport(0, 0, W, H)
    gl.disable(gl.SCISSOR_TEST)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    if (this.strips) {
      gl.enable(gl.SCISSOR_TEST)
      let x = 0
      LOOKS.forEach((l, i) => {
        const w = this.strips!.widths[i]! * W
        const [a, b] = [Math.round(x), Math.round(x + w)]
        x += w
        if (b <= a) return
        gl.scissor(a, 0, b - a, H)
        this.pass({ id: l.id, art: this.strips!.art(i) }, [a, b - a, 0.10 * this.strips!.edge, this.strips!.edge], null)
      })
      return
    }
    if (this.previous) {
      if (!this.programs.get(this.current.id)?.ready) this.program(this.current.id)
      else this.portal += dt / (this.pending ? 520 : 1500)
      if (this.portal >= 1) {
        this.previous = null
        if (this.pending) {
          const next = this.pending
          this.pending = null
          this.open(next)
        }
      }
    }
    if (this.previous) {
      const e = both(clamp(this.portal))
      const far = Math.hypot(this.box.w / this.box.h, 1) * 1.25
      this.pass(this.previous, null, null)
      this.pass(this.current, null, [lerp((this.cover.size / this.box.h) * 0.42, far, e), 1 - e * 0.7])
    } else this.pass(this.current, null, null)
  }

  private pass(s: Scene, strip: number[] | null, portal: [number, number] | null) {
    const gl = this.gl!
    const p = this.program(s.id)
    const c = COLORS[s.art]
    if (!p) {
      if (strip) {
        gl.clearColor(...c.ground, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
      return
    }
    const u = p.u
    const [W, H] = [gl.drawingBufferWidth, gl.drawingBufferHeight]
    const f = W / this.box.w
    const { x, y, size } = this.cover
    gl.useProgram(p.program)
    gl.uniform2f(u.uRes, W, H)
    gl.uniform1f(u.uTime, this.elapsed)
    gl.uniform1f(u.uBass, this.smooth.bass)
    gl.uniform1f(u.uMid, this.smooth.mid)
    gl.uniform1f(u.uHigh, this.smooth.high)
    gl.uniform1f(u.uBeat, levels.beat)
    gl.uniform1f(u.uPunch, still.on ? 0 : Math.min(1, levels.beat * 0.55 * Math.min(1, this.smooth.bass * 3) + this.smooth.bass * 0.3))
    gl.uniform1f(u.uDensity, 0.6)
    gl.uniform1f(u.uGlow, 0.6)
    gl.uniform1f(u.uProgress, 0)
    gl.uniform1f(u.uDim, this.dimNow)
    gl.uniform3fv(u.uGround, c.ground)
    gl.uniform3fv(u.uLight, c.light)
    gl.uniform3fv(u.uSecond, c.second)
    gl.uniform3fv(u.uAction, c.action)
    if (strip) gl.uniform4f(u.uCover, W / 2, H * 0.45, H * 0.34, 0)
    else gl.uniform4f(u.uCover, x * f, y * f, size * f, 0)
    gl.uniform4fv(u.uStrip, strip ?? [0, 0, 0, 0])
    if (portal) gl.uniform4f(u.uPortal, (x - this.box.w / 2) / this.box.h, (this.box.h / 2 - y) / this.box.h, portal[0], portal[1])
    else gl.uniform4f(u.uPortal, 0, 0, 0, 0)
    gl.uniform4f(u.uPointer, this.pointer.x, this.pointer.y, strip ? 0 : this.pointer.vx, strip ? 0 : this.pointer.vy)
    gl.uniform4fv(u.uAux, this.aux)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

export const stage = new Stage()
