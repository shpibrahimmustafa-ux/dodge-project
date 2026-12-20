import { useEffect, useRef } from 'react'

/**
 * Тахометр SVG. Читает обороты через getter в requestAnimationFrame,
 * чтобы не вызывать ре-рендер React 60 раз в секунду.
 */
export function Tachometer({ getRpm, max = 7000, redline = 6200, size = 200 }: { getRpm: () => number; max?: number; redline?: number; size?: number }) {
  const needle = useRef<SVGLineElement>(null)
  const text = useRef<SVGTextElement>(null)
  const arc = useRef<SVGPathElement>(null)
  const R = 80
  const start = -225
  const sweep = 270
  const toXY = (deg: number, r = R) => {
    const a = (deg * Math.PI) / 180
    return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r]
  }
  const arcPath = (from: number, to: number, r = R) => {
    const [x1, y1] = toXY(from, r)
    const [x2, y2] = toXY(to, r)
    const large = to - from > 180 ? 1 : 0
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`
  }

  useEffect(() => {
    let raf = 0
    const loop = () => {
      const rpm = getRpm()
      const deg = start + (Math.min(rpm, max) / max) * sweep
      const [x, y] = toXY(deg, R - 14)
      needle.current?.setAttribute('x2', String(x))
      needle.current?.setAttribute('y2', String(y))
      if (text.current) text.current.textContent = String(Math.round(rpm / 10) * 10)
      if (arc.current) {
        arc.current.setAttribute('d', arcPath(start, Math.max(start + 0.5, deg)))
        arc.current.setAttribute('stroke', rpm > redline ? '#ff1a0a' : '#e10600')
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getRpm])

  const ticks = Array.from({ length: max / 500 + 1 }, (_, i) => i * 500)
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className="block">
      <path d={arcPath(start, start + sweep)} stroke="#222327" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d={arcPath(start + (redline / max) * sweep, start + sweep, R + 8)} stroke="#e10600" strokeWidth="3" fill="none" opacity="0.8" />
      <path ref={arc} stroke="#e10600" strokeWidth="6" fill="none" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 6px rgba(225,6,0,.8))' }} />
      {ticks.map((t) => {
        const d = start + (t / max) * sweep
        const major = t % 1000 === 0
        const [x1, y1] = toXY(d, R - (major ? 12 : 7))
        const [x2, y2] = toXY(d, R - 3)
        const [tx, ty] = toXY(d, R - 24)
        return (
          <g key={t}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={t >= redline ? '#e10600' : '#6b6c72'} strokeWidth={major ? 2 : 1} />
            {major && (
              <text x={tx} y={ty + 3} fill="#8a8b91" fontSize="9" textAnchor="middle" fontFamily="JetBrains Mono">
                {t / 1000}
              </text>
            )}
          </g>
        )
      })}
      <line ref={needle} x1="100" y1="100" x2="100" y2="30" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <circle cx="100" cy="100" r="6" fill="#e10600" />
      <text ref={text} x="100" y="146" fill="#fff" fontSize="22" textAnchor="middle" fontFamily="Oswald" fontWeight="600">
        800
      </text>
      <text x="100" y="160" fill="#8a8b91" fontSize="8" textAnchor="middle" fontFamily="JetBrains Mono" letterSpacing="2">
        RPM
      </text>
    </svg>
  )
}
