import { useFrame } from '@react-three/fiber'
import { motion } from 'framer-motion'
import { useRef } from 'react'
import * as THREE from 'three'
import { useInView, useIsMobile } from '../hooks/useInView'
import { HellcatModel, ModelErrorBoundary } from '../three/hellcat/HellcatModel'
import { CarStudio } from '../three/Studio'
import { SceneCanvas } from '../three/SceneCanvas'

function FinalScene({ visible, mobile }: { visible: boolean; mobile: boolean }) {
  const rim1 = useRef<THREE.PointLight>(null)
  const rim2 = useRef<THREE.SpotLight>(null)
  const car = useRef<THREE.Group>(null)
  const lights = useRef(0)
  const k = useRef(0)

  useFrame((s, dt) => {
    k.current += ((visible ? 1 : 0) - k.current) * Math.min(1, dt * 0.9)
    const v = k.current
    lights.current = Math.max(0, (v - 0.55) / 0.45)
    if (rim1.current) rim1.current.intensity = 60 * v
    if (rim2.current) rim2.current.intensity = 160 * v * (0.92 + Math.sin(s.clock.elapsedTime * 1.3) * 0.08)
    if (car.current) {
      car.current.position.z = (1 - v) * -2.5
      car.current.rotation.y = -Math.PI * 0.5 + 0.6 + Math.sin(s.clock.elapsedTime * 0.12) * 0.06
    }
  })

  return (
    <>
      <color attach="background" args={['#020202']} />
      <fog attach="fog" args={['#020202', 6, 15]} />
      <group position-y={-1.05}>
        <CarStudio intensity={0.35} red={2.2} shadows={false} />
      </group>
      <pointLight ref={rim1} position={[0, 1.5, -4]} color="#ff1a0a" intensity={0} distance={10} />
      <spotLight ref={rim2} position={[-5, 3, 1]} angle={0.4} penumbra={1} color="#ff2a1a" intensity={0} />
      <spotLight position={[4, 5, 3]} angle={0.3} penumbra={1} intensity={8} color="#ffffff" />
      <group ref={car} scale={mobile ? 0.5 : 0.72} position-y={-1.05}>
        <ModelErrorBoundary>
          <HellcatModel lights={lights} />
        </ModelErrorBoundary>
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={-1.05}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#030303" roughness={0.6} metalness={0.4} />
      </mesh>
    </>
  )
}

export function FinalSection({ onRestart }: { onRestart: () => void }) {
  const [ref, inView] = useInView<HTMLElement>('-20% 0px')
  const mobile = useIsMobile()

  return (
    <section id="final" ref={ref} className="grain relative h-[100svh] min-h-[640px] overflow-hidden bg-black">
      <SceneCanvas camera={{ position: [0, 1.2, 9], fov: 32 }} shadows={false}>
        <FinalScene visible={inView} mobile={mobile} />
      </SceneCanvas>

      {/* red light lines */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {[18, 34, 62, 78, 88].map((top, i) => (
          <span key={top} className="streak" style={{ top: `${top}%`, animationDelay: `${i * 0.7}s`, left: i % 2 ? '10%' : '30%' }} />
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,#000_85%)]" />

      <div className="relative z-10 flex h-full flex-col items-center justify-between px-5 pb-10 pt-24 text-center">
        <div>
          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} transition={{ duration: 1.5 }} className="eyebrow mb-6">
            08 · The end of the line
          </motion.div>
          <motion.h2
            className="font-display text-[15vw] font-bold uppercase leading-[0.85] md:text-[8vw]"
            initial="hidden"
            whileInView="show"
            viewport={{ once: false, amount: 0.5 }}
            variants={{ show: { transition: { staggerChildren: 0.15, delayChildren: 0.3 } } }}
          >
            {['Built to', 'dominate'].map((w, i) => (
              <span key={w} className={`block overflow-hidden ${i === 1 ? 'red-glow' : ''}`}>
                <motion.span
                  className={`block ${i === 1 ? 'text-srt' : ''}`}
                  variants={{ hidden: { y: '110%' }, show: { y: 0, transition: { duration: 1.2, ease: [0.16, 1, 0.3, 1] } } }}
                >
                  {w}
                </motion.span>
              </span>
            ))}
          </motion.h2>
        </div>
        <div className="flex flex-col items-center gap-6">
          <motion.button
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 1, duration: 0.8 }}
            className="btn-srt"
            onClick={onRestart}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            Restart experience
          </motion.button>
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-mute">717 HP · 656 LB-FT · 6.2L SUPERCHARGED HEMI®</div>
        </div>
      </div>
    </section>
  )
}
