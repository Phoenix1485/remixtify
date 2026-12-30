import { still } from "./still"
import { clamp, damp, lerp } from "./ticker"

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aAt;layout(location=1) in vec2 aMid;layout(location=2) in vec4 aRnd;layout(location=3) in vec3 aBary;
uniform vec4 uFrom,uTo;uniform vec2 uView;uniform float uP,uTime;uniform vec3 uMouse;
out vec2 vUv;out float vSide,vLight,vAir;out vec3 vBary;
mat3 turn(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(c+a.x*a.x*k,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.y*a.z*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}
void main(){float far=length((aMid-.5)*vec2(1.6,1.));float t=clamp((uP*1.75-aRnd.x*.30-far*.42),0.,1.);
float e=t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;float air=sin(e*3.14159);vAir=air;
vec2 a=uFrom.xy+aMid*uFrom.zw,b=uTo.xy+aMid*uTo.zw;vec2 mid=mix(a,b,e);vec2 dir=(aMid-.5)*vec2(1.6,1.)+(aRnd.yz-.5)*.5;
float swirl=air*(1.3+aRnd.w);dir=mat2(cos(swirl),sin(swirl),-sin(swirl),cos(swirl))*dir;
vec3 pos=vec3(mid+dir*air*uView.y*.75,air*(240.+520.*aRnd.w));
vec3 axis=normalize(vec3(aRnd.yz*2.-1.,.35));float ang=e*6.28318;
vec2 m=pos.xy-uMouse.xy;float push=exp(-dot(m,m)/(uView.y*uView.y*.012))*uMouse.z;ang+=push*.9*(aRnd.w-.35);pos.z+=push*70.;pos.xy+=normalize(m+.01)*push*26.;
vec2 size=mix(uFrom.zw,uTo.zw,e);vec3 local=turn(axis,ang)*vec3((aAt-aMid)*size*(1.-.0*air),0.);pos+=local;
vec3 n=turn(axis,ang)*vec3(0.,0.,1.);vSide=smoothstep(1.45,1.7,e*6.28318);vLight=abs(n.z)*.75+.25+pow(abs(n.x*.6-n.y*.8),6.)*1.4*min(1.,air*3.+push);
vUv=aAt;vBary=aBary;vec2 c=(pos.xy/uView*2.-1.)*vec2(1.,-1.);float w=1.-pos.z/1700.;gl_Position=vec4(c,-pos.z/2000.*w,w);}`
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;in float vSide,vLight,vAir;in vec3 vBary;uniform sampler2D uArt,uApp;uniform vec3 uEdge;uniform float uShow,uRound;uniform vec4 uTo;out vec4 o;
void main(){vec3 c=mix(texture(uArt,vUv).rgb,texture(uApp,vUv).rgb,vSide);c*=mix(1.,vLight,clamp(vAir*3.+abs(vLight-1.),0.,1.));
float e=min(vBary.x,min(vBary.y,vBary.z));float l=smoothstep(.05,.0,e)*smoothstep(0.,.25,vAir);c+=uEdge*l*.65;
vec2 s=uTo.zw,q=abs(vUv*s-.5*s)-.5*s+uRound;float d=length(max(q,0.))-uRound;float a=mix(1.,smoothstep(1.,-1.,d),vSide)*uShow;o=vec4(c*a,a);}`

export interface Box { x: number; y: number; w: number; h: number }

/** Zerlegt ein Cover in Scherben und setzt daraus das App-Fenster zusammen. Jede Scherbe kennt beide Bilder. */
export class Shards {
  private gl: WebGL2RenderingContext | null
  private u: Record<string, WebGLUniformLocation | null> = {}
  private count = 0
  private ready = 0
  private mouse = { x: -999, y: -999, on: 0, want: 0 }
  private shown = 0
  private app: WebGLTexture | null = null

  constructor(private canvas: HTMLCanvasElement, art: string, app: string) {
    const gl = (this.gl = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: true }))
    if (!gl) return
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const p = gl.createProgram()!
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERT))
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error("Scherben", gl.getProgramInfoLog(p))
      this.gl = null
      return
    }
    gl.useProgram(p)
    for (const n of ["uFrom", "uTo", "uView", "uP", "uTime", "uMouse", "uArt", "uApp", "uEdge", "uShow", "uRound"]) this.u[n] = gl.getUniformLocation(p, n)
    this.mesh()
    this.image(art, 0)
    this.app = this.image(app, 1)
    gl.uniform1i(this.u.uArt!, 0)
    gl.uniform1i(this.u.uApp!, 1)
    gl.uniform3f(this.u.uEdge!, 0.8, 0.86, 1)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  get works() {
    return !!this.gl
  }

  private mesh() {
    const gl = this.gl!
    let seed = 5
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const [nx, ny] = [16, 10]
    const pts: [number, number][] = []
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) pts.push([(x + (x % nx ? (r() - 0.5) * 0.8 : 0)) / nx, (y + (y % ny ? (r() - 0.5) * 0.8 : 0)) / ny])
    const out: number[] = []
    const tri = (...t: [number, number][]) => {
      const m = [(t[0]![0] + t[1]![0] + t[2]![0]) / 3, (t[0]![1] + t[1]![1] + t[2]![1]) / 3]
      const k = [r(), r(), r(), r()]
      t.forEach((v, i) => out.push(...v, ...m, ...k, +(i === 0), +(i === 1), +(i === 2)))
    }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * (nx + 1) + x
      const [a, b, c, d] = [pts[i]!, pts[i + 1]!, pts[i + nx + 1]!, pts[i + nx + 2]!]
      if (r() > 0.5) { tri(a, b, c); tri(b, d, c) } else { tri(a, b, d); tri(a, d, c) }
    }
    this.count = out.length / 11
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW)
    ;[[0, 2, 0], [1, 2, 2], [2, 4, 4], [3, 3, 8]].forEach(([i, n, o]) => {
      gl.enableVertexAttribArray(i!)
      gl.vertexAttribPointer(i!, n!, gl.FLOAT, false, 44, o! * 4)
    })
  }

  private image(src: string, unit: number, into?: WebGLTexture) {
    const gl = this.gl!
    const tex = into ?? gl.createTexture()!
    const img = new Image()
    img.src = src
    img.decode().then(() => {
      if (gl.isContextLost()) return
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      const aniso = gl.getExtension("EXT_texture_filter_anisotropic")
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4)
      if (!into) this.ready++
    }, () => {})
    return tex
  }

  /** Tauscht das Fensterbild, etwa beim Sprachwechsel. */
  swap(app: string) {
    if (this.app) this.image(app, 1, this.app)
  }

  point(x: number, y: number, on: boolean) {
    Object.assign(this.mouse, on ? { x, y, want: 1 } : { want: 0 })
  }

  get loaded() {
    return this.ready > 1
  }

  draw(p: number, from: Box, to: Box, show: boolean, dt: number, now: number) {
    const gl = this.gl
    if (!gl || !this.loaded || gl.isContextLost()) return
    this.shown = show ? 1 : 0
    const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight]
    const s = Math.min(2, devicePixelRatio)
    if (this.canvas.width !== Math.round(w * s) || this.canvas.height !== Math.round(h * s)) [this.canvas.width, this.canvas.height] = [Math.round(w * s), Math.round(h * s)]
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    if (!this.shown) return
    const m = this.mouse
    m.on = lerp(m.on, still.on ? 0 : m.want, damp(dt, 160))
    gl.uniform4f(this.u.uFrom!, from.x, from.y, from.w, from.h)
    gl.uniform4f(this.u.uTo!, to.x, to.y, to.w, to.h)
    gl.uniform2f(this.u.uView!, w, h)
    gl.uniform1f(this.u.uP!, clamp(p))
    gl.uniform1f(this.u.uTime!, now / 1000)
    gl.uniform3f(this.u.uMouse!, m.x, m.y, m.on)
    gl.uniform1f(this.u.uShow!, 1)
    gl.uniform1f(this.u.uRound!, Math.min(22, to.w * 0.02))
    gl.drawArrays(gl.TRIANGLES, 0, this.count)
  }
}
