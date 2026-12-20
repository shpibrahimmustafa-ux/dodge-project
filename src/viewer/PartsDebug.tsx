/** Отладка нарезки: /?viewer&parts&angle=... — каждая деталь своим цветом */
import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'

export function PartsDebug() {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/challenger-parts.glb`)
  const obj = useMemo(() => {
    const s = scene.clone(true)
    let i = 0
    s.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((i * 0.61803) % 1, 0.8, 0.5), side: THREE.DoubleSide, roughness: 0.5 })
      i++
    })
    return s
  }, [scene])
  return <primitive object={obj} />
}
