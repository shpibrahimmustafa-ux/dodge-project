import { OrbitControls } from '@react-three/drei'
import { useCallback, useRef, useState } from 'react'
import { InfoCard, SectionHeader } from '../components/ui/Section'
import { Tachometer } from '../components/ui/Tachometer'
import { useIsMobile } from '../hooks/useInView'
import { EXHAUST_PARTS, Exhaust3D, makeExhaustStore, type ExhaustPart } from '../three/Exhaust3D'
import { SceneCanvas } from '../three/SceneCanvas'
import { Studio } from '../three/Studio'

export function ExhaustSection() {
  const store = useRef(makeExhaustStore())
  const [throttle, setThrottle] = useState(8)
  const [valveOpen, setValveOpen] = useState(true)
  const [part, setPart] = useState<ExhaustPart | null>(null)
  const mobile = useIsMobile()
  const getRpm = useCallback(() => store.current.rpm, [])

  const rpmFor = (t: number) => 800 + (t / 100) * 5400
  const onThrottle = (t: number) => {
    setThrottle(t)
    store.current.target = rpmFor(t)
  }
  const toggleValve = () => {
    setValveOpen((v) => {
      store.current.valveOpen = !v
      return !v
    })
  }
  const info = part ? EXHAUST_PARTS[part] : undefined

  return (
    <section id="exhaust" className="relative overflow-hidden bg-ink py-24 md:py-32">
      <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[620px] rounded-full bg-[#ff5a10]/10 blur-[160px]" />
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <SectionHeader
          index="07"
          eyebrow="Exhaust system"
          title={
            <>
              The voice of the <span className="text-srt">V8</span>
            </>
          }
          lead="Exhaust leaves in pulses, one every 90° of crank rotation, in firing order. Add throttle: the flow speeds up and thickens, and the headers start to glow. Switch the active valves to send the gas through the muffler chambers."
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="relative h-[54vh] min-h-[400px] overflow-hidden border border-line bg-graphite md:h-[66vh]">
            <SceneCanvas camera={{ position: mobile ? [2, 6.5, 7.5] : [1.5, 4.2, 5.4], fov: 36 }}>
              <color attach="background" args={['#0a0a0b']} />
              <Studio intensity={0.6} red={0.5} shadowY={-0.4} shadowScale={14} />
              <group position={[0.4, 0, 0]}>
                <Exhaust3D store={store} active={part} onHover={setPart} />
              </group>
              <OrbitControls enablePan={false} minDistance={3} maxDistance={12} enableDamping target={[-0.2, 0.1, 0]} />
            </SceneCanvas>
            <div className="pointer-events-none absolute left-4 top-4 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
              Particle colour = gas temperature
            </div>
          </div>

          <aside className="flex flex-col gap-4">
            <div className="glass flex items-center justify-center p-4">
              <Tachometer getRpm={getRpm} size={190} />
            </div>
            <div className="glass p-5">
              <div className="mb-3 flex justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
                <span>Throttle</span>
                <span className="text-white">{throttle}%</span>
              </div>
              <input
                type="range"
                className="srt-range"
                min={0}
                max={100}
                value={throttle}
                style={{ ['--fill' as string]: `${throttle}%` }}
                onChange={(e) => onThrottle(Number(e.target.value))}
                aria-label="Throttle"
              />
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  className="btn-ghost"
                  onPointerDown={() => (store.current.target = 6200)}
                  onPointerUp={() => (store.current.target = rpmFor(throttle))}
                  onPointerLeave={() => (store.current.target = rpmFor(throttle))}
                >
                  Hold to rev
                </button>
                <button className="btn-ghost" data-active={valveOpen} onClick={toggleValve}>
                  Valves: {valveOpen ? 'open' : 'closed'}
                </button>
              </div>
            </div>
            <InfoCard title={info?.name} desc={info?.desc} hint="Hover a part of the exhaust system" />
          </aside>
        </div>
      </div>
    </section>
  )
}
