/**
 * Схема трансмиссии: маховик → гидротрансформатор → планетарный ряд → выходной вал →
 * карданный вал → главная передача (2.62) → полуоси → колёса.
 *
 * Планетарный ряд упрощён до одного (в реальной 8HP90 их четыре и пять фрикционов A–E),
 * но его кинематика честная — уравнение Виллиса: ωs·S + ωr·R = ωc·(S + R).
 */
import { Edges, Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { gearShape, M, ringGearShape } from './materials'

export type DriveStore = {
  rpm: number
  target: number
  ratio: number // 0 = нейтраль
  gear: number
  slow: number
  // накопленные углы
  aEngine: number
  aTurbine: number
  aOut: number
  aRing: number
  aPlanet: number
  aWheel: number
}

export const FINAL_DRIVE = 2.62
export const SHIFT_ELEMENTS: Record<number, string[]> = {
  1: ['A', 'B', 'C'],
  2: ['A', 'B', 'E'],
  3: ['B', 'C', 'E'],
  4: ['B', 'D', 'E'],
  5: ['B', 'C', 'D'],
  6: ['C', 'D', 'E'],
  7: ['A', 'C', 'D'],
  8: ['A', 'D', 'E'],
}

export type DrivePart = 'flexplate' | 'converter' | 'planetary' | 'clutches' | 'case' | 'driveshaft' | 'diff' | 'axles'
export const DRIVE_PARTS: Record<DrivePart, { name: string; desc: string }> = {
  flexplate: { name: 'Flexplate', desc: 'Connects the engine crankshaft to the gearbox torque converter.' },
  converter: { name: 'Torque converter', desc: 'The impeller turns with the engine, the turbine with the gearbox shaft. It slips and multiplies torque on launch, then locks up.' },
  planetary: { name: 'Planetary gearset', desc: 'Sun gear (input), planets on the carrier (output) and ring gear. Ring speed comes from the Willis equation.' },
  clutches: { name: 'Shift elements A–E', desc: 'In the 8HP90, three of five elements are engaged in every gear. The ones engaged for the current gear are highlighted.' },
  case: { name: 'Transmission case', desc: 'TorqueFlite 8HP90: 4 planetary gearsets, 8 gears, 7.03 ratio spread (4.71 → 0.67).' },
  driveshaft: { name: 'Driveshaft', desc: 'Spins at gearbox output speed and carries torque to the rear.' },
  diff: { name: 'Final drive', desc: 'Limited-slip differential with a 2.62:1 ratio; turns the power flow through 90°.' },
  axles: { name: 'Half-shafts & wheels', desc: 'Wheel speed = output shaft ÷ 2.62, which gives the road speed.' },
}

const S = 30
const P = 18
const RG = 66
const MOD = 0.028

function hoverProps(id: DrivePart, onHover: (p: DrivePart | null) => void) {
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

function useGear(teeth: number, depth: number, hole = 0) {
  return useMemo(() => {
    const g = new THREE.ExtrudeGeometry(gearShape(teeth, (teeth * MOD) / 2, MOD * 2.1, hole), {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 1,
      curveSegments: 4,
    })
    g.translate(0, 0, -depth / 2)
    return g
  }, [teeth, depth, hole])
}

export function Drivetrain3D({
  store,
  active,
  onHover,
  labels,
  gear,
}: {
  store: MutableRefObject<DriveStore>
  active: DrivePart | null
  onHover: (p: DrivePart | null) => void
  labels: boolean
  gear: number
}) {
  const flex = useRef<THREE.Group>(null)
  const impeller = useRef<THREE.Group>(null)
  const turbine = useRef<THREE.Group>(null)
  const sun = useRef<THREE.Group>(null)
  const carrier = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const planets = useRef<(THREE.Mesh | null)[]>([])
  const outShaft = useRef<THREE.Group>(null)
  const pinion = useRef<THREE.Mesh>(null)
  const crown = useRef<THREE.Mesh>(null)
  const wheels = useRef<THREE.Group>(null)
  const pulses = useRef<THREE.InstancedMesh>(null)

  const sunG = useGear(S, 0.12, 0.05)
  const planetG = useGear(P, 0.1, 0.03)
  const flexG = useGear(96, 0.03, 0.1)
  const pinionG = useGear(11, 0.12)
  const crownG = useGear(29, 0.08, 0.12)
  const ringG = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(ringGearShape(RG, (RG * MOD) / 2, MOD * 2.1, (RG * MOD) / 2 + 0.1), {
      depth: 0.12,
      bevelEnabled: false,
      curveSegments: 4,
    })
    g.translate(0, 0, -0.06)
    return g
  }, [])

  const torusHalf = useMemo(() => new THREE.TorusGeometry(0.34, 0.14, 16, 48, Math.PI * 2), [])

  // путь импульсов крутящего момента
  const path = useMemo(
    () => [
      new THREE.Vector3(-3.3, 0, 0),
      new THREE.Vector3(-1.2, 0, 0),
      new THREE.Vector3(1.9, 0, 0),
      new THREE.Vector3(1.9, 0, 1.25),
    ],
    [],
  )
  const PULSES = 28
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const pulseMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ff3a1a', emissive: '#ff2200', emissiveIntensity: 4, toneMapped: false, transparent: true }),
    [],
  )

  useFrame((_, dt) => {
    const st = store.current
    st.rpm += (st.target - st.rpm) * Math.min(1, dt * 2.5)
    const k = st.slow * Math.PI * 2 * dt
    const wE = (st.rpm / 60) * k
    const inGear = st.ratio > 0
    // гидротрансформатор: проскальзывание на низких оборотах/1-й передаче, затем блокировка
    const slip = !inGear ? 1 : st.gear <= 1 && st.rpm < 3000 ? 0.82 : 1
    const wT = inGear ? wE * slip : wE * 0.98
    const wC = inGear ? wT / st.ratio : 0
    const wR = (wC * (S + RG) - wT * S) / RG
    const wPrel = (-(wT - wC) * S) / P
    st.aEngine += wE
    st.aTurbine += wT
    st.aOut += wC
    st.aRing += wR
    st.aPlanet += wPrel
    st.aWheel += wC / FINAL_DRIVE

    flex.current && (flex.current.rotation.x = st.aEngine)
    impeller.current && (impeller.current.rotation.x = st.aEngine)
    turbine.current && (turbine.current.rotation.x = st.aTurbine)
    sun.current && (sun.current.rotation.z = st.aTurbine)
    carrier.current && (carrier.current.rotation.z = st.aOut)
    ring.current && (ring.current.rotation.z = st.aRing)
    planets.current.forEach((p) => p && (p.rotation.z = st.aPlanet))
    outShaft.current && (outShaft.current.rotation.x = st.aOut)
    pinion.current && (pinion.current.rotation.z = st.aOut)
    crown.current && (crown.current.rotation.z = -st.aWheel)
    wheels.current && (wheels.current.rotation.z = -st.aWheel)

    // импульсы момента: плотность и яркость ~ крутящему моменту на выходе
    if (pulses.current) {
      const mult = inGear ? st.ratio : 0.15
      const speed = 0.15 + (st.rpm / 6200) * 0.6
      const t0 = performance.now() * 0.001 * speed
      for (let i = 0; i < PULSES; i++) {
        let u = (i / PULSES + t0) % 1
        const branch = i % 2 ? 1 : -1
        // интерполяция по ломаной
        const segs = [2.1, 3.1, 1.25]
        const total = segs.reduce((a, b) => a + b, 0)
        let d = u * total
        let s = 0
        while (s < segs.length - 1 && d > segs[s]) {
          d -= segs[s]
          s++
        }
        u = d / segs[s]
        const a = path[s]
        const b = path[s + 1]
        dummy.position.lerpVectors(a, b, u)
        if (s === 2) dummy.position.z *= branch
        const scl = 0.018 + Math.min(mult, 4.71) * 0.0065
        dummy.scale.setScalar(scl)
        dummy.updateMatrix()
        pulses.current.setMatrixAt(i, dummy.matrix)
      }
      pulses.current.instanceMatrix.needsUpdate = true
      pulseMat.emissiveIntensity = 1.5 + Math.min(mult, 4.71) * 1.2
      pulseMat.opacity = inGear ? 0.95 : 0.3
    }
  })

  const hl = (id: DrivePart, base: THREE.Material) => (active === id ? M.highlight : base)
  const engaged = SHIFT_ELEMENTS[gear] ?? []
  const orbit = ((S + P) * MOD) / 2

  return (
    <group>
      {/* маховик */}
      <group ref={flex} position={[-3.3, 0, 0]} {...hoverProps('flexplate', onHover)}>
        <mesh geometry={flexG} rotation-y={Math.PI / 2} material={hl('flexplate', M.darkSteel)} />
        <mesh rotation-z={Math.PI / 2} position-x={-0.25} material={M.steel}>
          <cylinderGeometry args={[0.07, 0.07, 0.5, 16]} />
        </mesh>
        {labels && <Label text="From engine" y={1.6} />}
      </group>

      {/* гидротрансформатор */}
      <group position={[-2.85, 0, 0]} {...hoverProps('converter', onHover)}>
        <group ref={impeller}>
          <mesh geometry={torusHalf} rotation-y={Math.PI / 2} scale={[1, 1, 0.55]} position-x={-0.08} material={hl('converter', M.aluminium)} />
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={i} position-x={-0.08} rotation-x={(i / 12) * Math.PI * 2}>
              <boxGeometry args={[0.02, 0.62, 0.01]} />
              <meshStandardMaterial color="#e10600" emissive="#600" />
            </mesh>
          ))}
        </group>
        <group ref={turbine}>
          <mesh geometry={torusHalf} rotation-y={Math.PI / 2} scale={[1, 1, 0.55]} position-x={0.12} material={hl('converter', M.steel)} />
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={i} position-x={0.12} rotation-x={(i / 12) * Math.PI * 2 + 0.2}>
              <boxGeometry args={[0.02, 0.62, 0.01]} />
              <meshStandardMaterial color="#9aa" />
            </mesh>
          ))}
        </group>
        {labels && <Label text="Torque converter" y={0.85} />}
      </group>

      {/* входной вал */}
      <mesh position={[-2.05, 0, 0]} rotation-z={Math.PI / 2} material={M.steel}>
        <cylinderGeometry args={[0.05, 0.05, 1.5, 14]} />
      </mesh>

      {/* планетарный ряд (ось вдоль X) */}
      <group position={[-1.2, 0, 0]} rotation-y={Math.PI / 2} {...hoverProps('planetary', onHover)}>
        <group ref={sun}>
          <mesh geometry={sunG} material={hl('planetary', M.chrome)} />
        </group>
        <mesh ref={ring} geometry={ringG} material={hl('planetary', M.darkSteel)} />
        <group ref={carrier}>
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2
            return (
              <mesh
                key={i}
                ref={(m) => {
                  planets.current[i] = m
                }}
                geometry={planetG}
                position={[Math.cos(a) * orbit, Math.sin(a) * orbit, 0]}
                material={hl('planetary', M.aluminium)}
              />
            )
          })}
          <mesh position-z={-0.11} material={M.satin}>
            <cylinderGeometry args={[orbit + 0.12, orbit + 0.12, 0.03, 40]} />
          </mesh>
          <mesh position-z={-0.11} rotation-x={Math.PI / 2} material={M.red}>
            <boxGeometry args={[orbit * 2 + 0.2, 0.04, 0.06]} />
          </mesh>
        </group>
        {labels && <Label text="Planetary gearset" y={1.25} />}
      </group>

      {/* фрикционы A–E */}
      <group position={[-0.55, 0, 0]} {...hoverProps('clutches', onHover)}>
        {['A', 'B', 'C', 'D', 'E'].map((c, i) => {
          const on = engaged.includes(c)
          return (
            <group key={c} position-x={i * 0.12 - 0.24}>
              <mesh rotation-z={Math.PI / 2}>
                <cylinderGeometry args={[0.55, 0.55, 0.06, 40]} />
                <meshStandardMaterial
                  color={on ? '#ff2a1a' : '#2a2b30'}
                  emissive={on ? '#ff1a00' : '#000'}
                  emissiveIntensity={on ? 1.2 : 0}
                  metalness={0.6}
                  roughness={0.4}
                />
              </mesh>
              {labels && (
                <Html position={[0, 0.72, 0]} center distanceFactor={8} style={{ pointerEvents: 'none' }}>
                  <span className={`font-mono text-[11px] font-semibold ${on ? 'text-srt' : 'text-mute'}`}>{c}</span>
                </Html>
              )}
            </group>
          )
        })}
      </group>

      {/* картер */}
      <mesh position={[-1.55, 0, 0]} rotation-z={Math.PI / 2} material={M.xray} {...hoverProps('case', onHover)}>
        <cylinderGeometry args={[0.72, 0.95, 2.4, 40, 1, true]} />
        <Edges color={active === 'case' ? '#ff2a1a' : '#33363d'} threshold={40} />
      </mesh>

      {/* выход + кардан */}
      <group ref={outShaft} {...hoverProps('driveshaft', onHover)}>
        <mesh position={[0.65, 0, 0]} rotation-z={Math.PI / 2} material={hl('driveshaft', M.steel)}>
          <cylinderGeometry args={[0.06, 0.06, 2.4, 16]} />
        </mesh>
        {[-0.5, 1.75].map((x) => (
          <mesh key={x} position-x={x} rotation-z={Math.PI / 2} material={M.darkSteel}>
            <cylinderGeometry args={[0.1, 0.1, 0.08, 6]} />
          </mesh>
        ))}
        <mesh position={[0.65, 0.06, 0]} material={M.red}>
          <boxGeometry args={[2.2, 0.012, 0.012]} />
        </mesh>
        {labels && <Label text="Driveshaft" x={0.65} y={0.45} />}
      </group>

      {/* главная передача */}
      <group position={[1.9, 0, 0]} {...hoverProps('diff', onHover)}>
        <mesh ref={pinion} geometry={pinionG} position-x={-0.32} rotation-y={Math.PI / 2} material={hl('diff', M.chrome)} />
        <mesh ref={crown} geometry={crownG} scale={1.5} position-z={-0.12} material={hl('diff', M.aluminium)} />
        <mesh material={M.xray}>
          <sphereGeometry args={[0.6, 28, 20]} />
        </mesh>
        {labels && <Label text="Final drive 2.62" y={0.9} />}
      </group>

      {/* полуоси + колёса */}
      <group position={[1.9, 0, 0]} {...hoverProps('axles', onHover)}>
        <group ref={wheels}>
          <mesh rotation-x={Math.PI / 2} material={hl('axles', M.steel)}>
            <cylinderGeometry args={[0.045, 0.045, 2.5, 12]} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s} position-z={s * 1.35}>
              <mesh rotation-x={Math.PI / 2} material={M.rubber}>
                <cylinderGeometry args={[0.72, 0.72, 0.4, 40]} />
              </mesh>
              <mesh rotation-x={Math.PI / 2} material={M.rim}>
                <cylinderGeometry args={[0.5, 0.5, 0.42, 40]} />
              </mesh>
              {Array.from({ length: 5 }, (_, i) => (
                <mesh key={i} rotation-z={(i / 5) * Math.PI * 2} position-z={s * 0.22} material={M.red}>
                  <boxGeometry args={[0.85, 0.06, 0.02]} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      </group>

      <instancedMesh ref={pulses} args={[undefined, undefined, PULSES]} material={pulseMat} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 10]} />
      </instancedMesh>
    </group>
  )
}

function Label({ text, x = 0, y }: { text: string; x?: number; y: number }) {
  return (
    <Html position={[x, y, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
      <div className="whitespace-nowrap border-l border-srt bg-black/60 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/90">
        {text}
      </div>
    </Html>
  )
}

export function makeDriveStore(): DriveStore {
  return { rpm: 1500, target: 1500, ratio: 4.71, gear: 1, slow: 1 / 25, aEngine: 0, aTurbine: 0, aOut: 0, aRing: 0, aPlanet: 0, aWheel: 0 }
}
