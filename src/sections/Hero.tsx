/**
 * HERO — витрина реальной модели (public/models/challenger.glb).
 *
 *  • Интро: машина выезжает из темноты (колёса вращаются пропорционально скорости), мигают фары.
 *  • Скролл: секция «липкая» (280vh); прогресс скролла ведёт камеру по сплайновой траектории
 *    вокруг автомобиля — 3/4 спереди → профиль → корма → вид сверху.
 *  • 360°: машина медленно вращается на поворотном столе; кнопка ставит вращение на паузу.
 *  • Мышь / палец: перетаскивание поворачивает камеру (с инерцией), не мешая прокрутке страницы.
 */
import { MeshReflectorMaterial } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { AnimatePresence, motion } from 'framer-motion'
import gsap from 'gsap'
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { scrollToId } from '../components/ui/Nav'
import { useIsMobile } from '../hooks/useInView'
import { HellcatModel, ModelErrorBoundary } from '../three/hellcat/HellcatModel'
import { SceneCanvas } from '../three/SceneCanvas'
import { CarStudio } from '../three/Studio'

type HeroState = {
  reveal: number
  drive: number // 1 → машина за кадром, 0 → на месте
  lights: number
  scroll: number // целевой прогресс скролла 0..1
  scrollS: number // сглаженный
  spin: boolean
  turn: number // угол поворотного стола
  yaw: number // смещение камеры от мыши
  pitch: number
  vyaw: number
  vpitch: number
  dragging: boolean
  lastInteract: number
}

const DEG = Math.PI / 180
// ключевые кадры облёта: [прогресс, азимут°, возвышение°, дистанция, высота цели]
const KEYS: [number, number, number, number, number][] = [
  [0.0, 36, 7, 9.6, 0.6],
  [0.3, 90, 4, 8.6, 0.62],
  [0.6, 152, 10, 8.2, 0.6],
  [0.85, 214, 24, 7.6, 0.5],
  [1.0, 248, 15, 7.8, 0.55],
]

/** Catmull-Rom по ключам — непрерывная скорость камеры, без «рывков» на ключевых кадрах */
function rig(p: number, k: number) {
  const n = KEYS.length
  let i = 0
  while (i < n - 2 && p > KEYS[i + 1][0]) i++
  const t = Math.min(1, Math.max(0, (p - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0])))
  const v = (j: number) => KEYS[Math.min(n - 1, Math.max(0, j))][k]
  const p0 = v(i - 1)
  const p1 = v(i)
  const p2 = v(i + 1)
  const p3 = v(i + 2)
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
}

function HeroScene({ state, mobile }: { state: MutableRefObject<HeroState>; mobile: boolean }) {
  const car = useRef<THREE.Group>(null)
  const lights = useRef(0)
  const wheelSpin = useRef(0)
  const prevX = useRef(-10)
  const { camera, gl } = useThree()
  const look = useMemo3()

  useFrame((_, dt) => {
    const st = state.current
    dt = Math.min(dt, 1 / 20)
    st.scrollS += (st.scroll - st.scrollS) * Math.min(1, dt * 3.2)
    lights.current = st.lights
    gl.toneMappingExposure = 0.04 + st.reveal * 1.06

    // въезд: колёса крутятся строго по пройденному пути (ω = v / r)
    if (car.current) {
      const x = -st.drive * 10
      const vx = (x - prevX.current) / Math.max(dt, 1e-3)
      prevX.current = x
      wheelSpin.current = vx / 0.362
      car.current.position.x = x
      // поворотный стол 360°
      const idle = performance.now() / 1000 - st.lastInteract > 2.5
      if (st.spin && !st.dragging && idle && st.drive < 0.01) st.turn += dt * ((Math.PI * 2) / 38)
      car.current.rotation.y = st.turn
    }

    // инерция перетаскивания
    if (!st.dragging) {
      st.yaw += st.vyaw * dt
      st.pitch += st.vpitch * dt
      st.vyaw *= Math.pow(0.04, dt)
      st.vpitch *= Math.pow(0.04, dt)
    }
    st.pitch = Math.max(-4 * DEG, Math.min(38 * DEG, st.pitch))

    // камера: сплайновый облёт по скроллу + смещение мышью
    const p = st.scrollS
    const az = rig(p, 1) * DEG + st.yaw
    const el = Math.max(2 * DEG, rig(p, 2) * DEG + st.pitch)
    // на узком экране горизонтальный угол обзора мал — отодвигаем камеру по аспекту
    const aspect = (camera as THREE.PerspectiveCamera).aspect
    const dist = rig(p, 3) * (aspect < 1 ? Math.min(2.6, 1.05 / Math.max(aspect, 0.4)) : 1)
    // пока виден заголовок — машина смещена в кадре от текста (desktop: вправо, mobile: вверх)
    const titleK = 1 - Math.min(1, Math.max(0, (p - 0.06) / 0.14))
    const ty = rig(p, 4) - (mobile ? 0.95 * titleK : 0)
    const cam = camera as THREE.PerspectiveCamera
    const offset = mobile ? 0 : -5.5 * titleK
    if (Math.abs(cam.filmOffset - offset) > 1e-3) {
      cam.filmOffset = offset
      cam.updateProjectionMatrix()
    }
    camera.position.set(Math.cos(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, Math.sin(az) * Math.cos(el) * dist)
    look.set(0, ty, 0)
    camera.lookAt(look)
  })

  return (
    <>
      <color attach="background" args={['#050505']} />
      <fog attach="fog" args={['#050505', 12, 26]} />
      <CarStudio />
      <group ref={car} position-x={-10}>
        <ModelErrorBoundary>
          <HellcatModel lights={lights} wheelSpin={wheelSpin} />
        </ModelErrorBoundary>
      </group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[30, 64]} />
        {mobile ? (
          <meshStandardMaterial color="#070707" roughness={0.85} metalness={0.2} />
        ) : (
          <MeshReflectorMaterial
            resolution={1024}
            mixBlur={1}
            mixStrength={22}
            blur={[500, 140]}
            roughness={0.82}
            depthScale={1.1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.3}
            color="#080808"
            metalness={0.65}
            mirror={0.55}
          />
        )}
      </mesh>
    </>
  )
}

function useMemo3() {
  return useRef(new THREE.Vector3()).current
}

export function Hero({ ready, run }: { ready: boolean; run: number }) {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const mobile = useIsMobile()
  const [spin, setSpin] = useState(true)
  const [p, setP] = useState(0)
  const [modelError, setModelError] = useState(false)
  useEffect(() => {
    const on = () => setModelError(true)
    window.addEventListener('hellcat-model-error', on)
    return () => window.removeEventListener('hellcat-model-error', on)
  }, [])
  const state = useRef<HeroState>({
    reveal: 0,
    drive: 1,
    lights: 0,
    scroll: 0,
    scrollS: 0,
    spin: true,
    turn: 0,
    yaw: 0,
    pitch: 0,
    vyaw: 0,
    vpitch: 0,
    dragging: false,
    lastInteract: -10,
  })

  // интро: проявление из темноты → въезд → фары
  useEffect(() => {
    if (!ready) return
    const st = state.current
    Object.assign(st, { reveal: 0, drive: 1, lights: 0, turn: 0, yaw: 0, pitch: 0, vyaw: 0, vpitch: 0 })
    const tl = gsap.timeline()
    tl.to(st, { reveal: 1, duration: 2.2, ease: 'power2.out' }, 0)
      .to(st, { drive: 0, duration: 3.2, ease: 'expo.out' }, 0.15)
      .to(st, { lights: 1, duration: 0.12, ease: 'none' }, 1.5)
      .to(st, { lights: 0.2, duration: 0.08 }, 1.66)
      .to(st, { lights: 1, duration: 0.6, ease: 'power2.out' }, 1.8)
    return () => {
      tl.kill()
    }
  }, [ready, run])

  // скролл → траектория камеры
  useEffect(() => {
    const st = gsap.to(
      {},
      {
        scrollTrigger: {
          trigger: section.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onUpdate: (self) => {
            state.current.scroll = self.progress
            setP(self.progress)
          },
        },
      },
    )
    return () => {
      st.scrollTrigger?.kill()
      st.kill()
    }
  }, [])

  // управление камерой мышью / пальцем (горизонтальный жест не блокирует вертикальную прокрутку)
  useEffect(() => {
    const el = stage.current
    if (!el) return
    let lx = 0
    let ly = 0
    let lt = 0
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button')) return
      const st = state.current
      st.dragging = true
      st.vyaw = st.vpitch = 0
      lx = e.clientX
      ly = e.clientY
      lt = performance.now()
      el.style.cursor = 'grabbing'
    }
    const move = (e: PointerEvent) => {
      const st = state.current
      if (!st.dragging) return
      const now = performance.now()
      const dx = e.clientX - lx
      const dy = e.clientY - ly
      const k = 0.0055
      st.yaw += dx * k
      if (e.pointerType === 'mouse') st.pitch += dy * k * 0.6
      const dts = Math.max(1, now - lt) / 1000
      st.vyaw = (dx * k) / dts
      st.vpitch = e.pointerType === 'mouse' ? (dy * k * 0.6) / dts : 0
      lx = e.clientX
      ly = e.clientY
      lt = now
    }
    const up = () => {
      const st = state.current
      if (!st.dragging) return
      st.dragging = false
      st.lastInteract = performance.now() / 1000
      el.style.cursor = ''
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  const toggleSpin = () => {
    setSpin((v) => {
      state.current.spin = !v
      return !v
    })
  }
  const resetView = () => {
    const st = state.current
    gsap.to(st, { yaw: 0, pitch: 0, duration: 1.2, ease: 'power3.inOut' })
    st.vyaw = st.vpitch = 0
  }

  const words = ['DODGE', 'CHALLENGER', 'SRT HELLCAT']
  const titleOpacity = 1 - Math.min(1, Math.max(0, (p - 0.06) / 0.12))
  const captions = [
    { from: 0.2, to: 0.46, eyebrow: '01 · Silhouette', title: 'Long hood. Short deck.', text: '5.03 m long on a 2.95 m wheelbase: the classic proportions of American muscle.' },
    { from: 0.46, to: 0.72, eyebrow: '02 · Rear', title: 'Racetrack taillights', text: 'Signature full-width taillights and dual exhaust tips at the edges of the diffuser.' },
    { from: 0.72, to: 1.01, eyebrow: '03 · Grip', title: '20″ and Brembo', text: 'Low-profile tires and six-piston Brembo calipers up front.' },
  ]
  const active = captions.find((c) => p >= c.from && p < c.to)

  return (
    <section id="hero" ref={section} className="relative h-[280vh] bg-ink">
      <div ref={stage} className="grain sticky top-0 h-[100svh] min-h-[600px] cursor-grab overflow-hidden" style={{ touchAction: 'pan-y' }}>
        <SceneCanvas camera={{ position: [7.7, 1.8, 5.6], fov: 30 }}>
          <HeroScene state={state} mobile={mobile} />
        </SceneCanvas>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/50" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-srt to-transparent opacity-60" />

        {/* title */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto max-w-[1500px] px-5 pb-14 md:px-10 md:pb-20"
          style={{ opacity: titleOpacity, transform: `translateY(${(1 - titleOpacity) * -30}px)` }}
        >
          <motion.div
            key={run}
            initial="hidden"
            animate={ready ? 'show' : 'hidden'}
            variants={{ show: { transition: { staggerChildren: 0.12, delayChildren: 1.1 } } }}
          >
            <motion.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.8 } } }} className="eyebrow mb-4">
              6.2L Supercharged HEMI® V8 · 717 HP
            </motion.div>
            <h1 className="font-display text-[13vw] font-bold uppercase leading-[0.86] md:text-[7vw] xl:text-[104px]">
              {words.map((w, i) => (
                <span key={w} className={`block overflow-hidden ${i === 2 ? 'red-glow' : ''}`}>
                  <motion.span
                    className={`block ${i === 2 ? 'text-srt' : ''}`}
                    variants={{ hidden: { y: '110%' }, show: { y: 0, transition: { duration: 1.1, ease: [0.16, 1, 0.3, 1] } } }}
                  >
                    {w}
                  </motion.span>
                </span>
              ))}
            </h1>
            <motion.div
              variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.9 } } }}
              className="mt-6 flex flex-col gap-8 md:flex-row md:items-end md:justify-between"
            >
              <p className="font-display text-lg tracking-[0.35em] text-white/80 md:text-xl">THE BEAST OF AMERICAN MUSCLE</p>
              <div className="pointer-events-auto flex flex-wrap gap-3 self-start">
                <button className="btn-srt" onClick={() => scrollToId('engine')}>
                  Explore the machine
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 5v14M5 12l7 7 7-7" />
                  </svg>
                </button>
                <a href="garage.html" className="btn-ghost !px-5 !py-4 !text-[12px]">
                  Take it apart
                </a>
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* fly-around captions */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto max-w-[1500px] px-5 pb-14 md:px-10 md:pb-20">
          <AnimatePresence mode="wait">
            {active && (
              <motion.div
                key={active.eyebrow}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-md"
              >
                <div className="eyebrow mb-3">{active.eyebrow}</div>
                <div className="font-display text-3xl uppercase md:text-5xl">{active.title}</div>
                <p className="mt-3 text-sm leading-relaxed text-mute md:text-base">{active.text}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {modelError && (
          <div className="absolute inset-x-0 top-1/3 z-20 mx-auto max-w-lg border border-srt/50 bg-black/80 p-5 text-center text-sm text-mute">
            <div className="mb-2 font-display text-lg uppercase text-white">The 3D model failed to load</div>
            Check that <code className="text-white">public/models/challenger.glb</code> exists and is a glTF 2.0 Binary,
            and that the site runs through <code className="text-white">npm run dev</code> rather than being opened as a file.
          </div>
        )}

        {/* controls */}
        <div className="absolute right-5 top-20 z-20 flex flex-col items-end gap-2 md:right-10 md:top-24">
          <div className="flex gap-2">
            <button className="btn-ghost !px-3" data-active={spin} onClick={toggleSpin} aria-label="360° spin">
              {spin ? '❚❚' : '►'} <span className="ml-2">360°</span>
            </button>
            <button className="btn-ghost !px-3" onClick={resetView}>
              Reset view
            </button>
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
            {mobile ? 'Drag with a finger to rotate' : 'Drag to rotate · scroll to fly around'}
          </div>
        </div>

        {/* fly-around progress */}
        <div className="pointer-events-none absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 md:flex">
          <span className="font-mono text-[10px] tracking-[0.3em] text-mute">{p < 0.02 ? 'SCROLL' : `${Math.round(p * 360)}°`}</span>
          <span className="h-10 w-px overflow-hidden bg-white/10">
            <span className="block w-px bg-srt" style={{ height: `${Math.max(8, p * 100)}%` }} />
          </span>
        </div>
      </div>
    </section>
  )
}
