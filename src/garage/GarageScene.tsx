/**
 * 3D-сцена «Гаража»: каждая деталь challenger-parts.glb — отдельный интерактивный объект.
 *
 * Иерархия каждой детали:
 *   explode-группа (смещение при разборке)
 *     └ hinge-группа (в точке петли / оси колеса; вращается при открывании)
 *         └ offset-группа (возвращает геометрию в исходные координаты)
 *             ├ сама деталь (меши с собственными копиями материалов — для подсветки и «рентгена»)
 *             └ прикреплённые детали (зеркало → дверь, спойлер → крышка багажника …)
 */
import { MeshReflectorMaterial, OrbitControls, useGLTF } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { tuneMaterial } from '../three/hellcat/kit'
import { CarStudio } from '../three/Studio'
import { PART_BY_ID, type PartMeta } from './catalog'

export const PARTS_URL = `${import.meta.env.BASE_URL}models/challenger-parts.glb`
export const POWERTRAIN_URL = `${import.meta.env.BASE_URL}models/powertrain.glb`
useGLTF.preload(PARTS_URL)
useGLTF.preload(POWERTRAIN_URL)

export type PartStats = {
  id: string
  size: [number, number, number] // Д × В × Ш, м
  tris: number
  materials: string[]
}

export type GarageTargets = {
  explode: number
  doors: boolean
  hood: boolean
  trunk: boolean
  fuel: boolean
  spin: boolean
  detached: Set<string>
}

type Runtime = {
  id: string
  meta: PartMeta
  exp: THREE.Group
  hinge: THREE.Group
  offset: THREE.Group
  obj: THREE.Object3D
  mats: THREE.MeshStandardMaterial[]
  e: number
  det: number
  open: number
}

const HL = new THREE.Color('#ff2a1a')
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const damp = (cur: number, target: number, rate: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-rate * dt))
const HIDDEN_LAYER = 31

function useParts() {
  const [{ scene }, { scene: ptScene }] = useGLTF([PARTS_URL, POWERTRAIN_URL])
  return useMemo(() => {
    const car = scene.getObjectByName('hellcat') ?? scene
    // узел с деталями (у сцены своё имя, поэтому ищем по имени узла)
    const powertrain = ptScene.getObjectByName('powertrain-parts') ?? ptScene
    const wheels: { id: string; center: [number, number, number]; radius: number }[] = car.userData.wheels ?? []
    const wheelCenter = new Map(wheels.map((w) => [w.id, new THREE.Vector3(...w.center)]))
    const container = new THREE.Group()
    const rt = new Map<string, Runtime>()
    const stats = new Map<string, PartStats>()

    for (const child of [...car.children, ...powertrain.children]) {
      const id = child.name
      const meta = PART_BY_ID.get(id)
      if (!meta) {
        console.warn('[garage] part missing from the catalog:', id)
        continue
      }
      const obj = child.clone(true)
      obj.position.set(0, 0, 0)
      obj.rotation.set(0, 0, 0)
      obj.scale.set(1, 1, 1)
      const mats: THREE.MeshStandardMaterial[] = []
      const matNames = new Set<string>()
      const cloned = new Map<THREE.Material, THREE.MeshStandardMaterial>()
      let tris = 0
      obj.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        m.userData.partId = id
        m.castShadow = true
        m.receiveShadow = true
        const src = m.material as THREE.MeshStandardMaterial
        matNames.add(src.name)
        let c = cloned.get(src)
        if (!c) {
          c = src.clone()
          tuneMaterial(c)
          const lamp = id.startsWith('headlight') ? 'head' : id.startsWith('taillight') ? 'tail' : null
          if (lamp && c.map) {
            c.emissiveMap = c.map
            c.emissive = new THREE.Color(lamp === 'tail' ? '#ff1a0a' : '#ffffff')
            c.emissiveIntensity = lamp === 'tail' ? 2.2 : 1.2
          }
          c.userData.baseEmissive = c.emissive.clone()
          c.userData.baseEmissiveI = c.emissiveIntensity
          c.userData.baseOpacity = c.opacity
          c.userData.baseTransparent = c.transparent
          c.userData.baseDepthWrite = c.depthWrite
          cloned.set(src, c)
          mats.push(c)
        }
        m.material = c
        const g = m.geometry
        tris += (g.index ? g.index.count : g.attributes.position.count) / 3
      })
      const box = new THREE.Box3().setFromObject(obj)
      const size = box.getSize(new THREE.Vector3())
      stats.set(id, { id, size: [size.x, size.y, size.z], tris: Math.round(tris), materials: [...matNames] })

      // точка петли / оси
      const hingePos = new THREE.Vector3()
      const h = meta.hinge
      if (h?.kind === 'door') hingePos.set(box.max.x - 0.03, (box.min.y + box.max.y) / 2, h.side > 0 ? box.max.z - 0.03 : box.min.z + 0.03)
      if (h?.kind === 'hood') hingePos.set(box.min.x + 0.02, box.max.y - 0.02, 0)
      if (h?.kind === 'trunk') hingePos.set(box.max.x - 0.02, box.max.y - 0.02, 0)
      if (h?.kind === 'fuel') hingePos.set(box.max.x, (box.min.y + box.max.y) / 2, h.side > 0 ? box.max.z : box.min.z)
      if (h?.kind === 'wheel') hingePos.copy(wheelCenter.get(h.corner) ?? box.getCenter(new THREE.Vector3()))

      const exp = new THREE.Group()
      const hinge = new THREE.Group()
      const offset = new THREE.Group()
      exp.name = `exp:${id}`
      hinge.position.copy(hingePos)
      offset.position.copy(hingePos).multiplyScalar(-1)
      exp.add(hinge)
      hinge.add(offset)
      offset.add(obj)
      rt.set(id, { id, meta, exp, hinge, offset, obj, mats, e: 0, det: 0, open: 0 })
    }
    // прикрепления
    for (const r of rt.values()) {
      const parent = r.meta.attach ? rt.get(r.meta.attach) : undefined
      ;(parent ? parent.offset : container).add(r.exp)
    }
    return { container, rt, stats }
  }, [scene, ptScene])
}

export function GarageScene({
  targets,
  selected,
  hovered,
  hidden,
  isolate,
  xray,
  autoRotate,
  focusTick,
  onHover,
  onSelect,
  onStats,
  mobile,
}: {
  targets: MutableRefObject<GarageTargets>
  selected: string | null
  hovered: string | null
  hidden: Set<string>
  isolate: boolean
  xray: boolean
  autoRotate: boolean
  focusTick: number
  onHover: (id: string | null) => void
  onSelect: (id: string | null) => void
  onStats: (s: Map<string, PartStats>) => void
  mobile: boolean
}) {
  const { container, rt, stats } = useParts()
  const controls = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()
  const g = useRef(0)
  const spinAngle = useRef(0)
  const focus = useRef<{ t: number; fromT: THREE.Vector3; toT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3 } | null>(null)

  useEffect(() => onStats(stats), [stats, onStats])

  // видимость: скрытые детали и режим изоляции (слой 31 не рендерится и не участвует в raycast)
  useEffect(() => {
    for (const r of rt.values()) {
      const off = hidden.has(r.id) || (isolate && selected !== null && r.id !== selected)
      r.obj.traverse((o) => o.layers.set(off ? HIDDEN_LAYER : 0))
    }
  }, [rt, hidden, isolate, selected])

  // подсветка наведения/выбора и «рентген» кузова
  useEffect(() => {
    for (const r of rt.values()) {
      const sel = r.id === selected
      const hov = r.id === hovered
      const ghost = xray && (r.meta.cat === 'body' || r.meta.cat === 'glass' || r.meta.cat === 'aero') && !sel
      for (const m of r.mats) {
        if (sel || hov) {
          m.emissive.copy(HL)
          m.emissiveIntensity = sel ? 0.55 : 0.28
        } else {
          m.emissive.copy(m.userData.baseEmissive)
          m.emissiveIntensity = m.userData.baseEmissiveI
        }
        const wasTransparent = m.transparent
        if (ghost) {
          m.transparent = true
          m.opacity = 0.1
          m.depthWrite = false
        } else {
          m.transparent = m.userData.baseTransparent
          m.opacity = m.userData.baseOpacity
          m.depthWrite = m.userData.baseDepthWrite
        }
        if (wasTransparent !== m.transparent) m.needsUpdate = true
      }
    }
  }, [rt, selected, hovered, xray])

  // фокус камеры на выбранной детали
  useEffect(() => {
    const ctl = controls.current
    if (!ctl) return
    const ex = targets.current.explode
    const toT = new THREE.Vector3(0, 0.7 + ex * 0.6, 0)
    let dist = (mobile ? 11 : 8.6) + ex * (mobile ? 6 : 4.5)
    if (selected && rt.get(selected)) {
      const box = new THREE.Box3().setFromObject(rt.get(selected)!.obj)
      if (!box.isEmpty()) {
        box.getCenter(toT)
        const s = box.getSize(new THREE.Vector3()).length()
        dist = THREE.MathUtils.clamp(s * 2.1 + 1.5, 2.4, 12) * (mobile ? 1.4 : 1)
      }
    }
    // на телефоне карточка внизу — поднимаем деталь в верхнюю часть кадра
    if (mobile && selected) toT.y -= dist * 0.22
    const dir = camera.position.clone().sub(ctl.target).normalize()
    if (dir.y < 0.15) dir.y = 0.15
    dir.normalize()
    focus.current = {
      t: 0,
      fromT: ctl.target.clone(),
      toT,
      fromP: camera.position.clone(),
      toP: toT.clone().addScaledVector(dir, dist),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, focusTick])

  useFrame((s, dt) => {
    dt = Math.min(dt, 1 / 20)
    const T = targets.current
    g.current = damp(g.current, T.explode, 1.8, dt)
    container.position.y = g.current * 0.5
    if (T.spin) spinAngle.current += dt * 5
    const time = s.clock.elapsedTime

    for (const r of rt.values()) {
      const m = r.meta
      const staged = smooth(m.delay, m.delay + 0.5, g.current)
      r.det = damp(r.det, T.detached.has(r.id) ? 1 : 0, 3.2, dt)
      r.e = Math.max(staged, r.det)
      r.exp.position.set(m.explode[0] * r.e, m.explode[1] * r.e, m.explode[2] * r.e)
      const h = m.hinge
      if (!h) continue
      if (h.kind === 'wheel') {
        r.hinge.rotation.z = -spinAngle.current
        continue
      }
      const want =
        h.kind === 'door' ? (T.doors ? 1 : 0) : h.kind === 'hood' ? (T.hood ? 1 : 0) : h.kind === 'trunk' ? (T.trunk ? 1 : 0) : T.fuel ? 1 : 0
      r.open = damp(r.open, want, 3, dt)
      const k = r.open
      if (h.kind === 'door') r.hinge.rotation.y = h.side * k * THREE.MathUtils.degToRad(62)
      if (h.kind === 'hood') r.hinge.rotation.z = k * THREE.MathUtils.degToRad(52)
      if (h.kind === 'trunk') r.hinge.rotation.z = -k * THREE.MathUtils.degToRad(55)
      if (h.kind === 'fuel') r.hinge.rotation.y = h.side * k * THREE.MathUtils.degToRad(80)
    }

    // выбранная деталь «дышит» подсветкой
    if (selected) {
      const r = rt.get(selected)
      if (r) for (const m of r.mats) m.emissiveIntensity = 0.38 + Math.sin(time * 3.2) * 0.17
    }

    // композиция: на десктопе модель центрируется в свободной области между панелями
    const cam = camera as THREE.PerspectiveCamera
    const wantOffset = mobile ? 0 : selected ? 0 : -3.6
    if (Math.abs(cam.filmOffset - wantOffset) > 0.01) {
      cam.filmOffset = damp(cam.filmOffset, wantOffset, 4, dt)
      cam.updateProjectionMatrix()
    }

    const f = focus.current
    const ctl = controls.current
    if (f && ctl) {
      f.t = Math.min(1, f.t + dt / 1.1)
      const e = 1 - Math.pow(1 - f.t, 3)
      ctl.target.lerpVectors(f.fromT, f.toT, e)
      camera.position.lerpVectors(f.fromP, f.toP, e)
      if (f.t >= 1) focus.current = null
    }
    ctl?.update()
  })

  const handlers = {
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      const id = (e.object.userData.partId as string) ?? null
      if (id !== hovered) onHover(id)
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      onHover(null)
      document.body.style.cursor = ''
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      if (e.delta > 6) return // это было вращение камеры, а не клик
      onSelect((e.object.userData.partId as string) ?? null)
    },
  }

  return (
    <>
      <color attach="background" args={['#060606']} />
      <fog attach="fog" args={['#060606', 14, 30]} />
      <CarStudio intensity={1.05} />
      <primitive object={container} {...handlers} />
      {/* поворотный подиум */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.001} receiveShadow>
        <circleGeometry args={[4.2, 96]} />
        {mobile ? (
          <meshStandardMaterial color="#0b0b0c" roughness={0.7} metalness={0.3} />
        ) : (
          <MeshReflectorMaterial
            resolution={1024}
            mixBlur={1}
            mixStrength={14}
            blur={[400, 120]}
            roughness={0.75}
            depthScale={1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.2}
            color="#0a0a0b"
            metalness={0.6}
            mirror={0.45}
          />
        )}
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.003}>
        <ringGeometry args={[4.2, 4.24, 128]} />
        <meshBasicMaterial color="#e10600" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial color="#050505" roughness={1} />
      </mesh>
      <gridHelper args={[40, 80, '#1a0605', '#101012']} position-y={-0.001} />
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={1.2}
        maxDistance={18}
        maxPolarAngle={Math.PI * 0.495}
        autoRotate={autoRotate && !selected}
        autoRotateSpeed={0.6}
        target={[0, 0.7, 0]}
        onStart={() => (focus.current = null)}
      />
    </>
  )
}
