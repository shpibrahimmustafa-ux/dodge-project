/**
 * The Engine section's 3D scene: the downloaded HEMI V8 model (12 separate parts from powertrain.glb).
 *
 *  - Hovering a part highlights it and reports it to the UI.
 *  - The engine rocks on its mounts with the revs (torque reaction) and shakes at idle.
 *  - "Explode" pulls the parts apart along their mounting directions.
 */
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { PART_BY_ID } from '../garage/catalog'
import { ENGINE_IDS, usePowertrainParts, type EnginePartId } from './powertrain'

export type EngineStore = {
  rpm: number
  target: number
  explode: number // 0 = assembled, 1 = exploded (target)
  explodeS: number // smoothed
  phase: number
}

export function makeEngineStore(): EngineStore {
  return { rpm: 800, target: 800, explode: 0, explodeS: 0, phase: 0 }
}

export const ENGINE_INFO = Object.fromEntries(
  ENGINE_IDS.map((id) => {
    const m = PART_BY_ID.get(id)!
    return [id, { name: m.name, desc: m.desc }]
  }),
) as Record<EnginePartId, { name: string; desc: string }>

/** Explode directions in engine space, metres (+X front, +Y up, +Z left). */
const EXPLODE: Record<EnginePartId, [number, number, number]> = {
  'engine-block': [0, 0, 0],
  'cyl-head-l': [0, 0.22, 0.3],
  'cyl-head-r': [0, 0.22, -0.3],
  'valve-cover-l': [0, 0.42, 0.48],
  'valve-cover-r': [0, 0.42, -0.48],
  'intake-manifold': [0, 0.62, 0],
  'throttle-body': [0.32, 0.7, 0],
  'headers-l': [0, -0.04, 0.62],
  'headers-r': [0, -0.04, -0.62],
  'oil-pan': [0, -0.36, 0],
  'timing-cover': [0.38, 0, 0],
  'water-pump': [0.66, 0.08, 0],
}

const TARGET_SIZE = 2.2 // largest dimension of the assembled engine in scene units
const HIGHLIGHT = new THREE.Color('#ff2a1a')
const BLACK = new THREE.Color(0)
/** y of the floor (and contact shadow) the engine stands on */
export const FLOOR = -1.25

export function RealEngine({
  store,
  active,
  onHover,
}: {
  store: MutableRefObject<EngineStore>
  active: EnginePartId | null
  onHover: (p: EnginePartId | null) => void
}) {
  const parts = usePowertrainParts(ENGINE_IDS)
  const root = useRef<THREE.Group>(null)
  const groups = useRef<(THREE.Group | null)[]>([])

  const { center, scale, bottom } = useMemo(() => {
    const box = new THREE.Box3()
    parts.forEach((p) => box.expandByObject(p.mesh))
    const size = box.getSize(new THREE.Vector3())
    const s = TARGET_SIZE / Math.max(size.x, size.y, size.z)
    return { center: box.getCenter(new THREE.Vector3()), scale: s, bottom: (box.min.y - box.getCenter(new THREE.Vector3()).y) * s }
  }, [parts])

  useFrame((_, dt) => {
    const st = store.current
    // flywheel inertia: revs rise faster than they fall
    const k = st.target > st.rpm ? 3.2 : 1.6
    const prev = st.rpm
    st.rpm += (st.target - st.rpm) * Math.min(1, dt * k)
    st.phase += (st.rpm / 60) * Math.PI * 2 * dt * 0.5
    st.explodeS += (st.explode - st.explodeS) * Math.min(1, dt * 3.5)

    if (root.current) {
      // idle shake fades as revs climb; the block rolls against the crank torque while revving up
      const shake = st.rpm < 1100 ? 0.006 : 0.002
      const accel = (st.rpm - prev) / Math.max(dt, 1e-3) / 6000
      root.current.position.y = FLOOR - bottom + Math.sin(st.phase * 2) * shake * (1 - st.explodeS)
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x, THREE.MathUtils.clamp(accel * 0.05, -0.04, 0.04), Math.min(1, dt * 6))
    }
    const e = st.explodeS
    parts.forEach((p, i) => {
      const g = groups.current[i]
      if (!g) return
      const v = EXPLODE[p.id]
      const k = e * 0.6
      g.position.set(v[0] * k, v[1] * k, v[2] * k)
      const on = active === p.id
      p.mat.emissive.copy(on ? HIGHLIGHT : BLACK)
      p.mat.emissiveIntensity = on ? 0.45 : 0
      const fade = active && !on ? 0.28 : 1
      p.mat.transparent = fade < 1
      p.mat.opacity = THREE.MathUtils.lerp(p.mat.opacity, fade, Math.min(1, dt * 8))
      p.mat.depthWrite = fade === 1
    })
  })

  const hover = (id: EnginePartId) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      onHover(id)
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      document.body.style.cursor = ''
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      onHover(id)
    },
  })

  return (
    <group ref={root}>
      <group scale={scale}>
        <group position={[-center.x, -center.y, -center.z]}>
          {parts.map((p, i) => (
            <group key={p.id} ref={(g) => void (groups.current[i] = g)}>
              <primitive object={p.mesh} {...hover(p.id)} />
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}
