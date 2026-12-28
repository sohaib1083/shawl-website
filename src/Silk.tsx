import { useEffect, useRef } from 'react'

// shadow, cloth, sheen
export const PALETTES = [
  ['#dcc9ab', '#fbf4e8', '#fff3d6'], // champagne
  ['#c3cdb4', '#f3f3e6', '#fbf6d8'], // sage
  ['#bcc5d6', '#f2f1ee', '#fff1d2'], // dawn blue
  ['#e6bd96', '#fcf0df', '#ffe9bd'], // apricot
]
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)

const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const FS = `precision highp float;uniform vec2 R,M;uniform float T;uniform vec3 A,B,C;
float h(vec2 p){float v=0.,a=1.;for(int i=0;i<3;i++){v+=a*sin(p.x*1.25+sin(p.y*1.05+T*.22+float(i)*1.7)*1.7+T*.17*a);p=mat2(1.6,1.2,-1.2,1.6)*p*.92;a*=.55;}return v;}
void main(){vec2 uv=gl_FragCoord.xy/R;vec2 p=(uv-.5)*vec2(R.x/R.y,1.)*1.45+(M-.5)*.7;float e=.012;float h0=h(p);
float dx=(h(p+vec2(e,0.))-h0)/e,dy=(h(p+vec2(0.,e))-h0)/e;vec3 n=normalize(vec3(-dx*.3,-dy*.3,1.));
vec3 L=normalize(vec3((M.x-.5)*1.6,(M.y-.5)*1.6+.35,.75));float d=max(dot(n,L),0.);
float s=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),14.);
vec3 col=mix(A,B,smoothstep(-1.5,1.3,h0))*(.84+.19*d)+C*s*.10;
gl_FragColor=vec4(col,1.);}`

// Full-page silk background. Palette follows the scroll story; the light follows the pointer.
export function Silk({ pal, active }: { pal: number; active: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const st = useRef({ pal, active })
  st.current = { pal, active }
  useEffect(() => {
    const c = cv.current!; const gl = c.getContext('webgl', { antialias: false, powerPreference: 'low-power' }); if (!gl) return
    const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o }
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr)
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n: string) => gl.getUniformLocation(pr, n)
    const cur = PALETTES[0]!.flatMap(hex), mouse = [.5, .5], tm = [.5, .5]
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const size = () => { const k = Math.min(devicePixelRatio, 1) * .4; c.width = Math.max(2, innerWidth * k | 0); c.height = Math.max(2, innerHeight * k | 0); gl.viewport(0, 0, c.width, c.height) }
    size(); addEventListener('resize', size)
    const mv = (e: PointerEvent) => { tm[0] = e.clientX / innerWidth; tm[1] = 1 - e.clientY / innerHeight }
    addEventListener('pointermove', mv)
    const orient = (e: DeviceOrientationEvent) => { tm[0] = .5 + (e.gamma ?? 0) / 90; tm[1] = .5 - ((e.beta ?? 45) - 45) / 120 }
    addEventListener('deviceorientation', orient)
    let raf = 0, t0 = performance.now(), last = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!st.current.active || now - last < 33) return   // 30 fps cap
      last = now
      const target = PALETTES[st.current.pal]!.flatMap(hex)
      for (let i = 0; i < 9; i++) cur[i]! += (target[i]! - cur[i]!) * .035
      mouse[0]! += (tm[0]! - mouse[0]!) * .05; mouse[1]! += (tm[1]! - mouse[1]!) * .05
      gl.uniform2f(U('R'), c.width, c.height); gl.uniform2f(U('M'), mouse[0]!, mouse[1]!); gl.uniform1f(U('T'), reduce ? 3 : (now - t0) / 1000)
      gl.uniform3f(U('A'), cur[0]!, cur[1]!, cur[2]!); gl.uniform3f(U('B'), cur[3]!, cur[4]!, cur[5]!); gl.uniform3f(U('C'), cur[6]!, cur[7]!, cur[8]!)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', mv); removeEventListener('deviceorientation', orient) }
  }, [])
  return <canvas ref={cv} className="silk" style={{ visibility: active ? 'visible' : 'hidden' }} aria-hidden="true" />
}
