import { motion, useInView } from 'framer-motion'
import gsap from 'gsap'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SectionHeader } from '../components/ui/Section'
import { MODEL, SPECS } from '../data/specs'

type Unit = 'imperial' | 'metric'

function Counter({ to, decimals = 0, run }: { to: number; decimals?: number; run: boolean }) {
  const el = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!run || !el.current) return
    const o = { v: 0 }
    const tw = gsap.to(o, {
      v: to,
      duration: 2.2,
      ease: 'power3.out',
      onUpdate: () => {
        if (el.current) el.current.textContent = o.v.toFixed(decimals)
      },
    })
    return () => {
      tw.kill()
    }
  }, [to, decimals, run])
  return <span ref={el}>{(0).toFixed(decimals)}</span>
}

/* ----- curves built from the official peak points (656 lb-ft @ 4800, 717 hp @ 6000) ----- */
const TORQUE_PTS: [number, number][] = [
  [1000, 380], [1500, 452], [2000, 520], [2500, 570], [3000, 605], [3500, 628], [4000, 645],
  [4500, 654], [4800, 656], [5200, 652], [5600, 642], [6000, 627.6], [6200, 600], [6500, 560],
]
function torqueAt(rpm: number) {
  for (let i = 0; i < TORQUE_PTS.length - 1; i++) {
    const [r0, t0] = TORQUE_PTS[i]
    const [r1, t1] = TORQUE_PTS[i + 1]
    if (rpm >= r0 && rpm <= r1) {
      const k = (rpm - r0) / (r1 - r0)
      const s = k * k * (3 - 2 * k) * 0.35 + k * 0.65
      return t0 + (t1 - t0) * s
    }
  }
  return TORQUE_PTS[TORQUE_PTS.length - 1][1]
}
const hpAt = (rpm: number) => (torqueAt(rpm) * rpm) / 5252

function PowerChart({ unit, run }: { unit: Unit; run: boolean }) {
  const W = 760
  const H = 360
  const pad = { l: 56, r: 56, t: 24, b: 40 }
  const rpmMin = 1000
  const rpmMax = 6500
  const kP = unit === 'imperial' ? 1 : 0.7457
  const kT = unit === 'imperial' ? 1 : 1.3558
  const maxV = unit === 'imperial' ? 800 : 1000
  const ticks = unit === 'imperial' ? [0, 200, 400, 600, 800] : [0, 250, 500, 750, 1000]
  const x = (rpm: number) => pad.l + ((rpm - rpmMin) / (rpmMax - rpmMin)) * (W - pad.l - pad.r)
  const y = (v: number) => H - pad.b - (v / maxV) * (H - pad.t - pad.b)
  const [hoverRpm, setHoverRpm] = useState<number | null>(null)

  const { tPath, hPath } = useMemo(() => {
    let t = ''
    let h = ''
    for (let r = rpmMin; r <= rpmMax; r += 50) {
      t += `${r === rpmMin ? 'M' : 'L'}${x(r).toFixed(1)},${y(torqueAt(r) * kT).toFixed(1)}`
      h += `${r === rpmMin ? 'M' : 'L'}${x(r).toFixed(1)},${y(hpAt(r) * kP).toFixed(1)}`
    }
    return { tPath: t, hPath: h }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit])

  const conv = (hp: number, tq: number) =>
    unit === 'imperial'
      ? { p: `${Math.round(hp)} hp`, t: `${Math.round(tq)} lb-ft` }
      : { p: `${Math.round(hp * 0.7457)} kW`, t: `${Math.round(tq * 1.3558)} N·m` }

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    const rpm = rpmMin + ((px - pad.l) / (W - pad.l - pad.r)) * (rpmMax - rpmMin)
    setHoverRpm(rpm >= rpmMin && rpm <= rpmMax ? Math.round(rpm / 50) * 50 : null)
  }

  const peak = conv(SPECS.hp, SPECS.torqueLbFt)
  const hv = hoverRpm ? conv(hpAt(hoverRpm), torqueAt(hoverRpm)) : null

  return (
    <div className="glass relative p-4 md:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-5 font-mono text-[10px] uppercase tracking-[0.2em]">
          <span className="flex items-center gap-2"><i className="h-0.5 w-5 bg-srt" />Power</span>
          <span className="flex items-center gap-2"><i className="h-0.5 w-5 bg-white/70" />Torque</span>
        </div>
        <div className="font-mono text-[11px] text-mute">
          {hv ? (
            <>
              <span className="text-white">{hoverRpm} rpm</span> · <span className="text-srt">{hv.p}</span> · {hv.t}
            </>
          ) : (
            'Move across the chart'
          )}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" onPointerMove={onMove} onPointerLeave={() => setHoverRpm(null)}>
        <defs>
          <linearGradient id="hpfill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#e10600" stopOpacity="0.35" />
            <stop offset="1" stopColor="#e10600" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#202124" />
            <text x={pad.l - 10} y={y(v) + 4} fill="#6b6c72" fontSize="10" textAnchor="end" fontFamily="JetBrains Mono">{v}</text>
          </g>
        ))}
        {[1000, 2000, 3000, 4000, 5000, 6000].map((r) => (
          <text key={r} x={x(r)} y={H - 16} fill="#6b6c72" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono">{r}</text>
        ))}
        <text x={W - pad.r} y={H - 2} fill="#6b6c72" fontSize="9" textAnchor="end" fontFamily="JetBrains Mono">RPM</text>
        <rect x={x(6200)} y={pad.t} width={x(6500) - x(6200)} height={H - pad.t - pad.b} fill="#e10600" opacity="0.08" />

        <motion.path d={`${hPath} L${x(rpmMax)},${y(0)} L${x(rpmMin)},${y(0)} Z`} fill="url(#hpfill)" initial={{ opacity: 0 }} animate={{ opacity: run ? 1 : 0 }} transition={{ duration: 1.2, delay: 1.4 }} />
        <motion.path key={'t' + unit} d={tPath} fill="none" stroke="#e8e8ea" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: run ? 1 : 0 }} transition={{ duration: 2, ease: 'easeInOut' }} />
        <motion.path key={'h' + unit} d={hPath} fill="none" stroke="#e10600" strokeWidth="3" style={{ filter: 'drop-shadow(0 0 6px rgba(225,6,0,.7))' }} initial={{ pathLength: 0 }} animate={{ pathLength: run ? 1 : 0 }} transition={{ duration: 2.2, ease: 'easeInOut', delay: 0.2 }} />

        {/* peak points */}
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: run ? 1 : 0 }} transition={{ delay: 2.2 }}>
          <circle cx={x(6000)} cy={y(717 * kP)} r="5" fill="#e10600" />
          <text x={x(6000)} y={y(717 * kP) - 12} fill="#fff" fontSize="11" textAnchor="middle" fontFamily="Oswald">{peak.p} @ 6000</text>
          <circle cx={x(4800)} cy={y(656 * kT)} r="4" fill="#fff" />
          <text x={x(4800)} y={y(656 * kT) - 12} fill="#cfcfd2" fontSize="11" textAnchor="middle" fontFamily="Oswald">{peak.t} @ 4800</text>
        </motion.g>

        {hoverRpm && (
          <g>
            <line x1={x(hoverRpm)} x2={x(hoverRpm)} y1={pad.t} y2={H - pad.b} stroke="#fff" strokeOpacity="0.3" strokeDasharray="3 3" />
            <circle cx={x(hoverRpm)} cy={y(hpAt(hoverRpm) * kP)} r="4" fill="#e10600" stroke="#fff" />
            <circle cx={x(hoverRpm)} cy={y(torqueAt(hoverRpm) * kT)} r="3.5" fill="#fff" />
          </g>
        )}
      </svg>
      <p className="mt-2 text-[11px] text-mute">
        Schematic curve built from the official peak figures. Dodge does not publish its factory dyno charts.
      </p>
    </div>
  )
}

function LaunchTimeline() {
  const [t, setT] = useState(0)
  const [running, setRunning] = useState(false)
  const raf = useRef(0)
  const total = SPECS.quarterMileS

  const launch = () => {
    cancelAnimationFrame(raf.current)
    setRunning(true)
    const start = performance.now()
    const tick = (now: number) => {
      const s = (now - start) / 1000
      setT(Math.min(total, s))
      if (s < total) raf.current = requestAnimationFrame(tick)
      else setRunning(false)
    }
    raf.current = requestAnimationFrame(tick)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // distance ~ t^1.6: a qualitative launch model with falling acceleration
  const dist = Math.pow(t / total, 1.6)
  const passed60 = t >= SPECS.zeroSixtyS

  return (
    <div className="glass p-5 md:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute">Quarter mile · 402 m</div>
          <div className="font-display text-5xl tabular-nums">
            {t.toFixed(2)}
            <span className="ml-1 text-lg text-mute">s</span>
          </div>
        </div>
        <button className="btn-srt" onClick={launch} disabled={running}>
          {running ? 'Launch…' : t > 0 ? 'Again' : 'Launch'}
        </button>
      </div>
      <div className="relative h-14 border-y border-line bg-[repeating-linear-gradient(90deg,transparent_0_38px,#1b1c1f_38px_40px)]">
        <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-srt/0 to-srt/40" style={{ width: `${dist * 100}%` }} />
        <div className="absolute top-1/2 -translate-y-1/2" style={{ left: `calc(${dist * 100}% - 34px)` }}>
          <svg width="34" height="14" viewBox="0 0 34 14">
            <path d="M1 10 L4 6 L12 5 L17 1 L26 1 L31 6 L33 7 L33 11 L1 11Z" fill="#e10600" />
            <circle cx="8" cy="11.5" r="2.5" fill="#111" stroke="#666" />
            <circle cx="27" cy="11.5" r="2.5" fill="#111" stroke="#666" />
          </svg>
        </div>
        <div className="absolute inset-y-0 right-0 w-1 bg-[repeating-linear-gradient(0deg,#fff_0_4px,#000_4px_8px)]" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 font-mono text-[11px] uppercase tracking-wider">
        <div className={passed60 ? 'text-white' : 'text-mute'}>
          0–60 mph · {passed60 ? `${SPECS.zeroSixtyS} s ✓` : '—'}
        </div>
        <div className={t >= total ? 'text-srt' : 'text-mute'}>Finish · {t >= total ? `${total} s ✓` : '—'}</div>
      </div>
      <p className="mt-3 text-[11px] text-mute">The timer runs in real time. Quarter-mile time is Dodge’s figure; 0–60 comes from independent tests.</p>
    </div>
  )
}

export function PerformanceSection() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-120px' })
  const [unit, setUnit] = useState<Unit>('metric')

  const stats =
    unit === 'imperial'
      ? [
          { label: 'Power', value: SPECS.hp, unit: 'hp', sub: `@ ${SPECS.hpRpm} rpm` },
          { label: 'Torque', value: SPECS.torqueLbFt, unit: 'lb-ft', sub: `@ ${SPECS.torqueRpm} rpm` },
          { label: 'Displacement', value: SPECS.displacementL, unit: 'L', dec: 1, sub: '376 cu in · V8' },
          { label: '0–60 mph', value: SPECS.zeroSixtyS, unit: 's', dec: 1, sub: 'independent tests' },
          { label: 'Top speed', value: SPECS.topSpeedMph, unit: 'mph', sub: 'Dodge figure' },
          { label: 'Quarter mile', value: SPECS.quarterMileS, unit: 's', dec: 1, sub: 'Dodge figure' },
        ]
      : [
          { label: 'Power', value: 727, unit: 'PS', sub: `${SPECS.kw} kW @ ${SPECS.hpRpm} rpm` },
          { label: 'Torque', value: SPECS.torqueNm, unit: 'N·m', sub: `@ ${SPECS.torqueRpm} rpm` },
          { label: 'Displacement', value: SPECS.displacementCc, unit: 'cc', sub: '6.2 L · V8 · supercharged' },
          { label: '0–96 km/h', value: SPECS.zeroSixtyS, unit: 's', dec: 1, sub: '0–60 mph, independent tests' },
          { label: 'Top speed', value: SPECS.topSpeedKmh, unit: 'km/h', sub: '199 mph, Dodge figure' },
          { label: 'Quarter mile', value: SPECS.quarterMileS, unit: 's', dec: 1, sub: 'Dodge figure' },
        ]

  return (
    <section id="performance" className="relative overflow-hidden bg-graphite py-24 md:py-32">
      <div className="pointer-events-none absolute left-1/2 top-0 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-srt to-transparent" />
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <SectionHeader
            index="06"
            eyebrow="Performance"
            title={
              <>
                Numbers <span className="text-srt">without compromise</span>
              </>
            }
            lead={`One version only: ${MODEL.name} ${MODEL.years} (${MODEL.note}). No mixing with Redeye, Widebody or Super Stock figures.`}
          />
          <div className="flex gap-2 self-start md:self-end">
            <button className="btn-ghost" data-active={unit === 'metric'} onClick={() => setUnit('metric')}>Metric</button>
            <button className="btn-ghost" data-active={unit === 'imperial'} onClick={() => setUnit('imperial')}>Imperial</button>
          </div>
        </div>

        <div ref={ref} className="mt-14 grid grid-cols-2 gap-px bg-line md:grid-cols-3 xl:grid-cols-6">
          {stats.map((s, i) => (
            <motion.div
              key={s.label + unit}
              initial={{ opacity: 0, y: 30 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: i * 0.08, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="group relative bg-graphite p-5 md:p-7"
            >
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute">{s.label}</div>
              <div className="mt-3 font-display text-4xl font-semibold tabular-nums md:text-5xl">
                <Counter to={s.value} decimals={s.dec ?? 0} run={inView} />
                <span className="ml-1.5 text-base font-normal text-srt">{s.unit}</span>
              </div>
              <div className="mt-2 text-[11px] text-mute">{s.sub}</div>
              <span className="absolute bottom-0 left-0 h-px w-0 bg-srt transition-all duration-700 group-hover:w-full" />
            </motion.div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <PowerChart unit={unit} run={inView} />
          <LaunchTimeline />
        </div>
      </div>
    </section>
  )
}
