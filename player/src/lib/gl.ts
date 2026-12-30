import { parse } from './color'
import { levels } from './levels'
import { lerp } from './motion'
import { palette, quality } from './theme'
import { ticker } from './ticker'
import type { Palette } from './types'

const VERTEX = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`

/** Gemeinsame Bausteine aller Szenen. `uv` ist auf die Höhe normiert, Ursprung in der Bildmitte. */
const PRELUDE = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;uniform float uTime,uAlpha,uBass,uMid,uHigh,uDensity,uGlow,uProgress,uBeat,uPunch;
uniform vec3 uGround,uLight,uSecond,uAction;uniform vec4 uCover;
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
/** Sterne mit festem Raster, d ist die Dichte. */
float stars(vec2 p,float d,float size){vec2 i=floor(p),f=fract(p)-.5;vec2 h=hash2(i);if(h.x>d)return 0.;
vec2 o=(hash2(i+3.3)-.5)*.7;float r=length(f-o);return smoothstep(size,0.,r)*(.35+.65*h.y);}
vec3 scene(vec2 uv,vec2 st);
void main(){vec2 st=gl_FragCoord.xy/uRes;vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y*(1.-.05*uPunch);
vec3 c=scene(uv,st)*(1.+.22*uPunch);
c+=(hash(gl_FragCoord.xy+fract(uTime))-.5)/255.;
outColor=vec4(clamp(c,0.,1.)*uAlpha,uAlpha);}
`

type Uniforms = Record<string, WebGLUniformLocation | null>
interface Program { program: WebGLProgram; u: Uniforms }

const NAMES = ['uRes', 'uTime', 'uAlpha', 'uBass', 'uMid', 'uHigh', 'uDensity', 'uGlow', 'uProgress', 'uBeat', 'uPunch', 'uGround', 'uLight', 'uSecond', 'uAction', 'uCover']

export interface CoverRect { x: number; y: number; size: number }

/**
 * Zeichnet eine Vollbildszene pro Canvas. Beim Wechsel laufen alte und neue Szene kurz überblendet,
 * danach nur noch die neue. Programme werden erst beim ersten Bedarf übersetzt.
 */
export class SceneRenderer {
  private gl: WebGL2RenderingContext | null
  private programs = new Map<string, Program | null>()
  private current: { id: string; source: string } | null = null
  private previous: { id: string; source: string } | null = null
  private fade = 1
  private colors: Record<keyof Palette, [number, number, number]>
  private stop: (() => void) | null = null
  private elapsed = 0
  private rect: CoverRect = { x: 0, y: 0, size: 1 }
  private smooth = { bass: 0, mid: 0, high: 0, beat: 0 }
  private observer: ResizeObserver
  private box = { w: 1, h: 1 }
  still = false
  progress = 0
  onFail: (() => void) | null = null

  constructor(private canvas: HTMLCanvasElement, private opts: { scale?: number; fps?: number; reactive?: boolean } = {}) {
    this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
    const p = palette.value
    this.colors = { ground: norm(p.ground), light: norm(p.light), second: norm(p.second), action: norm(p.action) }
    canvas.addEventListener('webglcontextlost', this.lost)
    canvas.addEventListener('webglcontextrestored', this.restored)
    this.observer = new ResizeObserver(([e]) => {
      this.box = { w: e!.contentRect.width, h: e!.contentRect.height }
      this.resize()
      this.draw(0)
    })
    this.observer.observe(canvas)
  }

  get supported() {
    return this.gl !== null
  }

  private lost = (e: Event) => {
    e.preventDefault()
    this.programs.clear()
    // Darunter liegt der Farbgrund, der Browser würde sonst ein Fehlersymbol zeigen.
    this.canvas.style.visibility = 'hidden'
  }
  private restored = () => {
    this.canvas.style.visibility = ''
    this.draw(0)
  }

  private resize() {
    const s = (this.opts.scale ?? 1) * (quality().perf ? 0.5 : 1) * Math.min(1, 1600 / Math.max(1, this.box.w))
    const w = Math.max(2, Math.round(this.box.w * s))
    const h = Math.max(2, Math.round(this.box.h * s))
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
  }

  private compile(id: string, source: string): Program | null {
    const hit = this.programs.get(id)
    if (hit !== undefined) return hit
    const gl = this.gl!
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(s)}`)
      return s
    }
    let out: Program | null = null
    try {
      const program = gl.createProgram()!
      const [v, f] = [shader(gl.VERTEX_SHADER, VERTEX), shader(gl.FRAGMENT_SHADER, PRELUDE + source)]
      gl.attachShader(program, v)
      gl.attachShader(program, f)
      gl.linkProgram(program)
      gl.deleteShader(v)
      gl.deleteShader(f)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(program)}`)
      out = { program, u: Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(program, n)])) }
    } catch (e) {
      console.error('Shader:', e instanceof Error ? e.message : e)
      this.onFail?.()
    }
    this.programs.set(id, out)
    return out
  }

  show(id: string, source: string) {
    if (this.current?.id === id) return
    this.previous = this.current
    this.current = { id, source }
    this.fade = this.previous ? 0 : 1
    this.draw(0)
  }

  setCover(r: CoverRect) {
    this.rect = r
    if (!this.stop) this.draw(0)
  }

  start() {
    if (this.stop || !this.gl) return
    this.stop = ticker.add((_, dt) => this.draw(dt), { fps: this.opts.fps, decorative: true })
  }

  pause() {
    this.stop?.()
    this.stop = null
  }

  get running() {
    return this.stop !== null
  }

  draw(dt: number) {
    const gl = this.gl
    if (!gl || !this.current || gl.isContextLost()) return
    this.resize()
    const q = quality()
    if (!this.still && !q.reduced) this.elapsed += dt / 1000
    const k = dt ? 1 - Math.exp(-dt / 230) : 1
    for (const key of ['ground', 'light', 'second', 'action'] as const) {
      const to = norm(palette.value[key])
      const c = this.colors[key]
      for (let i = 0; i < 3; i++) c[i] = lerp(c[i]!, to[i]!, k)
    }
    const l = this.opts.reactive && !this.still && !q.reduced ? levels.value : ZERO
    const a = dt ? 1 - Math.exp(-dt / (q.dj ? 40 : 90)) : 1
    this.smooth.beat = Math.max(l.beat, this.smooth.beat * Math.exp(-dt / 170))
    for (const b of ['bass', 'mid', 'high'] as const) this.smooth[b] = lerp(this.smooth[b], l[b], a)
    if (this.fade < 1) this.fade = Math.min(1, this.fade + (q.reduced ? 1 : dt / 360))
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (this.previous && this.fade < 1) this.pass(this.previous, 1)
    else this.previous = null
    this.pass(this.current, this.previous ? this.fade : 1)
  }

  private pass(s: { id: string; source: string }, alpha: number) {
    const gl = this.gl!
    const p = this.compile(s.id, s.source)
    if (!p) return
    const { u } = p
    const f = this.canvas.width / Math.max(1, this.box.w)
    const q = quality()
    gl.useProgram(p.program)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniform2f(u.uRes!, this.canvas.width, this.canvas.height)
    gl.uniform1f(u.uTime!, this.elapsed + 40)
    gl.uniform1f(u.uAlpha!, alpha)
    gl.uniform1f(u.uBass!, this.smooth.bass)
    gl.uniform1f(u.uMid!, this.smooth.mid)
    gl.uniform1f(u.uHigh!, this.smooth.high)
    gl.uniform1f(u.uBeat!, this.smooth.beat)
    // Im DJ-Modus geht jede Szene mit: kleiner Stoß beim Schlag, dazu der Bass.
    gl.uniform1f(u.uPunch!, q.dj ? Math.min(1, this.smooth.beat * 0.65 + this.smooth.bass * 0.45) : 0)
    gl.uniform1f(u.uDensity!, q.perf ? q.particles * 0.5 : q.particles)
    gl.uniform1f(u.uGlow!, q.glow)
    gl.uniform1f(u.uProgress!, this.progress)
    gl.uniform3fv(u.uGround!, this.colors.ground)
    gl.uniform3fv(u.uLight!, this.colors.light)
    gl.uniform3fv(u.uSecond!, this.colors.second)
    gl.uniform3fv(u.uAction!, this.colors.action)
    gl.uniform4f(u.uCover!, this.rect.x * f, this.rect.y * f, this.rect.size * f, 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    this.pause()
    this.observer.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.canvas.removeEventListener('webglcontextrestored', this.restored)
    if (this.gl) for (const p of this.programs.values()) if (p) this.gl.deleteProgram(p.program)
    const gl = this.gl
    this.gl = null
    // Eine noch eingehängte Fläche kann sofort wieder gebraucht werden und behält ihren Kontext.
    setTimeout(() => {
      if (!this.canvas.isConnected) gl?.getExtension('WEBGL_lose_context')?.loseContext()
    })
  }
}

const ZERO = { bass: 0, mid: 0, high: 0, beat: 0 }
const norm = (h: string) => parse(h).map((v) => v / 255) as [number, number, number]
