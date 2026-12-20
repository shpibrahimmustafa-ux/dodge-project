/**
 * Выпускная система: коллекторы → катализаторы → H-образная перемычка → резонаторы →
 * глушители с активными клапанами → патрубки.
 * Газ выпускается порциями: каждый цилиндр «выдыхает» в свой такт выпуска (порядок 1-8-4-3-6-5-7-2),
 * поэтому видны настоящие пульсации потока. Частицы остывают по мере движения.
 */
import { Edges } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { M } from './materials'

export type ExhaustStore = { rpm: number; target: number; valveOpen: boolean; crank: number; valve: number }
export type ExhaustPart = 'manifold' | 'cat' | 'hpipe' | 'resonator' | 'muffler' | 'valve' | 'tips' | 'engine'
export const EXHAUST_PARTS: Record<ExhaustPart, { name: string; desc: string }> = {
  engine: { name: 'Exhaust ports', desc: 'Each cylinder exhales on its own stroke, every 90° of crank rotation.' },
  manifold: { name: 'Exhaust manifolds', desc: 'Collect gas from the four cylinders of each bank. Under load they glow hot.' },
  cat: { name: 'Catalytic converters', desc: 'Neutralise CO, HC and NOx. They work at high gas temperatures.' },
  hpipe: { name: 'Crossover pipe', desc: 'Joins the two pipes and balances pressure between the cylinder banks.' },
  resonator: { name: 'Resonators', desc: 'Cancel droning frequencies at cruising revs.' },
  muffler: { name: 'Mufflers', desc: 'Chambers and perforated tubes cut the noise when the valves are closed.' },
  valve: { name: 'Active valves', desc: 'Electronically controlled flaps: open, the gas flows straight through and it gets louder; closed, it goes through the muffler chambers.' },
  tips: { name: 'Exhaust tips', desc: 'The end of the line. Flow speed and density rise with revs.' },
}

const DEG = Math.PI / 180
const FIRING = [1, 8, 4, 3, 6, 5, 7, 2]
const fireAngle = (n: number) => (45 + 90 * FIRING.indexOf(n)) * DEG
const mod = (a: number, m: number) => ((a % m) + m) % m

// порт цилиндра: нечётные — сторона +Z, чётные — −Z; спереди назад по X
const portOf = (n: number) => {
  const k = Math.floor((n - 1) / 2)
  const s = n % 2 ? 1 : -1
  return new THREE.Vector3(2.5 - k * 0.42 + (s > 0 ? 0.08 : -0.08), 0.62, s * 0.52)
}

function bankPath(s: number, open: boolean) {
  const pts = [
    [1.55, 0.2, s * 0.68],
    [1.0, 0.0, s * 0.5],
    [0.4, -0.05, s * 0.38], // катализатор
    [-0.1, -0.05, s * 0.34],
    [-0.5, -0.05, s * 0.34], // перемычка
    [-1.2, -0.05, s * 0.34], // резонатор
    [-1.9, -0.02, s * 0.46],
  ]
  if (open) pts.push([-2.4, 0, s * 0.5], [-2.95, 0.04, s * 0.54], [-3.6, 0.06, s * 0.58])
  else pts.push([-2.1, 0.03, s * 0.38], [-2.4, 0.0, s * 0.6], [-2.65, 0.03, s * 0.38], [-2.95, 0.04, s * 0.54], [-3.6, 0.06, s * 0.58])
  return pts.map((p) => new THREE.Vector3(...(p as [number, number, number])))
}

function tube(pts: THREE.Vector3[], r: number) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, r, 14, false)
}

function hp(id: ExhaustPart, onHover: (p: ExhaustPart | null) => void) {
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

const N = 1400

export function Exhaust3D({
  store,
  active,
  onHover,
}: {
  store: MutableRefObject<ExhaustStore>
  active: ExhaustPart | null
  onHover: (p: ExhaustPart | null) => void
}) {
  const manifoldMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#4a4b50', metalness: 0.8, roughness: 0.45, emissive: '#ff2200', emissiveIntensity: 0 }),
    [],
  )
  const valveRefs = useRef<(THREE.Mesh | null)[]>([])

  // пути частиц: от порта цилиндра через коллектор ряда в тракт
  const geo = useMemo(() => {
    const runners: Record<number, THREE.Vector3[]> = {}
    for (let n = 1; n <= 8; n++) {
      const p = portOf(n)
      const s = n % 2 ? 1 : -1
      runners[n] = [p, new THREE.Vector3(p.x, 0.45, s * 0.74), new THREE.Vector3((p.x + 1.55) / 2, 0.28, s * 0.74)]
    }
    const curves: Record<string, THREE.CatmullRomCurve3> = {}
    for (let n = 1; n <= 8; n++) {
      for (const open of [true, false]) {
        const s = n % 2 ? 1 : -1
        curves[`${n}-${open}`] = new THREE.CatmullRomCurve3([...runners[n], ...bankPath(s, open)])
      }
    }
    const pipeOpen = [1, -1].map((s) => tube(bankPath(s, true), 0.06))
    const runnerTubes = Array.from({ length: 8 }, (_, i) => {
      const n = i + 1
      const s = n % 2 ? 1 : -1
      return tube([...runners[n], new THREE.Vector3(1.55, 0.2, s * 0.68)], 0.045)
    })
    return { curves, pipeOpen, runnerTubes }
  }, [])

  const particles = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    return {
      g,
      u: new Float32Array(N).fill(2),
      cyl: new Uint8Array(N),
      open: new Uint8Array(N),
      jit: Float32Array.from({ length: N * 3 }, () => (Math.random() - 0.5) * 0.06),
      speed: new Float32Array(N),
      head: 0,
      lastCycle: new Float32Array(9),
    }
  }, [])

  const pts = useRef<THREE.Points>(null)
  const cHot = useMemo(() => new THREE.Color('#fff2b0'), [])
  const cMid = useMemo(() => new THREE.Color('#ff5a10'), [])
  const cCool = useMemo(() => new THREE.Color('#5a1410'), [])
  const tmpC = useMemo(() => new THREE.Color(), [])
  const tmpV = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dt) => {
    const st = store.current
    st.rpm += (st.target - st.rpm) * Math.min(1, dt * 2.5)
    st.valve += ((st.valveOpen ? 1 : 0) - st.valve) * Math.min(1, dt * 4)
    const load = (st.rpm - 800) / 5400
    st.crank += (st.rpm / 60) * Math.PI * 2 * dt * (1 / 24)
    manifoldMat.emissiveIntensity = Math.max(0, load) * 1.4
    valveRefs.current.forEach((v) => v && (v.rotation.x = Math.PI / 2 - st.valve * (Math.PI / 2 - 0.05)))

    // эмиссия: такт выпуска каждого цилиндра
    const perFrame = Math.ceil(2 + load * 10)
    for (let n = 1; n <= 8; n++) {
      const cycle = mod(st.crank - fireAngle(n), 4 * Math.PI) / DEG
      if (cycle > 180 && cycle < 330) {
        for (let k = 0; k < perFrame; k++) {
          const i = particles.head
          particles.head = (particles.head + 1) % N
          particles.u[i] = Math.random() * 0.01
          particles.cyl[i] = n
          particles.open[i] = st.valveOpen ? 1 : 0
          particles.speed[i] = (0.12 + load * 0.38) * (0.85 + Math.random() * 0.3) * (st.valveOpen ? 1 : 0.8)
        }
      }
    }

    const pos = particles.g.attributes.position as THREE.BufferAttribute
    const col = particles.g.attributes.color as THREE.BufferAttribute
    for (let i = 0; i < N; i++) {
      const u = particles.u[i]
      if (u > 1) {
        pos.setXYZ(i, 0, -100, 0)
        continue
      }
      particles.u[i] = u + particles.speed[i] * dt * (u < 0.15 ? 1.6 : 1)
      const c = geo.curves[`${particles.cyl[i]}-${particles.open[i] === 1}`]
      c.getPointAt(Math.min(1, u), tmpV)
      const spread = u > 0.9 ? (u - 0.9) * 10 : 0
      pos.setXYZ(
        i,
        tmpV.x - spread * 0.4,
        tmpV.y + particles.jit[i * 3 + 1] * (1 + spread * 6),
        tmpV.z + particles.jit[i * 3 + 2] * (1 + spread * 6),
      )
      // остывание: белый → оранжевый → тёмно-красный
      if (u < 0.3) tmpC.copy(cHot).lerp(cMid, u / 0.3)
      else tmpC.copy(cMid).lerp(cCool, Math.min(1, (u - 0.3) / 0.7))
      const fade = u > 0.9 ? 1 - (u - 0.9) * 10 : 1
      col.setXYZ(i, tmpC.r * fade, tmpC.g * fade, tmpC.b * fade)
    }
    pos.needsUpdate = true
    col.needsUpdate = true
  })

  const mat = (id: ExhaustPart, base: THREE.Material) => (active === id ? M.highlight : base)

  return (
    <group>
      {/* условный двигатель */}
      <group {...hp('engine', onHover)}>
        <mesh position={[1.88, 0.75, 0]}>
          <boxGeometry args={[1.8, 0.55, 0.9]} />
          <meshStandardMaterial color="#c2410c" transparent opacity={0.12} depthWrite={false} />
          <Edges color={active === 'engine' ? '#ff2a1a' : '#6b2a10'} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={portOf(i + 1)} material={M.darkSteel}>
            <sphereGeometry args={[0.055, 12, 10]} />
          </mesh>
        ))}
      </group>

      {/* коллекторы */}
      <group {...hp('manifold', onHover)}>
        {geo.runnerTubes.map((g, i) => (
          <mesh key={i} geometry={g} material={active === 'manifold' ? M.highlight : manifoldMat} />
        ))}
      </group>

      {/* основной тракт (полупрозрачный, чтобы видеть газ) */}
      {geo.pipeOpen.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshPhysicalMaterial color="#b8bcc4" metalness={0.6} roughness={0.25} transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[0.15, -0.05, s * 0.36]} rotation-z={Math.PI / 2} material={mat('cat', M.xray)} {...hp('cat', onHover)}>
            <capsuleGeometry args={[0.13, 0.35, 8, 20]} />
          </mesh>
          <mesh position={[-1.25, -0.05, s * 0.34]} rotation-z={Math.PI / 2} material={mat('resonator', M.xray)} {...hp('resonator', onHover)}>
            <capsuleGeometry args={[0.1, 0.45, 8, 20]} />
          </mesh>
          <mesh position={[-2.38, 0.01, s * 0.48]} material={mat('muffler', M.xray)} {...hp('muffler', onHover)}>
            <boxGeometry args={[0.85, 0.26, 0.48]} />
            <Edges color={active === 'muffler' ? '#ff2a1a' : '#4a4e57'} />
          </mesh>
          {/* активный клапан */}
          <group position={[-2.85, 0.04, s * 0.53]} {...hp('valve', onHover)}>
            <mesh rotation-z={Math.PI / 2} material={mat('valve', M.satin)}>
              <cylinderGeometry args={[0.075, 0.075, 0.08, 20, 1, true]} />
            </mesh>
            <mesh
              ref={(m) => {
                valveRefs.current[s > 0 ? 0 : 1] = m
              }}
              rotation-z={Math.PI / 2}
              material={M.red}
            >
              <cylinderGeometry args={[0.068, 0.068, 0.008, 20]} />
            </mesh>
          </group>
          {/* патрубки */}
          <mesh position={[-3.55, 0.06, s * 0.58]} rotation-z={Math.PI / 2} material={mat('tips', M.chrome)} {...hp('tips', onHover)}>
            <cylinderGeometry args={[0.1, 0.085, 0.22, 28, 1, true]} />
          </mesh>
        </group>
      ))}
      {/* перемычка */}
      <mesh position={[-0.5, -0.05, 0]} rotation-x={Math.PI / 2} material={mat('hpipe', M.steel)} {...hp('hpipe', onHover)}>
        <cylinderGeometry args={[0.045, 0.045, 0.68, 14]} />
      </mesh>

      <points ref={pts} geometry={particles.g} frustumCulled={false}>
        <pointsMaterial size={0.06} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  )
}

export function makeExhaustStore(): ExhaustStore {
  return { rpm: 1200, target: 1200, valveOpen: true, crank: 0, valve: 1 }
}
