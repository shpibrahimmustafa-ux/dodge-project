import { useGLTF } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Component, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react'
import * as THREE from 'three'
import { MODEL_URL, prepareHellcat, type HellcatKit } from './kit'

// useGLTF = GLTFLoader из three/examples + кэш и Suspense. Предзагрузка — сразу при старте.
useGLTF.preload(MODEL_URL)

export function useHellcatKit(): HellcatKit {
  const { scene } = useGLTF(MODEL_URL)
  return useMemo(() => prepareHellcat(scene), [scene])
}

const ghostMat = new THREE.MeshStandardMaterial({
  color: '#ff2a1a',
  transparent: true,
  opacity: 0.055,
  depthWrite: false,
  side: THREE.DoubleSide,
})

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export type HellcatProps = {
  /** 0..1 — разборка: кузов поднимается, колёса разъезжаются */
  explode?: MutableRefObject<number>
  /** полупрозрачный «призрак» (для сцены подвески) */
  ghost?: boolean
  /** без колёс (когда сцена рисует свои колёса) */
  hideWheels?: boolean
  onPartHover?: (id: 'body' | 'wheels' | null) => void
  /** угловая скорость вращения колёс, рад/с */
  wheelSpin?: MutableRefObject<number>
  /** 0..1 — яркость фар и задних фонарей */
  lights?: MutableRefObject<number>
}

/** Материалы оптики в этой модели: фары — текстура «material» / «Color_B02», фонари — «material_7». */
const HEAD_MATS = ['material', 'Color_B02']
const TAIL_MATS = ['material_7']

export function HellcatModel({ explode, ghost, hideWheels, onPartHover, wheelSpin, lights }: HellcatProps) {
  const kit = useHellcatKit()
  const inst = useMemo(() => {
    const body = kit.body.clone(true)
    const wheels = kit.wheels.map((w) => ({ ...w, group: w.group.clone(true) }))
    // свои копии материалов оптики, чтобы фары в разных сценах светились независимо
    const lamps: { mat: THREE.MeshStandardMaterial; tail: boolean }[] = []
    if (!ghost) {
      const cloned = new Map<THREE.Material, THREE.MeshStandardMaterial>()
      body.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh || Array.isArray(m.material)) return
        const src = m.material as THREE.MeshStandardMaterial
        const head = HEAD_MATS.includes(src.name)
        const tail = TAIL_MATS.includes(src.name)
        if (!head && !tail) return
        let c = cloned.get(src)
        if (!c) {
          c = src.clone()
          c.emissive = new THREE.Color(tail ? '#ff1a0a' : '#ffffff')
          c.emissiveMap = src.map
          c.emissiveIntensity = 0
          c.toneMapped = !tail
          cloned.set(src, c)
          lamps.push({ mat: c, tail })
        }
        m.material = c
      })
    }
    if (ghost) {
      body.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh) {
          m.material = ghostMat
          m.castShadow = false
        }
      })
    }
    return { body, wheels, lamps }
  }, [kit, ghost])

  const bodyRef = useRef<THREE.Group>(null)
  const wheelRefs = useRef<(THREE.Group | null)[]>([])

  useFrame((_, dt) => {
    const L = lights ? lights.current : 1
    inst.lamps.forEach(({ mat, tail }) => (mat.emissiveIntensity = (tail ? 2.6 : 1.4) * L))
    if (explode) {
      const p = explode.current
      const tb = smooth(0, 0.55, p)
      if (bodyRef.current) bodyRef.current.position.y = tb * 2.5
      const tw = smooth(0.36, 0.9, p)
      inst.wheels.forEach((w, i) => {
        const g = wheelRefs.current[i]
        if (g) g.position.set(w.center.x, w.center.y, w.center.z + w.side * 1.35 * tw)
      })
    }
    if (wheelSpin && wheelSpin.current) {
      inst.wheels.forEach((_, i) => {
        const g = wheelRefs.current[i]
        if (g) g.rotation.z -= wheelSpin.current * dt
      })
    }
  })

  const hover = (id: 'body' | 'wheels') =>
    onPartHover
      ? {
          onPointerOver: (e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation()
            onPartHover(id)
          },
          onPointerOut: () => onPartHover(null),
        }
      : {}

  return (
    <group>
      <group ref={bodyRef} {...hover('body')}>
        <primitive object={inst.body} />
      </group>
      {!hideWheels &&
        inst.wheels.map((w, i) => (
          <group
            key={i}
            ref={(g) => {
              wheelRefs.current[i] = g
            }}
            position={w.center}
            {...hover('wheels')}
          >
            <primitive object={w.group} position={[0, 0, 0]} />
          </group>
        ))}
    </group>
  )
}

/** Если GLB не загрузился (нет файла, неверный формат) — показываем понятное сообщение вместо пустой сцены. */
export class ModelErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    window.dispatchEvent(new CustomEvent('hellcat-model-error'))
    console.error(
      `[Hellcat] Failed to load ${MODEL_URL}. Check that public/models/challenger.glb exists, ` +
        'is a glTF 2.0 Binary (.glb) and that the server returns it instead of index.html.',
      error,
    )
  }
  render() {
    if (this.state.error) return this.props.fallback ?? null
    return this.props.children
  }
}
