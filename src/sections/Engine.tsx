import { OrbitControls } from '@react-three/drei'
import gsap from 'gsap'
import { useCallback, useRef, useState } from 'react'
import { InfoCard, SectionHeader } from '../components/ui/Section'
import { Tachometer } from '../components/ui/Tachometer'
import { SPECS } from '../data/specs'
import { useIsMobile } from '../hooks/useInView'
import { ENGINE_IDS, type EnginePartId } from '../three/powertrain'
import { ENGINE_INFO, FLOOR, makeEngineStore, RealEngine } from '../three/RealEngine'
import { SceneCanvas } from '../three/SceneCanvas'
import { Studio } from '../three/Studio'

const IDLE = 800
const REDLINE = 6200

export function EngineSection() {
  const store = useRef(makeEngineStore())
  const [part, setPart] = useState<EnginePartId | null>(null)
  const [base, setBase] = useState(IDLE)
  const [exploded, setExploded] = useState(false)
  const [spin, setSpin] = useState(true)
  const mobile = useIsMobile()
  const getRpm = useCallback(() => store.current.rpm, [])

  const setTarget = (v: number) => {
    store.current.target = v
  }
  const onSlider = (v: number) => {
    setBase(v)
    setTarget(v)
  }
  const revDown = () => setTarget(REDLINE)
  const revUp = () => setTarget(base)

  const blip = () => {
    const tl = gsap.timeline()
    const st = store.current
    ;[4200, base, 5600, base, REDLINE, base].forEach((v, i) => {
      tl.call(() => (st.target = v), [], i * 0.45)
    })
  }

  const toggleExplode = () => {
    const next = !exploded
    setExploded(next)
    store.current.explode = next ? 1 : 0
  }

  const info = part ? ENGINE_INFO[part] : undefined
  const fill = ((base - IDLE) / (REDLINE - IDLE)) * 100

  return (
    <section id="engine" className="relative overflow-hidden bg-graphite py-24 md:py-32">
      <div className="pointer-events-none absolute -left-40 top-20 h-[500px] w-[500px] rounded-full bg-srt/10 blur-[140px]" />
      <div className="mx-auto max-w-[1500px] px-5 md:px-10">
        <SectionHeader
          index="02"
          eyebrow="Engine experience"
          title={
            <>
              Supercharged <span className="text-srt">HEMI®</span> V8
            </>
          }
          lead={`${SPECS.displacementL} L, 8 cylinders, ${SPECS.hp} hp at ${SPECS.hpRpm} rpm. This is a real 3D model of a Chrysler HEMI V8 built from 12 separate parts. Hover or tap a part to see what it does, hold REV to raise the revs, or explode the engine to look inside. The Hellcat’s supercharger is not part of the model: no free model of it exists, so a naturally aspirated intake sits in its place.`}
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="relative h-[58vh] min-h-[420px] overflow-hidden border border-line bg-ink md:h-[72vh]">
            <SceneCanvas camera={{ position: mobile ? [3.6, 2.2, 5.2] : [3.4, 1.8, 4.4], fov: 38 }}>
              <color attach="background" args={['#070708']} />
              <Studio intensity={0.85} red={0.7} shadowY={FLOOR} />
              <directionalLight position={[3, 5, 4]} intensity={1.6} />
              <hemisphereLight args={['#c8d0e0', '#140505', 0.35]} />
              <RealEngine store={store} active={part} onHover={setPart} />
              <OrbitControls enablePan={false} minDistance={2.6} maxDistance={9} enableDamping target={[0, 0, 0]} autoRotate={spin && !part} autoRotateSpeed={0.6} />
            </SceneCanvas>
            <div className="pointer-events-none absolute left-4 top-4 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
              Drag to rotate · wheel to zoom
            </div>
            <div className="pointer-events-none absolute bottom-4 left-4 font-mono text-[10px] uppercase tracking-[0.15em] text-white/40">
              Engine model: Lame3D models · Sketchfab · CC BY 4.0
            </div>
          </div>

          <aside className="flex flex-col gap-4">
            <div className="glass flex items-center justify-center p-4">
              <Tachometer getRpm={getRpm} redline={REDLINE} size={210} />
            </div>

            <div className="glass p-5">
              <div className="mb-3 flex justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
                <span>Base revs</span>
                <span className="text-white">{base} rpm</span>
              </div>
              <input
                type="range"
                className="srt-range"
                min={IDLE}
                max={REDLINE}
                step={100}
                value={base}
                style={{ ['--fill' as string]: `${fill}%` }}
                onChange={(e) => onSlider(Number(e.target.value))}
                aria-label="Engine speed"
              />
              <button
                className="btn-srt mt-5 w-full justify-center select-none"
                onPointerDown={revDown}
                onPointerUp={revUp}
                onPointerLeave={revUp}
                onKeyDown={(e) => e.key === ' ' && revDown()}
                onKeyUp={(e) => e.key === ' ' && revUp()}
                onContextMenu={(e) => e.preventDefault()}
              >
                Hold to rev
              </button>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button className="btn-ghost" onClick={blip}>Blip</button>
                <button className="btn-ghost" data-active={exploded} onClick={toggleExplode}>Explode</button>
                <button className="btn-ghost" data-active={spin} onClick={() => setSpin((v) => !v)}>360°</button>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-mute">
                Watch the engine rock on its mounts as the revs climb: that is the torque reaction against the crankshaft.
              </p>
            </div>

            <InfoCard title={info?.name} desc={info?.desc} hint="Hover or tap a part of the engine" />

            <div className="flex flex-wrap gap-1.5">
              {ENGINE_IDS.map((p) => (
                <button key={p} className="btn-ghost !px-2.5 !py-1.5 !text-[10px]" data-active={part === p} onClick={() => setPart(part === p ? null : p)}>
                  {ENGINE_INFO[p].name}
                </button>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
