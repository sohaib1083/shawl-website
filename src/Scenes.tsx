// Four flat illustrated scenes, animated with CSS only (no library). One per story chapter.
const GOLD = '#e2b865', ROSE = '#a11338'

export function Ride() {
  return (<svg viewBox="0 0 400 300" className="scene-svg" role="img" aria-label="A rider delivering a parcel on a scooter">
    <defs><linearGradient id="sky3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a0812" /><stop offset="1" stopColor="#a11338" /></linearGradient></defs>
    <rect width="400" height="300" rx="14" fill="url(#sky3)" />
    <circle cx="300" cy="130" r="44" fill="#f4e3d0" opacity=".9" />
    <g className="city2"><g fill="#6d1730" opacity=".7">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <rect key={i} x={i * 70} y={150 - (i * 37 % 50)} width="46" height={110 + (i * 37 % 50)} />)}</g></g>
    <g className="city1"><g fill="#33101b">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <g key={i}><rect x={i * 62 + 10} y={180 - (i * 53 % 40)} width="40" height="100" /><rect x={i * 62 + 20} y={190 - (i * 53 % 40)} width="6" height="8" fill="#f4e3d0" /><rect x={i * 62 + 34} y={190 - (i * 53 % 40)} width="6" height="8" fill="#f4e3d0" opacity=".7" /></g>)}</g></g>
    <rect y="248" width="400" height="52" fill="#1c080e" /><line className="dashes" x1="0" y1="272" x2="400" y2="272" stroke="#f4e3d0" strokeWidth="3" strokeDasharray="26 22" />
    <g className="rider">
      <g className="wheel"><circle cx="128" cy="244" r="17" fill="#111" stroke="#999" strokeWidth="3" /><line x1="128" y1="230" x2="128" y2="258" stroke="#999" strokeWidth="2" /><line x1="114" y1="244" x2="142" y2="244" stroke="#999" strokeWidth="2" /></g>
      <g className="wheel"><circle cx="232" cy="244" r="17" fill="#111" stroke="#999" strokeWidth="3" /><line x1="232" y1="230" x2="232" y2="258" stroke="#999" strokeWidth="2" /><line x1="218" y1="244" x2="246" y2="244" stroke="#999" strokeWidth="2" /></g>
      <path d="M118,236 Q124,208 150,214 L206,214 Q232,196 240,176 L252,180 Q246,214 236,236Z" fill="#f4efe9" /><rect x="146" y="204" width="62" height="12" rx="6" fill="#33101b" />
      <g className="box"><rect x="100" y="176" width="52" height="40" rx="4" fill="#f4ecdf" /><rect x="100" y="192" width="52" height="7" fill={ROSE} /><rect x="122" y="176" width="8" height="40" fill={ROSE} /></g>
      <rect x="174" y="168" width="20" height="40" rx="9" fill="#ad7748" /><circle cx="186" cy="156" r="10" fill="#e2b99a" /><path d="M175,154 Q186,138 198,154Z" fill="#f4efe9" />
      <path d="M192,176 L238,178" stroke="#ad7748" strokeWidth="7" strokeLinecap="round" />
    </g>
  </svg>)
}

