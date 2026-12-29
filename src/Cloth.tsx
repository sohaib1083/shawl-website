import { useEffect, useRef } from 'react'

// One shawl, drawn as a real moving sheet. cover = 1 fills the screen, cover = 0 hangs behind the models.
export const cloth = { cover: 0, to: 0, on: true, pad: 0 } // pad = 1 moves the border out of view, behind the end credits

const VS = `#version 300 es
in vec2 a;uniform float t,cover,asp,pad;out vec2 s;out float e;out vec3 n;out float dz;out float side;
vec3 P(vec2 q,out float kk,out vec2 st){
  float x=q.x*2.-1.,y=q.y*2.-1.,k=1.-cover;
  kk=smoothstep(0.,1.,clamp(k*1.6-.6*(1.-q.x),0.,1.));            // the right side leads, the left trails
  float up=step(asp,1.),W=mix(asp*1.22,mix(.95,1.2,up),kk),H=mix(mix(1.25,1.55,pad),1.9,kk),sw=sin(3.14159*kk);
  float z=.085*sin(x*3.1+t*.5+sin(y*1.7+t*.27)*1.1)+.05*sin(x*7.3-t*.62+y*2.1)+.05*sin(y*3.7-t*.5+x*1.4)+kk*(.075*sin(x*11.+y*1.6+t*.8)+.05*sin(x*17.-y*2.3-t*.6));
  z*=1.+sw*2.4;st=vec2(x*W,y*H);
  vec3 p=vec3(x*W*mix(1.,mix(mix(1.12,.6,q.y),1.,up),kk),y*H,z);
  p.x+=kk*.16*sin(y*2.4+t*.45);
  float r=-.36*kk-.5*sw,c=cos(r),v=sin(r);p.xy=mat2(c,v,-v,c)*p.xy;
  p+=vec3(mix(asp*.5,.05,up)*kk+sw*.5*asp,.16*kk*(1.-up)+sw*.25,-.55*kk+sw*.35);
  return p;}
void main(){float k,k2;vec2 st,u;vec3 p=P(a,k,st),dx=P(a+vec2(.006,0.),k2,u)-p,dy=P(a+vec2(0.,.006),k2,u)-p;
  n=normalize(cross(dx,dy));s=st;side=min(a.x,1.-a.x);e=min(a.y,1.-a.y)*2.*mix(mix(1.25,1.55,pad),1.9,k);dz=p.z;
  float w=(3.2-p.z)/3.2;gl_Position=vec4(p.x/asp,p.y,-p.z*.2*w,w);}`
const FS = `#version 300 es
precision highp float;in vec2 s;in float e;in vec3 n;in float dz;in float side;uniform float cover;out vec4 o;
const vec3 A=vec3(.43,.085,.185),D=vec3(.75,.16,.32),I=vec3(.95,.90,.84);
float h(float x){return fract(sin(x*91.7)*437.5);}
float dia(vec2 p,vec2 c,float r){p-=c;return 1.-smoothstep(r-fwidth(p.x)-fwidth(p.y),r,abs(p.x)+abs(p.y));}
float line(float x,float c,float w){return 1.-smoothstep(w,w+fwidth(x)*1.5,abs(x-c));}
void main(){
  if(e<.085){float f=s.x*34.,i=floor(f);if(abs(fract(f)-.5)>.36||e<.035*h(i))discard;}   // jhaalar
  vec3 N=gl_FrontFacing?n:-n,c=A;
  vec2 g=vec2(fract(s.x*3.5),fract(s.y*3.5)),g2=vec2(fract(s.x*3.5+.5),fract(s.y*3.5+.5));  // the logo's double dot, woven into the field
  float m=max(max(dia(g,vec2(.44,.5),.055),dia(g,vec2(.56,.5),.055)),max(dia(g2,vec2(.44,.5),.055),dia(g2,vec2(.56,.5),.055)));
  c=mix(c,D,m*.42*step(.5,e));
  float x=fract(s.x*7.);c=mix(c,D,line(e,.265,.075)*.55);
  c=mix(c,I,max(max(line(e,.14,.007),line(e,.39,.007)),max(line(e,.165,.003),line(e,.365,.003)))*.9);
  c=mix(c,I,max(dia(vec2(x,e*7.),vec2(.29,1.855),.2),dia(vec2(x,e*7.),vec2(.71,1.855),.2))*.92);
  c=mix(c,I,line(e,.45,.004)*step(.4,fract(s.x*20.))*.7);
  c*=1.+.05*sin((s.x+s.y)*300.)*(1.-smoothstep(.3,1.4,fwidth(s.x+s.y)*300.));               // twill
  vec3 L=normalize(vec3(-.5,.55,.68));float d=dot(N,L)*.5+.5,f=1.-abs(N.z);
  c=c*(.22+1.02*d*d)*(1.+dz*.8)+c*pow(f,2.)*.55+vec3(.9,.62,.6)*pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),22.)*.07;
  o=vec4(pow(max(c,0.),vec3(.93)),1.);}`

export function Cloth() {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = cv.current!, gl = c.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' })
    if (!gl) { document.documentElement.classList.add('nogl'); return }
    const sh = (k: number, s: string) => { const o = gl.createShader(k)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o }
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr)
    const X = 130, Y = 90, v = new Float32Array((X + 1) * (Y + 1) * 2), ix = new Uint16Array(X * Y * 6); let p = 0
    for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) { v[p++] = i / X; v[p++] = j / Y }
    p = 0; for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const q = j * (X + 1) + i; ix.set([q, q + 1, q + X + 1, q + 1, q + X + 2, q + X + 1], p); p += 6 }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW)
    const l = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.DEPTH_TEST)
    const [ut, uc, ua, up] = ['t', 'cover', 'asp', 'pad'].map(n => gl.getUniformLocation(pr, n))
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let q = Math.min(devicePixelRatio, 1.5), slow = 0
    const size = () => { const w = c.clientWidth, h = c.clientHeight, k = Math.min(q, Math.sqrt(1.6e6 / (w * h))); c.width = w * k; c.height = h * k; gl.viewport(0, 0, c.width, c.height) }
    size(); addEventListener('resize', size)
    let raf = 0, last = 0, T = 4, from = cloth.cover, to = cloth.to, at = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!cloth.on) { last = 0; return }
      const dt = last ? now - last : 16; last = now
      if (dt > 28 && dt < 200 && ++slow > 45 && q > .6) { q *= .75; slow = 0; size() }   // slower phones get fewer pixels, not fewer frames
      if (cloth.to !== to) { from = cloth.cover; to = cloth.to; at = now }
      if (cloth.cover !== to) { const x = still ? 1 : Math.min(1, (now - at) / 1700); cloth.cover = x === 1 ? to : from + (to - from) * (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2) }
      if (!still) T += Math.min(dt, 50) / 1000
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform1f(ut!, T); gl.uniform1f(uc!, cloth.cover); gl.uniform1f(ua!, c.width / c.height); gl.uniform1f(up!, cloth.pad); gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); gl.getExtension('WEBGL_lose_context')?.loseContext() }
  }, [])
  return <canvas ref={cv} className="cloth" aria-hidden="true" />
}
