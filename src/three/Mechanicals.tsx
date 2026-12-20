/**
 * Mechanical assemblies for the Exploded view: engine, drivetrain, exhaust and suspension.
 * The body and wheels come from the real car GLB (HellcatModel). The engine, gearbox and
 * coilovers are the downloaded models from powertrain.glb; the exhaust, driveshaft, arms
 * and subframes are simplified schematics.
 */
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject, type ReactNode } from 'react'
import * as THREE from 'three'
import { M } from './materials'
import { COILOVER_IDS, ENGINE_IDS, usePowertrainParts } from './powertrain'

const AXLE_F = 1.45
const AXLE_R = -1.5
const WHEEL_Y = 0.36

export type PartId = 'body' | 'engine' | 'transmission' | 'exhaust' | 'suspension' | 'wheels'

export const PART_INFO: Record<PartId, { name: string; desc: string }> = {
  body: { name: 'Body', desc: 'Steel body with glass and interior; lifts off in one piece.' },
  engine: { name: 'Engine', desc: 'HEMI V8: block, heads, intake, headers, oil pan and front cover from a real 3D model. The Hellcat adds a 2.4 L supercharger: 717 hp, 656 lb-ft.' },
  transmission: { name: 'Transmission', desc: 'Gearbox model (illustrative cutaway), driveshaft and rear differential. The Hellcat uses an 8-speed TorqueFlite or a 6-speed Tremec.' },
  exhaust: { name: 'Exhaust', desc: 'Headers, catalytic converters, active valves and mufflers (schematic).' },
  suspension: { name: 'Chassis & suspension', desc: 'Coilover models at each corner; double wishbones (SLA) at the front, multi-link at the rear.' },
  wheels: { name: 'Wheels & brakes', desc: '20″ wheels, 275/40R20 tires and Brembo brakes; geometry from the car model.' },
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function tube(points: [number, number, number][], r: number, seg = 40) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return new THREE.TubeGeometry(curve, seg, r, 12, false)
}

function ExplodePart({
  explode,
  offset,
  delay = 0,
  children,
  id,
  onHover,
}: {
  explode?: MutableRefObject<number>
  offset: [number, number, number]
  delay?: number
  children: ReactNode
  id: PartId
  onHover?: (id: PartId | null) => void
}) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!ref.current || !explode) return
    const t = smooth(delay, delay + 0.55, explode.current)
    ref.current.position.set(offset[0] * t, offset[1] * t, offset[2] * t)
  })
  const handlers = onHover
    ? {
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          onHover(id)
        },
        onPointerOut: () => onHover(null),
      }
    : {}
  return (
    <group ref={ref} {...handlers}>
      {children}
    </group>
  )
}

function EngineReal() {
  const parts = usePowertrainParts(ENGINE_IDS)
  return (
    <group>
      {parts.map((p) => (
        <primitive key={p.id} object={p.mesh} />
      ))}
    </group>
  )
}

function TransmissionSimple() {
  const [gearbox] = usePowertrainParts(['gearbox'])
  const shaft = useMemo(() => tube([[0.62, 0.42, 0], [-0.4, 0.38, 0], [-0.9, 0.35, 0], [-1.38, 0.36, 0]], 0.035, 16), [])
  return (
    <group>
      <primitive object={gearbox.mesh} />
      <mesh geometry={shaft} material={M.steel} />
      {/* rear differential */}
      <mesh material={M.darkSteel} position={[AXLE_R, WHEEL_Y, 0]}>
        <sphereGeometry args={[0.15, 24, 16]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={M.steel} position={[AXLE_R, WHEEL_Y, s * 0.38]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.03, 0.03, 0.62, 12]} />
        </mesh>
      ))}
    </group>
  )
}

function ExhaustSimple() {
  const pipes = useMemo(
    () =>
      [-1, 1].map((s) =>
        tube(
          [
            [1.05, 0.38, s * 0.34],
            [0.75, 0.24, s * 0.3],
            [0.2, 0.2, s * 0.26],
            [-1.0, 0.2, s * 0.26],
            [-1.8, 0.22, s * 0.38],
            [-2.15, 0.24, s * 0.5],
          ],
          0.038,
        ),
      ),
    [],
  )
  return (
    <group>
      {pipes.map((g, i) => (
        <mesh key={i} geometry={g} material={M.steel} />
      ))}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh material={M.darkSteel} position={[0.0, 0.2, s * 0.26]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.07, 0.07, 0.3, 20]} />
          </mesh>
          <mesh material={M.darkSteel} position={[-2.2, 0.25, s * 0.5]} rotation-z={Math.PI / 2}>
            <capsuleGeometry args={[0.1, 0.28, 8, 20]} />
          </mesh>
          <mesh material={M.chrome} position={[-2.55, 0.25, s * 0.5]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.055, 0.05, 0.14, 24, 1, true]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Rod({ a, b, r = 0.02, mat = M.darkSteel }: { a: [number, number, number]; b: [number, number, number]; r?: number; mat?: THREE.Material }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a)
    const vb = new THREE.Vector3(...b)
    const d = vb.clone().sub(va)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
    return { pos: va.add(d.multiplyScalar(0.5)), quat: q, len: vb.distanceTo(new THREE.Vector3(...a)) }
  }, [a, b])
  return (
    <mesh position={pos} quaternion={quat} material={mat}>
      <cylinderGeometry args={[r, r, len, 10]} />
    </mesh>
  )
}

function SuspensionSimple() {
  const coilovers = usePowertrainParts(COILOVER_IDS)
  const corners = [
    { x: AXLE_F, s: 1 },
    { x: AXLE_F, s: -1 },
    { x: AXLE_R, s: 1 },
    { x: AXLE_R, s: -1 },
  ]
  return (
    <group>
      {/* frame rails */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={M.black} position={[0, 0.26, s * 0.5]} castShadow>
          <boxGeometry args={[4.4, 0.1, 0.09]} />
        </mesh>
      ))}
      {/* subframes */}
      {[AXLE_F, AXLE_R].map((x) => (
        <mesh key={x} material={M.black} position={[x, 0.24, 0]}>
          <boxGeometry args={[0.18, 0.08, 1.05]} />
        </mesh>
      ))}
      {corners.map(({ x, s }, i) => (
        <group key={i}>
          <Rod a={[x + 0.15, 0.24, s * 0.48]} b={[x, 0.24, s * 0.66]} />
          <Rod a={[x - 0.15, 0.24, s * 0.48]} b={[x, 0.24, s * 0.66]} />
          <Rod a={[x + 0.1, 0.5, s * 0.46]} b={[x, 0.5, s * 0.62]} />
          <Rod a={[x - 0.1, 0.5, s * 0.46]} b={[x, 0.5, s * 0.62]} />
          {/* steering knuckle */}
          <mesh material={M.aluminium} position={[x, 0.37, s * 0.64]}>
            <boxGeometry args={[0.07, 0.3, 0.05]} />
          </mesh>
        </group>
      ))}
      {coilovers.map((c) => (
        <primitive key={c.id} object={c.mesh} />
      ))}
    </group>
  )
}


export function Mechanicals({ explode, onPartHover }: { explode?: MutableRefObject<number>; onPartHover?: (id: PartId | null) => void }) {
  return (
    <group>
      <ExplodePart id="engine" explode={explode} offset={[1.7, 1.0, 0]} delay={0.18} onHover={onPartHover}>
        <EngineReal />
      </ExplodePart>
      <ExplodePart id="transmission" explode={explode} offset={[0, 0.55, 0]} delay={0.26} onHover={onPartHover}>
        <TransmissionSimple />
      </ExplodePart>
      <ExplodePart id="exhaust" explode={explode} offset={[-0.7, -0.5, 0]} delay={0.3} onHover={onPartHover}>
        <ExhaustSimple />
      </ExplodePart>
      <ExplodePart id="suspension" explode={explode} offset={[0, 0, 0]} onHover={onPartHover}>
        <SuspensionSimple />
      </ExplodePart>
    </group>
  )
}
