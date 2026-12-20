import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { SectionHeader } from '../components/ui/Section'
import { useIsMobile } from '../hooks/useInView'
import { HellcatModel, ModelErrorBoundary } from '../three/hellcat/HellcatModel'
import { Mechanicals, PART_INFO, type PartId } from '../three/Mechanicals'
import { SceneCanvas } from '../three/SceneCanvas'
import { CarStudio } from '../three/Studio'

const LABELS: { id: PartId; pos: [number, number, number]; at: number }[] = [
  { id: 'body', pos: [1.6, 3.0, 1.0], at: 0.35 },
  { id: 'engine', pos: [2.8, 2.05, 0], at: 0.5 },
  { id: 'transmission', pos: [-0.2, 1.25, 0.2], at: 0.62 },
  { id: 'exhaust', pos: [-2.6, -0.1, 0.5], at: 0.68 },
  { id: 'suspension', pos: [0.4, 0.55, -0.6], at: 0.72 },
  { id: 'wheels', pos: [-1.5, 1.05, 2.2], at: 0.82 },
]

function ExplodedScene({
  target,
  hover,
  setHover,
  mobile,
}: {
  target: MutableRefObject<number>
  hover: PartId | null
  setHover: (p: PartId | null) => void
  mobile: boolean
}) {
  const explode = useRef(0)
  const root = useRef<THREE.Group>(null)
  const { camera } = useThree()
  const [shown, setShown] = useState(0)
  const look = useRef(new THREE.Vector3(0, 0.9, 0))

  useFrame((s, dt) => {
    // smoothing: parts follow the scroll with inertia
    explode.current += (target.current - explode.current) * Math.min(1, dt * 4)
    const p = explode.current
    if (root.current) {
      root.current.position.y = p * 0.75
      root.current.rotation.y = -0.6 + p * 0.9 + Math.sin(s.clock.elapsedTime * 0.2) * 0.03
    }
    const dist = (mobile ? 13 : 9.5) + p * (mobile ? 4 : 3)
    const ang = 0.75 - p * 0.25
    camera.position.set(Math.sin(ang) * dist, 2.4 + p * 2.4, Math.cos(ang) * dist)
    look.current.y = 0.8 + p * 0.9
    camera.lookAt(look.current)
    const q = Math.round(p * 20) / 20
    if (q !== shown) setShown(q)
  })

  return (
    <>
      <color attach="background" args={['#050505']} />
      <CarStudio intensity={0.95} />
      <directionalLight position={[4, 8, 6]} intensity={2.4} />
      <hemisphereLight args={['#c8d0e0', '#140505', 0.45]} />
      <group ref={root}>
        <ModelErrorBoundary>
          <HellcatModel explode={explode} onPartHover={setHover} />
        </ModelErrorBoundary>
        <Mechanicals explode={explode} onPartHover={setHover} />
        {!mobile &&
          LABELS.map((l) => (
            <Html key={l.id} position={l.pos} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
              <div
                className="whitespace-nowrap transition-all duration-500"
                style={{ opacity: shown >= l.at ? 1 : 0, transform: `translateY(${shown >= l.at ? 0 : 8}px)` }}
              >
                <div className={`flex items-center gap-2 border-l-2 px-3 py-1 ${hover === l.id ? 'border-white bg-srt' : 'border-srt bg-black/70'}`}>
                  <span className="font-display text-sm uppercase tracking-wider text-white">{PART_INFO[l.id].name}</span>
                </div>
              </div>
            </Html>
          ))}
      </group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[14, 64]} />
        <meshStandardMaterial color="#080808" roughness={0.95} />
      </mesh>
      <gridHelper args={[28, 56, '#2a0a08', '#141416']} position-y={0.001} />
    </>
  )
}

export function ExplodedSection() {
  const wrap = useRef<HTMLElement>(null)
  const target = useRef(0)
  const [progress, setProgress] = useState(0)
  const [hover, setHover] = useState<PartId | null>(null)
  const mobile = useIsMobile()

  useEffect(() => {
    const st = gsap.to(
      {},
      {
        scrollTrigger: {
          trigger: wrap.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onUpdate: (self) => {
            // 0–10% hold assembled, 10–85% explode, 85–100% hold
            const p = Math.min(1, Math.max(0, (self.progress - 0.08) / 0.74))
            target.current = p
            setProgress(p)
          },
        },
      },
    )
    return () => {
      st.scrollTrigger?.kill()
      st.kill()
    }
  }, [])

  const visible = LABELS.filter((l) => progress >= l.at)
  const current = hover ?? visible[visible.length - 1]?.id

  return (
    <section id="exploded" ref={wrap} className="relative h-[420vh] bg-ink">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <SceneCanvas camera={{ position: [7, 2.4, 6.5], fov: 34 }}>
          <ExplodedScene target={target} hover={hover} setHover={setHover} mobile={mobile} />
        </SceneCanvas>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/80 via-transparent to-ink/90" />

        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto max-w-[1500px] px-5 pt-24 md:px-10">
          <SectionHeader
            index="05"
            eyebrow="Exploded view"
            title={
              <>
                Anatomy of the <span className="text-srt">beast</span>
              </>
            }
            lead={
              mobile ? undefined : (
                <>
                  Scroll and the car comes apart into its main assemblies. Want every single part?{' '}
                  <a href="garage.html" className="pointer-events-auto text-srt underline-offset-4 hover:underline">
                    Open the Garage, 79 parts →
                  </a>
                </>
              )
            }
          />
        </div>

        <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-[1500px] flex-col gap-4 px-5 pb-8 md:flex-row md:items-end md:justify-between md:px-10 md:pb-12">
          <div className="glass pointer-events-auto max-w-md p-5">
            {current ? (
              <>
                <div className="eyebrow mb-2">{String(LABELS.findIndex((l) => l.id === current) + 1).padStart(2, '0')} / {String(LABELS.length).padStart(2, '0')}</div>
                <div className="font-display text-2xl uppercase">{PART_INFO[current].name}</div>
                <p className="mt-1 text-sm text-mute">{PART_INFO[current].desc}</p>
              </>
            ) : (
              <div className="text-sm text-mute">Start scrolling to take the car apart ↓</div>
            )}
          </div>

          <div className="flex items-end gap-6">
            <div className="hidden flex-col gap-1.5 md:flex">
              {LABELS.map((l) => (
                <div key={l.id} className="flex items-center gap-3">
                  <span className={`h-px transition-all duration-500 ${progress >= l.at ? 'w-6 bg-srt' : 'w-3 bg-white/20'}`} />
                  <span className={`font-mono text-[10px] uppercase tracking-[0.18em] transition-colors ${progress >= l.at ? 'text-white' : 'text-white/30'}`}>
                    {PART_INFO[l.id].name}
                  </span>
                </div>
              ))}
            </div>
            <div className="text-right">
              <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-mute">Teardown</div>
              <div className="font-display text-6xl font-semibold tabular-nums md:text-7xl">
                {Math.round(progress * 100)}
                <span className="text-2xl text-srt">%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
