// Four flat illustrated scenes, animated with CSS only (no library). One per story chapter.
const GOLD = '#e2b865', ROSE = '#b3173f'

function Fibre() {
  return (<svg viewBox="0 0 400 300" className="scene-svg" role="img" aria-label="A mountain goat grazing in the snow">
    <defs><linearGradient id="sky0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b0a1c" /><stop offset="1" stopColor="#7a2742" /></linearGradient></defs>
    <rect width="400" height="300" rx="14" fill="url(#sky0)" />
    <circle className="moon" cx="310" cy="70" r="30" fill="#ffe2b0" />
    <g className="cloud c1"><ellipse cx="90" cy="60" rx="38" ry="11" fill="#fff" opacity=".18" /><ellipse cx="115" cy="54" rx="24" ry="10" fill="#fff" opacity=".18" /></g>
    <g className="cloud c2"><ellipse cx="240" cy="100" rx="32" ry="9" fill="#fff" opacity=".13" /></g>
    <g className="far"><path d="M-20,210 L60,110 L110,170 L170,90 L240,180 L300,120 L420,210Z" fill="#4a1a33" /><path d="M170,90 L150,118 L170,112 L186,122Z M60,110 L46,130 L62,126 L72,134Z" fill="#fff" opacity=".7" /></g>
    <g className="mid"><path d="M-30,250 L40,170 L100,215 L170,150 L260,235 L330,165 L430,250Z" fill="#2b0f22" /><path d="M170,150 L150,175 L170,170 L190,180Z" fill="#fff" opacity=".6" /></g>
    <path d="M0,300 L0,240 Q120,215 220,235 T400,225 L400,300Z" fill="#f4ecdf" />
    <path d="M0,300 L0,262 Q140,245 260,262 T400,255 L400,300Z" fill="#e5d9c7" />
    <g className="goat">
      <g fill="#3a2a28"><rect x="118" y="238" width="8" height="30" rx="3" /><rect x="134" y="240" width="8" height="28" rx="3" /><rect x="170" y="240" width="8" height="28" rx="3" /><rect x="184" y="238" width="8" height="30" rx="3" /></g>
      <ellipse cx="152" cy="226" rx="52" ry="28" fill="#f7efe2" /><circle cx="122" cy="214" r="14" fill="#fff" /><circle cx="150" cy="206" r="16" fill="#fff" /><circle cx="180" cy="214" r="15" fill="#fff" />
      <path d="M200,222 q10,-4 12,6" stroke="#f7efe2" strokeWidth="8" fill="none" strokeLinecap="round" />
      <g className="ghead"><path d="M196,216 Q214,200 222,214 Q226,232 210,234 Q198,232 196,216Z" fill="#f7efe2" /><path d="M214,234 q-3,14 4,18 q4,-6 -1,-18" fill="#e5d9c7" /><circle cx="214" cy="218" r="2.2" fill="#1a0a12" /><path d="M204,204 q-16,-22 -2,-34 M210,204 q-4,-24 12,-30" stroke="#8a6a4a" strokeWidth="4" fill="none" strokeLinecap="round" /><ellipse cx="200" cy="212" rx="6" ry="3.5" fill="#d9c9b3" transform="rotate(-30 200 212)" /></g>
    </g>
    {Array.from({ length: 16 }, (_, i) => <circle key={i} className="snow" cx={12 + i * 24} cy="-10" r={i % 3 + 1.5} fill="#fff" opacity=".85" style={{ animationDelay: `${-i * .55}s`, animationDuration: `${5 + (i % 4)}s` }} />)}
  </svg>)
}

function Loom() {
  const warp = Array.from({ length: 21 }, (_, i) => 90 + i * 11)
  return (<svg viewBox="0 0 400 300" className="scene-svg" role="img" aria-label="A loom weaving cloth">
    <rect width="400" height="300" rx="14" fill="#06241d" />
    <rect x="62" y="30" width="276" height="16" rx="5" fill="#6b4a2a" /><rect x="62" y="262" width="276" height="16" rx="5" fill="#6b4a2a" />
    <rect x="62" y="30" width="14" height="248" rx="5" fill="#8a5a2b" /><rect x="324" y="30" width="14" height="248" rx="5" fill="#8a5a2b" />
    <g stroke={GOLD} strokeWidth="1.6" opacity=".85"><g className="shedA">{warp.filter((_, i) => i % 2 === 0).map(x => <line key={x} x1={x} y1="46" x2={x} y2="262" />)}</g><g className="shedB">{warp.filter((_, i) => i % 2 === 1).map(x => <line key={x} x1={x} y1="46" x2={x} y2="262" />)}</g></g>
    <g><rect x="80" y="196" width="240" height="66" fill="#0d7a5a" /><g stroke="#063d2e" strokeWidth="1">{Array.from({ length: 11 }, (_, i) => <line key={i} x1="80" x2="320" y1={200 + i * 6} y2={200 + i * 6} />)}</g><rect x="80" y="196" width="240" height="66" fill="none" /><g fill={GOLD} opacity=".9">{Array.from({ length: 6 }, (_, i) => <path key={i} d="M0,-7 L7,0 L0,7 L-7,0Z" transform={`translate(${108 + i * 36} 229)`} />)}</g></g>
    <rect className="weftline" x="80" y="188" width="240" height="4" rx="2" fill={ROSE} />
    <g className="shuttle"><rect x="70" y="180" width="38" height="18" rx="9" fill="#d9a441" /><rect x="70" y="180" width="38" height="18" rx="9" fill="none" stroke="#6b4a2a" strokeWidth="2" /><circle cx="76" cy="189" r="3" fill="#6b4a2a" /></g>
  </svg>)
}

const PAISLEY_BIG = 'M200,56.5 C271.5,67.5 293.5,159 244,221.5 C216.5,254.5 150.5,249 139.5,188.5 C128.5,128 161.5,84 200,56.5Z'
function Stitch() {
  return (<svg viewBox="0 0 400 300" className="scene-svg" role="img" aria-label="A needle stitching a paisley in an embroidery hoop">
    <defs><clipPath id="hoopclip"><circle cx="200" cy="150" r="118" /></clipPath></defs>
    <rect width="400" height="300" rx="14" fill="#0a0d28" />
    <circle cx="200" cy="150" r="118" fill="#101a4a" />
    <g clipPath="url(#hoopclip)" opacity=".5">{Array.from({ length: 9 }, (_, i) => <circle key={i} cx={95 + (i % 3) * 105} cy={85 + Math.floor(i / 3) * 65} r="3.5" fill={GOLD} />)}</g>
    <path d={PAISLEY_BIG} pathLength={1} className="stitchpath" fill="none" stroke={GOLD} strokeWidth="3" strokeDasharray="1" strokeLinecap="round" />
    <path d={PAISLEY_BIG} pathLength={1} className="stitchpath s2" transform="translate(200 150) scale(.55) translate(-200 -150)" fill="none" stroke="#f3d58a" strokeWidth="4" strokeLinecap="round" />
    <circle cx="200" cy="150" r="118" fill="none" stroke="#8a5a2b" strokeWidth="12" /><circle cx="200" cy="150" r="124" fill="none" stroke="#6b4a2a" strokeWidth="3" /><rect x="190" y="268" width="20" height="16" rx="3" fill="#6b4a2a" />
    <g className="needle"><line x1="-18" y1="0" x2="14" y2="0" stroke="#e8edf5" strokeWidth="3" strokeLinecap="round" /><ellipse cx="-14" cy="0" rx="2.4" ry="1.2" fill="#0a0d28" /><path d="M-16,0 q-14,10 -26,2" stroke={GOLD} strokeWidth="2" fill="none" /></g>
  </svg>)
}

function Ride() {
  return (<svg viewBox="0 0 400 300" className="scene-svg" role="img" aria-label="A rider delivering a parcel on a scooter">
    <defs><linearGradient id="sky3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a1604" /><stop offset="1" stopColor="#d9731a" /></linearGradient></defs>
    <rect width="400" height="300" rx="14" fill="url(#sky3)" />
    <circle cx="300" cy="130" r="44" fill="#ffd98a" opacity=".9" />
    <g className="city2"><g fill="#6b2a05" opacity=".7">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <rect key={i} x={i * 70} y={150 - (i * 37 % 50)} width="46" height={110 + (i * 37 % 50)} />)}</g></g>
    <g className="city1"><g fill="#2c1004">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <g key={i}><rect x={i * 62 + 10} y={180 - (i * 53 % 40)} width="40" height="100" /><rect x={i * 62 + 20} y={190 - (i * 53 % 40)} width="6" height="8" fill="#ffd98a" /><rect x={i * 62 + 34} y={190 - (i * 53 % 40)} width="6" height="8" fill="#ffd98a" opacity=".7" /></g>)}</g></g>
    <rect y="248" width="400" height="52" fill="#1a0a05" /><line className="dashes" x1="0" y1="272" x2="400" y2="272" stroke="#ffd98a" strokeWidth="3" strokeDasharray="26 22" />
    <g className="rider">
      <g className="wheel"><circle cx="128" cy="244" r="17" fill="#111" stroke="#999" strokeWidth="3" /><line x1="128" y1="230" x2="128" y2="258" stroke="#999" strokeWidth="2" /><line x1="114" y1="244" x2="142" y2="244" stroke="#999" strokeWidth="2" /></g>
      <g className="wheel"><circle cx="232" cy="244" r="17" fill="#111" stroke="#999" strokeWidth="3" /><line x1="232" y1="230" x2="232" y2="258" stroke="#999" strokeWidth="2" /><line x1="218" y1="244" x2="246" y2="244" stroke="#999" strokeWidth="2" /></g>
      <path d="M118,236 Q124,208 150,214 L206,214 Q232,196 240,176 L252,180 Q246,214 236,236Z" fill="#c9962f" /><rect x="146" y="204" width="62" height="12" rx="6" fill="#4a2a10" />
      <g className="box"><rect x="100" y="176" width="52" height="40" rx="4" fill="#f4ecdf" /><rect x="100" y="192" width="52" height="7" fill={ROSE} /><rect x="122" y="176" width="8" height="40" fill={ROSE} /></g>
      <rect x="174" y="168" width="20" height="40" rx="9" fill="#0d7a5a" /><circle cx="186" cy="156" r="10" fill="#e2b99a" /><path d="M175,154 Q186,138 198,154Z" fill="#b3173f" />
      <path d="M192,176 L238,178" stroke="#0d7a5a" strokeWidth="7" strokeLinecap="round" />
    </g>
  </svg>)
}

export const SCENES = [Fibre, Loom, Stitch, Ride]
