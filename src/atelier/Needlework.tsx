import './needlework.css'

// The underlying path is calibrated to one unit per stitch. Keep the holes
// stationary while the reveal mask moves, including when scrolling backwards.
export function RunningStitch({ path, mask }: { path: string, mask: string }) {
  const holes = '0 .62 0 .38'
  return <g className="running-stitch" mask={`url(#${mask})`} strokeLinecap="round">
    <use href={path} className="return-thread" strokeDasharray=".38 .62" strokeDashoffset=".38" />
    <use href={path} className="pucker" strokeDasharray={holes} />
    <use href={path} className="puncture" strokeDasharray={holes} />
    <use href={path} className="silk-stitch" strokeDasharray=".62 .38" />
    <use href={path} className="lustre" strokeDasharray=".5 .5" strokeDashoffset="-.06" />
  </g>
}

// The origin is the contact point. The cloth hides the shaft below y=0.
// The loop shortens with the eye, which starts 100 units above the fabric.
export function Needle({ trailing = false }: { trailing?: boolean }) {
  return <>
    <defs>
      <linearGradient id="steel">
        <stop stopColor="#704517" /><stop offset=".28" stopColor="#ffecb9" /><stop offset=".54" stopColor="#fffced" />
        <stop offset=".76" stopColor="#c29b57" /><stop offset="1" stopColor="#69401d" />
      </linearGradient>
      <radialGradient id="dent">
        <stop stopColor="#421c12" stopOpacity=".78" />
        <stop offset=".52" stopColor="#81531d" stopOpacity=".22" />
        <stop offset="1" stopColor="#f9ca82" stopOpacity="0" />
      </radialGradient>
      <clipPath id="cloth-edge"><rect x="-16" y="-120" width="32" height="120" /></clipPath>
    </defs>
    <g className="contact">
      <ellipse rx="15" ry="10" fill="url(#dent)" />
      <path d="M-6 1Q0 5 6 1" stroke="#fff2cc" strokeWidth="1.4" />
      <ellipse rx="3.3" ry="2" fill="#57251b" />
    </g>
    <g className="needle-tilt">
      <g clipPath="url(#cloth-edge)">
        <g className="shaft">
          <path d="M1 1L4 -103" stroke="#593317" strokeWidth="3" opacity=".28" />
          <path d="M0 2Q-3 -60 -3 -104C-3 -111 3 -111 3 -104Q3 -60 0 2Z
            M0 -106C-1.8 -106 -1.8 -95 0 -95S1.8 -106 0 -106Z"
            fill="url(#steel)" fillRule="evenodd" stroke="#73421e" strokeWidth=".7" />
        </g>
      </g>
      <g stroke="var(--oxblood)" strokeWidth="1.9" strokeLinecap="round">
        <path className="thread-loop" d="M0 0C35 -25 -24 -70 0 -100" />
        {trailing && <g className="shaft">
          <path className="loose-end" d="M0 -100C11 -150 90 -113 53 -72S19 -135 93 -150S194 -110 286 -158"/>
        </g>}
      </g>
    </g>
  </>
}
