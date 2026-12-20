import { OrbitControls } from '@react-three/drei'
import { useEffect, useRef, useState } from 'react'
import { InfoCard, SectionHeader } from '../components/ui/Section'
import { SPECS } from '../data/specs'
import { useIsMobile } from '../hooks/useInView'
import { CHASSIS_PARTS, Chassis3D, makeChassisStore, type ChassisPart, type LoadMode } from '../three/Chassis3D'
import { SceneCanvas } from '../three/SceneCanvas'
import { Studio } from '../three/Studio'

const MODES: { id: LoadMode; label: string; desc: string }[] = [
  { id: 'road', label: 'Road', desc: 'Uneven surface: each wheel follows the profile with its own phase.' },
  { id: 'bump', label: 'Bump', desc: 'The front axle hits first, the rear a fraction of a second later.' },
  { id: 'brake', label: 'Braking', desc: 'Weight moves forward: the nose dives and the rear unloads.' },
  { id: 'accel', label: 'Launch', desc: 'Weight moves back: the rear suspension compresses (squat).' },
  { id: 'corner', label: 'Cornering', desc: 'Body roll: the outer wheels compress, the inner ones unload.' },
  { id: 'idle', label: 'At rest', desc: 'Static ride height under the car’s own weight.' },
]

export function SuspensionSection() {
  const store = useRef(makeChassisStore())
  const [mode, setMode] = useState<LoadMode>('road')
  const [part, setPart] = useState<ChassisPart | null>(null)
  const [readout, setReadout] = useState([0, 0, 0, 0])
  const mobile = useIsMobile()

  const select = (m: LoadMode) => {
    setMode(m)
    store.current.mode = m
    if (m === 'bump') store.current.bumpAt = store.current.t + 0.05
  }

  useEffect(() => {
    const id = setInterval(() => setReadout([...store.current.travel]), 100)
    return () => clearInterval(id)
  }, [])

  const info = part ? CHASSIS_PARTS[part] : undefined
  const labels = ['FL', 'FR', 'RL', 'RR']

  return (
    <section id="suspension" className="relative overflow-hidden bg-graphite py-24 md:py-32">
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <SectionHeader
          index="04"
          eyebrow="Suspension & chassis"
          title={
            <>
              Suspension & <span className="text-srt">chassis</span>
            </>
          }
          lead={`${SPECS.frontSuspension} at the front, ${SPECS.rearSuspension.toLowerCase()} at the rear. Rotate the model and pick a load scenario: every wheel has its own spring-damper, and the arms and links move in real time.`}
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="relative h-[56vh] min-h-[420px] overflow-hidden border border-line bg-ink md:h-[70vh]">
            <SceneCanvas camera={{ position: mobile ? [4.6, 3.6, 5.6] : [3.3, 2.5, 3.7], fov: 38 }}>
              <color attach="background" args={['#070708']} />
              <Studio intensity={1.1} red={0.5} />
              <directionalLight position={[3, 6, 4]} intensity={2.2} />
              <hemisphereLight args={['#bcc6d6', '#120404', 0.6]} />
              <Chassis3D store={store} active={part} onHover={setPart} />
              <OrbitControls enablePan={false} minDistance={3} maxDistance={11} enableDamping target={[0, 0.45, 0]} maxPolarAngle={Math.PI * 0.62} />
            </SceneCanvas>
            <div className="pointer-events-none absolute left-4 top-4 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
              Drag to rotate
            </div>
          </div>

          <aside className="flex flex-col gap-4">
            <div className="glass p-5">
              <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">Load simulation</div>
              <div className="grid grid-cols-3 gap-2">
                {MODES.map((m) => (
                  <button key={m.id} className="btn-ghost" data-active={mode === m.id} onClick={() => select(m.id)}>
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-mute">{MODES.find((m) => m.id === mode)!.desc}</p>
              {mode === 'bump' && (
                <button className="btn-srt mt-4 w-full justify-center" onClick={() => select('bump')}>
                  Again
                </button>
              )}
            </div>

            <div className="glass p-5">
              <div className="mb-4 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">Suspension travel</div>
              <div className="grid grid-cols-4 gap-3">
                {readout.map((v, i) => {
                  const pct = Math.max(-1, Math.min(1, v / 0.1))
                  return (
                    <div key={i} className="flex flex-col items-center gap-2">
                      <div className="relative h-24 w-2 bg-line">
                        <div className="absolute left-0 top-1/2 h-px w-full bg-white/40" />
                        <div
                          className="absolute left-0 w-full bg-srt transition-[height,top] duration-100"
                          style={pct >= 0 ? { top: `${50 - pct * 50}%`, height: `${pct * 50}%` } : { top: '50%', height: `${-pct * 50}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-mute">{labels[i]}</span>
                    </div>
                  )
                })}
              </div>
              <p className="mt-3 text-[11px] text-mute">Up is compression, down is rebound.</p>
            </div>

            <InfoCard title={info?.name} desc={info?.desc} hint="Hover a spring, arm or damper" />
          </aside>
        </div>
      </div>
    </section>
  )
}
