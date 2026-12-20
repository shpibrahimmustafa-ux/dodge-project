import { OrbitControls } from '@react-three/drei'
import { useCallback, useEffect, useRef, useState } from 'react'
import { InfoCard, Readout, SectionHeader } from '../components/ui/Section'
import { GEAR_RATIOS, SPECS } from '../data/specs'
import { useIsMobile } from '../hooks/useInView'
import { DRIVE_PARTS, Drivetrain3D, FINAL_DRIVE, makeDriveStore, SHIFT_ELEMENTS, type DrivePart } from '../three/Drivetrain3D'
import { SceneCanvas } from '../three/SceneCanvas'
import { Studio } from '../three/Studio'

const MODES = [
  { id: 'street', label: 'Street', rpm: 2200, desc: 'Early, smooth shifts at low revs.' },
  { id: 'sport', label: 'Sport', rpm: 4200, desc: 'Gears are held longer for sharper response.' },
  { id: 'track', label: 'Track', rpm: 6000, desc: 'Runs to the limiter with the quickest shifts.' },
] as const

const TIRE_C = 2 * Math.PI * 0.364 // м, шина 275/40R20 (≈ 0.73 м в диаметре)
const kmh = (rpm: number, ratio: number) => (ratio > 0 ? (rpm / ratio / FINAL_DRIVE) * TIRE_C * 0.06 : 0)

export function TransmissionSection() {
  const store = useRef(makeDriveStore())
  const [gear, setGear] = useState(1)
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>('street')
  const [part, setPart] = useState<DrivePart | null>(null)
  const [demo, setDemo] = useState(false)
  const [, force] = useState(0)
  const mobile = useIsMobile()

  const ratio = gear > 0 ? GEAR_RATIOS[gear - 1] : 0
  const modeRpm = MODES.find((m) => m.id === mode)!.rpm

  const selectGear = useCallback((g: number) => {
    setGear(g)
    store.current.gear = g
    store.current.ratio = g > 0 ? GEAR_RATIOS[g - 1] : 0
  }, [])

  const selectMode = (id: (typeof MODES)[number]['id']) => {
    setMode(id)
    store.current.target = MODES.find((m) => m.id === id)!.rpm
  }

  // демонстрация разгона: обороты растут до точки переключения, затем падают пропорционально передаточным числам
  useEffect(() => {
    if (!demo) return
    let g = 1
    selectGear(1)
    const shiftAt = mode === 'street' ? 2600 : mode === 'sport' ? 4800 : 6100
    store.current.target = 1200
    store.current.rpm = 1200
    const id = setInterval(() => {
      const st = store.current
      st.target = Math.min(shiftAt, st.target + (mode === 'track' ? 520 : 360) / Math.sqrt(g))
      if (st.rpm >= shiftAt - 60) {
        if (g >= 8) {
          setDemo(false)
          return
        }
        const prev = GEAR_RATIOS[g - 1]
        g++
        const next = GEAR_RATIOS[g - 1]
        st.rpm = st.rpm * (next / prev)
        st.target = st.rpm
        selectGear(g)
      }
    }, 120)
    return () => clearInterval(id)
  }, [demo, mode, selectGear])

  // обновление показаний (обороты меняются плавно внутри сцены)
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 120)
    return () => clearInterval(id)
  }, [])

  const rpm = store.current.rpm
  const outRpm = ratio ? rpm / ratio : 0
  const speed = Math.min(kmh(rpm, ratio), SPECS.topSpeedKmh)
  const info = part ? DRIVE_PARTS[part] : undefined

  return (
    <section id="transmission" className="relative overflow-hidden bg-ink py-24 md:py-32">
      <div className="pointer-events-none absolute -right-40 top-40 h-[520px] w-[520px] rounded-full bg-srt/10 blur-[150px]" />
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <SectionHeader
          index="03"
          eyebrow="Transmission"
          title={
            <>
              Torque<span className="text-srt">Flite</span> 8HP90
            </>
          }
          lead={`Power flow from the crankshaft to the rear wheels. Pick a gear and an SRT Drive Mode: every element’s speed is recalculated from the real gear ratios (${GEAR_RATIOS[0]} → ${GEAR_RATIOS[7]}) and the ${FINAL_DRIVE} final drive. The Hellcat’s standard gearbox is the Tremec TR-6060 6-speed manual; this scene shows the optional automatic.`}
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="relative h-[56vh] min-h-[420px] overflow-hidden border border-line bg-graphite md:h-[68vh]">
            <SceneCanvas camera={{ position: mobile ? [-1, 5.5, 11.5] : [-1.2, 3.8, 8.6], fov: 36 }}>
              <color attach="background" args={['#0b0b0d']} />
              <Studio intensity={0.7} red={0.6} shadowY={-1.1} shadowScale={16} />
              <group position={[0.3, 0, 0]}>
                <Drivetrain3D store={store} active={part} onHover={setPart} labels={!mobile} gear={gear} />
              </group>
              <OrbitControls enablePan={false} minDistance={4} maxDistance={13} enableDamping target={[-0.4, 0, 0]} />
            </SceneCanvas>
            <div className="pointer-events-none absolute left-4 top-4 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
              Red pulses show torque flow
            </div>
            <div className="pointer-events-none absolute bottom-4 right-4 font-mono text-[10px] uppercase tracking-[0.15em] text-mute">
              Simplified: 1 of 4 planetary gearsets
            </div>
          </div>

          <aside className="flex flex-col gap-4">
            <div className="glass p-5">
              <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">Gear</div>
              <div className="grid grid-cols-5 gap-2">
                <button className="btn-ghost" data-active={gear === 0} onClick={() => selectGear(0)}>N</button>
                {GEAR_RATIOS.map((r, i) => (
                  <button key={r} className="btn-ghost flex-col !py-2" data-active={gear === i + 1} onClick={() => selectGear(i + 1)}>
                    <span className="font-display text-lg leading-none">{i + 1}</span>
                    <span className="text-[9px] text-mute">{r.toFixed(2)}</span>
                  </button>
                ))}
              </div>

              <div className="mb-3 mt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">SRT Drive Mode</div>
              <div className="grid grid-cols-3 gap-2">
                {MODES.map((m) => (
                  <button key={m.id} className="btn-ghost" data-active={mode === m.id} onClick={() => selectMode(m.id)}>
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-mute">{MODES.find((m) => m.id === mode)!.desc}</p>

              <button className="btn-srt mt-5 w-full justify-center" onClick={() => (demo ? (setDemo(false), (store.current.target = modeRpm)) : setDemo(true))}>
                {demo ? 'Stop' : 'Run 1 → 8'}
              </button>
            </div>

            <div className="glass grid grid-cols-2 gap-4 p-5">
              <Readout label="Engine" value={Math.round(rpm)} unit="rpm" />
              <Readout label="Gearbox output" value={Math.round(outRpm)} unit="rpm" />
              <Readout label="Torque multiplication" value={ratio ? `×${(ratio * FINAL_DRIVE).toFixed(1)}` : '—'} />
              <Readout label="Speed" value={Math.round(speed)} unit="km/h" />
              <div className="col-span-2 font-mono text-[10px] uppercase tracking-[0.18em] text-mute">
                Clutches: <span className="text-white">{gear ? SHIFT_ELEMENTS[gear].join(' · ') : 'open'}</span>
              </div>
            </div>

            <InfoCard title={info?.name} desc={info?.desc} hint="Hover a drivetrain component" />
          </aside>
        </div>
      </div>
    </section>
  )
}
