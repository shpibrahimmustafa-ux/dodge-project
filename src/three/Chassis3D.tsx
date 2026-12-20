/**
 * Шасси Challenger: спереди — двойные поперечные рычаги (SLA), сзади — многорычажная подвеска.
 * Каждое колесо — отдельная система «пружина + демпфер» (m·x'' = k·(target − x) − c·x'),
 * рычаги, тяги и стойки каждый кадр перестраиваются между шарнирами, поэтому геометрия
 * остаётся согласованной при любом ходе подвески.
 */
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Suspense, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { HellcatModel, ModelErrorBoundary } from './hellcat/HellcatModel'
import { HelixCurve, M, placeBetween } from './materials'

export type LoadMode = 'idle' | 'road' | 'brake' | 'accel' | 'corner' | 'bump'

export type ChassisStore = {
  mode: LoadMode
  travel: number[] // FL, FR, RL, RR — ход сжатия, м (в масштабе модели)
  vel: number[]
  bumpAt: number
  t: number
}

export type ChassisPart = 'spring' | 'damper' | 'lowerArm' | 'upperArm' | 'knuckle' | 'links' | 'wheel' | 'frame' | 'tieRod'
export const CHASSIS_PARTS: Record<ChassisPart, { name: string; desc: string }> = {
  spring: { name: 'Coil spring', desc: 'Carries the weight of the body. Under compression the coils close up; watch the pitch of the spiral.' },
  damper: { name: 'Damper', desc: 'Damps the spring’s oscillation. The Hellcat comes with adaptive Bilstein dampers.' },
  lowerArm: { name: 'Lower control arm', desc: 'A-shaped arm of the SLA front suspension; takes the main load and supports the strut.' },
  upperArm: { name: 'Upper control arm', desc: 'The short upper arm of the short/long-arm layout: the wheel gains negative camber in compression.' },
  knuckle: { name: 'Steering knuckle', desc: 'Carries the hub and brake and joins the arms and the tie rod.' },
  links: { name: 'Multi-link', desc: 'Five rear-suspension links independently set the wheel’s camber, toe and fore-aft position.' },
  wheel: { name: 'Wheel', desc: 'Unsprung mass: wheel, hub and brake. Moves together with the knuckle.' },
  frame: { name: 'Body & subframes', desc: 'Unibody with front and rear subframes that carry the suspension.' },
  tieRod: { name: 'Tie rod', desc: 'Links the steering rack to the knuckle; its length is chosen to minimise bump steer.' },
}

/* материалы сцены подвески — светлее и менее металлические, чтобы детали читались в тёмной студии */
const SM = {
  arm: new THREE.MeshStandardMaterial({ color: '#c3c7cf', metalness: 0.35, roughness: 0.35 }),
  rod: new THREE.MeshStandardMaterial({ color: '#e6e8ec', metalness: 0.5, roughness: 0.2 }),
  tire: new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.9, transparent: true, opacity: 0.35, depthWrite: false }),
  rim: new THREE.MeshStandardMaterial({ color: '#555a63', metalness: 0.6, roughness: 0.3, transparent: true, opacity: 0.45, depthWrite: false }),
  frame: new THREE.MeshStandardMaterial({ color: '#2a2c31', metalness: 0.3, roughness: 0.6 }),
  spring: new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#5a0000', metalness: 0.3, roughness: 0.35 }),
  damper: new THREE.MeshStandardMaterial({ color: '#f2c200', metalness: 0.3, roughness: 0.35 }),
}

const AF = 1.45
const AR = -1.5
const CORNERS = [
  { x: AF, s: 1, front: true },
  { x: AF, s: -1, front: true },
  { x: AR, s: 1, front: false },
  { x: AR, s: -1, front: false },
] as const

function hp(id: ChassisPart, onHover: (p: ChassisPart | null) => void) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      onHover(id)
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      onHover(null)
      document.body.style.cursor = ''
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      onHover(id)
    },
  }
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

type Link = { inner: THREE.Vector3; outer: THREE.Vector3; part: ChassisPart; r: number }

function Corner({
  idx,
  store,
  active,
  onHover,
}: {
  idx: number
  store: MutableRefObject<ChassisStore>
  active: ChassisPart | null
  onHover: (p: ChassisPart | null) => void
}) {
  const { x, s, front } = CORNERS[idx]
  const links: Link[] = useMemo(() => {
    if (front) {
      return [
        { inner: V(x + 0.2, 0.22, s * 0.36), outer: V(x, 0.2, s * 0.66), part: 'lowerArm', r: 0.022 },
        { inner: V(x - 0.2, 0.22, s * 0.36), outer: V(x, 0.2, s * 0.66), part: 'lowerArm', r: 0.022 },
        { inner: V(x + 0.14, 0.56, s * 0.44), outer: V(x, 0.53, s * 0.62), part: 'upperArm', r: 0.018 },
        { inner: V(x - 0.14, 0.56, s * 0.44), outer: V(x, 0.53, s * 0.62), part: 'upperArm', r: 0.018 },
        { inner: V(x - 0.2, 0.3, s * 0.38), outer: V(x - 0.13, 0.3, s * 0.65), part: 'tieRod', r: 0.012 },
      ]
    }
    return [
      { inner: V(x + 0.24, 0.55, s * 0.42), outer: V(x + 0.05, 0.53, s * 0.63), part: 'links', r: 0.015 },
      { inner: V(x - 0.24, 0.55, s * 0.42), outer: V(x - 0.05, 0.53, s * 0.63), part: 'links', r: 0.015 },
      { inner: V(x + 0.3, 0.22, s * 0.38), outer: V(x + 0.05, 0.21, s * 0.66), part: 'links', r: 0.016 },
      { inner: V(x - 0.08, 0.2, s * 0.34), outer: V(x - 0.02, 0.2, s * 0.66), part: 'lowerArm', r: 0.024 },
      { inner: V(x - 0.32, 0.3, s * 0.4), outer: V(x - 0.15, 0.3, s * 0.65), part: 'links', r: 0.012 },
    ]
  }, [x, s, front])

  const linkRefs = useRef<(THREE.Mesh | null)[]>([])
  const knuckle = useRef<THREE.Group>(null)
  const wheel = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const spring = useRef<THREE.Mesh>(null)
  const damperBody = useRef<THREE.Mesh>(null)
  const damperRod = useRef<THREE.Mesh>(null)

  const springGeom = useMemo(() => new THREE.TubeGeometry(new HelixCurve(0.06, 6.5, 1), 220, 0.009, 6, false), [])
  const top = useMemo(() => V(x, 0.8, s * 0.47), [x, s])
  const lowerIn = useMemo(() => V(x, 0.22, s * 0.36), [x, s])
  const tmpO = useMemo(() => new THREE.Vector3(), [])
  const tmpM = useMemo(() => new THREE.Vector3(), [])
  const tmpD = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dt) => {
    const h = store.current.travel[idx]
    // рычаги: внешний шарнир смещается на ход подвески
    links.forEach((l, i) => {
      const m = linkRefs.current[i]
      if (!m) return
      tmpO.copy(l.outer)
      tmpO.y += h
      // небольшой отрицательный развал при сжатии у верхних точек
      if (l.part === 'upperArm') tmpO.z -= s * h * 0.12
      placeBetween(m, l.inner, tmpO)
      m.scale.x = m.scale.z = 1
    })
    knuckle.current?.position.set(0, h, 0)
    wheel.current?.position.set(x, 0.36 + h, s * 0.8)
    if (wheel.current) wheel.current.rotation.x = s * h * 0.35
    if (spin.current && store.current.mode === 'road') spin.current.rotation.z -= dt * 8
    // стойка: нижняя опора на рычаге (60% длины)
    tmpM.lerpVectors(lowerIn, tmpO.set(x, 0.2 + h, s * 0.66), 0.6)
    tmpM.y += 0.02
    if (spring.current) {
      tmpD.lerpVectors(tmpM, top, 0.12)
      placeBetween(spring.current, tmpD, top)
      spring.current.scale.x = spring.current.scale.z = 1
    }
    if (damperBody.current) {
      tmpD.lerpVectors(tmpM, top, 0.55)
      placeBetween(damperBody.current, tmpM, tmpD)
      damperBody.current.scale.x = damperBody.current.scale.z = 1
    }
    if (damperRod.current) {
      tmpD.lerpVectors(tmpM, top, 0.5)
      placeBetween(damperRod.current, tmpD, top)
      damperRod.current.scale.x = damperRod.current.scale.z = 1
    }
  })

  const mat = (p: ChassisPart, base: THREE.Material) => (active === p ? M.highlight : base)
  return (
    <group>
      {links.map((l, i) => (
        <mesh
          key={i}
          ref={(m) => {
            linkRefs.current[i] = m
          }}
          material={mat(l.part, l.part === 'tieRod' ? SM.rod : SM.arm)}
          {...hp(l.part, onHover)}
        >
          <cylinderGeometry args={[l.r, l.r, 1, 10]} />
        </mesh>
      ))}
      {/* шарниры на раме */}
      {links.map((l, i) => (
        <mesh key={'b' + i} position={l.inner} material={M.black}>
          <sphereGeometry args={[l.r * 1.8, 10, 8]} />
        </mesh>
      ))}
      <group ref={knuckle} {...hp('knuckle', onHover)}>
        <mesh position={[x, 0.365, s * 0.645]} material={mat('knuckle', M.aluminium)}>
          <boxGeometry args={[0.08, 0.36, 0.05]} />
        </mesh>
        <mesh position={[x, 0.36, s * 0.7]} rotation-x={Math.PI / 2} material={M.satin}>
          <cylinderGeometry args={[0.07, 0.07, 0.08, 20]} />
        </mesh>
      </group>
      <mesh ref={spring} geometry={springGeom} material={mat('spring', SM.spring)} {...hp('spring', onHover)} />
      <mesh ref={damperBody} material={mat('damper', SM.damper)} {...hp('damper', onHover)}>
        <cylinderGeometry args={[0.032, 0.032, 1, 16]} />
      </mesh>
      <mesh ref={damperRod} material={mat('damper', M.chrome)} {...hp('damper', onHover)}>
        <cylinderGeometry args={[0.011, 0.011, 1, 8]} />
      </mesh>
      <mesh position={top} material={M.black}>
        <cylinderGeometry args={[0.08, 0.08, 0.03, 20]} />
      </mesh>
      <group ref={wheel} {...hp('wheel', onHover)}>
        <group ref={spin}>
          <mesh rotation-x={Math.PI / 2} material={mat('wheel', SM.tire)}>
            <cylinderGeometry args={[0.364, 0.364, 0.27, 40]} />
          </mesh>
          <mesh rotation-x={Math.PI / 2} position-z={s * 0.01} material={SM.rim}>
            <cylinderGeometry args={[0.255, 0.255, 0.275, 40]} />
          </mesh>
          {Array.from({ length: 5 }, (_, i) => (
            <mesh key={i} rotation-z={(i / 5) * Math.PI * 2} position-z={s * 0.14} material={M.steel}>
              <boxGeometry args={[0.46, 0.035, 0.02]} />
            </mesh>
          ))}
        </group>
        <mesh rotation-x={Math.PI / 2} position-z={-s * 0.06} material={M.disc}>
          <cylinderGeometry args={[0.2, 0.2, 0.03, 32]} />
        </mesh>
        <mesh position={[front ? -0.12 : 0.12, 0.12, -s * 0.06]} material={M.red}>
          <boxGeometry args={[0.12, 0.12, 0.08]} />
        </mesh>
      </group>
    </group>
  )
}

export function Chassis3D({
  store,
  active,
  onHover,
}: {
  store: MutableRefObject<ChassisStore>
  active: ChassisPart | null
  onHover: (p: ChassisPart | null) => void
}) {
  const body = useRef<THREE.Group>(null)

  useFrame((_, dt) => {
    const st = store.current
    st.t += dt
    const step = Math.min(dt, 1 / 30)
    const targets = [0, 0, 0, 0]
    switch (st.mode) {
      case 'brake':
        targets.splice(0, 4, 0.075, 0.075, -0.045, -0.045)
        break
      case 'accel':
        targets.splice(0, 4, -0.04, -0.04, 0.07, 0.07)
        break
      case 'corner':
        targets.splice(0, 4, -0.05, 0.08, -0.04, 0.07)
        break
      case 'road': {
        CORNERS.forEach((c, i) => {
          const ph = st.t * 3.2 - c.x * 1.4 + (c.s > 0 ? 0 : 0.9)
          targets[i] = 0.035 * Math.sin(ph) + 0.02 * Math.sin(ph * 2.3 + 1.1)
        })
        break
      }
      case 'bump': {
        const dtB = st.t - st.bumpAt
        const pulse = (d: number) => (d > 0 && d < 0.14 ? Math.sin((d / 0.14) * Math.PI) * 0.11 : 0)
        targets[0] = targets[1] = pulse(dtB)
        targets[2] = targets[3] = pulse(dtB - 0.32)
        break
      }
    }
    // пружина + демпфер на каждом углу
    const K = 190
    const C = 15
    for (let i = 0; i < 4; i++) {
      const a = K * (targets[i] - st.travel[i]) - C * st.vel[i]
      st.vel[i] += a * step
      st.travel[i] += st.vel[i] * step
    }
    // кузов: тангаж и крен
    if (body.current) {
      const [fl, fr, rl, rr] = st.travel
      const pitch = ((fl + fr) / 2 - (rl + rr) / 2) * 0.55
      const roll = ((fl + rl) / 2 - (fr + rr) / 2) * 0.9
      body.current.rotation.z = -pitch
      body.current.rotation.x = roll
      body.current.position.y = -((fl + fr + rl + rr) / 4) * 0.5
    }
  })

  return (
    <group>
      {/* кузов для контекста */}
      <group ref={body}>
        {/* настоящий кузов из GLB в виде полупрозрачного «призрака» */}
        <ModelErrorBoundary>
          <Suspense fallback={null}>
            <HellcatModel ghost hideWheels />
          </Suspense>
        </ModelErrorBoundary>
      </group>
      {/* лонжероны и подрамники */}
      <group {...hp('frame', onHover)}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0.3, s * 0.42]} material={active === 'frame' ? M.highlight : SM.frame}>
            <boxGeometry args={[4.2, 0.1, 0.08]} />
          </mesh>
        ))}
        {[AF, AR].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.22, 0]} material={active === 'frame' ? M.highlight : SM.frame}>
              <boxGeometry args={[0.6, 0.06, 0.74]} />
            </mesh>
            <mesh position={[x, 0.56, 0]} material={active === 'frame' ? M.highlight : SM.frame}>
              <boxGeometry args={[0.5, 0.05, 0.86]} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[x, 0.55, s * 0.44]} material={M.satin}>
                <boxGeometry args={[0.1, 0.65, 0.06]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      {CORNERS.map((_, i) => (
        <Corner key={i} idx={i} store={store} active={active} onHover={onHover} />
      ))}
    </group>
  )
}

export function makeChassisStore(): ChassisStore {
  return { mode: 'road', travel: [0, 0, 0, 0], vel: [0, 0, 0, 0], bumpAt: -10, t: 0 }
}
