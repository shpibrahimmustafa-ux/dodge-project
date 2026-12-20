/**
 * Shared access to powertrain.glb: the downloaded HEMI V8, gearbox and coilover models,
 * already scaled and placed in car space by scripts/build-powertrain.mjs
 * (+X forward, +Y up, +Z left; front axle at x = 1.45).
 */
import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'

export const POWERTRAIN_URL = `${import.meta.env.BASE_URL}models/powertrain.glb`
useGLTF.preload(POWERTRAIN_URL)

export const ENGINE_IDS = [
  'engine-block',
  'cyl-head-l',
  'cyl-head-r',
  'valve-cover-l',
  'valve-cover-r',
  'intake-manifold',
  'throttle-body',
  'headers-l',
  'headers-r',
  'oil-pan',
  'timing-cover',
  'water-pump',
] as const
export type EnginePartId = (typeof ENGINE_IDS)[number]

export const COILOVER_IDS = ['coilover-fl', 'coilover-fr', 'coilover-rl', 'coilover-rr'] as const

/** Loads powertrain.glb and returns fresh clones of the named parts, each with its own material copy. */
export function usePowertrainParts<T extends string>(ids: readonly T[]) {
  const { scene } = useGLTF(POWERTRAIN_URL)
  const key = ids.join('|')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ids.map((id) => {
    const src = scene.getObjectByName(id) as THREE.Mesh | undefined
    if (!src) throw new Error(`[powertrain] part "${id}" not found in ${POWERTRAIN_URL}`)
    const mesh = src.clone()
    const mat = (src.material as THREE.MeshStandardMaterial).clone()
    mat.envMapIntensity = 1.2
    mesh.material = mat
    mesh.castShadow = true
    mesh.receiveShadow = true
    return { id, mesh, mat }
  }), [scene, key])
}
