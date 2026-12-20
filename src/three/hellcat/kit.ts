/**
 * Подготовка реальной модели Challenger SRT Hellcat (public/models/challenger.glb).
 *
 * Что делается (один раз, результат кэшируется):
 *  1. Все трансформации узлов «запекаются» в геометрию — получаем плоский набор мешей в метрах.
 *  2. Модель поворачивается так, чтобы перед смотрел в +X (как во всех сценах сайта),
 *     масштабируется РАВНОМЕРНО до реальной длины 5.03 м (пропорции не искажаются),
 *     ставится колёсами на пол, передняя ось — в x = 1.45.
 *  3. Колёса находятся по материалу шин; треугольники всех мешей внутри цилиндра каждого колеса
 *     выделяются в отдельные группы — это нужно для Exploded View.
 *  4. Материалы и текстуры остаются исходными; лишь донастраиваются отражения, лак и стекло.
 */
import * as THREE from 'three'

export const MODEL_URL = `${import.meta.env.BASE_URL}models/challenger.glb`
export const REAL_LENGTH = 5.03 // м, Dodge Challenger (3-е поколение)
export const FRONT_AXLE_X = 1.45

export type WheelPart = { group: THREE.Group; center: THREE.Vector3; radius: number; side: 1 | -1; front: boolean }
export type HellcatKit = {
  body: THREE.Group
  wheels: WheelPart[]
  /** габариты после нормализации, м */
  size: THREE.Vector3
  wheelbase: number
  paint: THREE.MeshPhysicalMaterial | null
}

export function tuneMaterial(m: THREE.Material) {
  const mat = m as THREE.MeshStandardMaterial & Partial<THREE.MeshPhysicalMaterial>
  if (!('envMapIntensity' in mat)) return
  mat.envMapIntensity = 1.35
  // sharper textures at grazing angles (badges, light lenses, tire sidewalls)
  for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap]) if (t) t.anisotropy = 8
  const name = (mat.name || '').toLowerCase()
  if (name.startsWith('window') || name === 'mirror') {
    mat.roughness = 0.02
    mat.metalness = name === 'mirror' ? 1 : 0.1
    mat.envMapIntensity = 2.2
  }
  if (name === 'tires') {
    mat.roughness = 0.88
    mat.envMapIntensity = 0.6
  }
  // кузовная краска — единственный материал с KHR_materials_clearcoat (→ MeshPhysicalMaterial)
  if ((mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial && (mat.clearcoat ?? 0) > 0) {
    const p = mat as THREE.MeshPhysicalMaterial
    p.clearcoat = 1
    p.clearcoatRoughness = 0.025
    p.roughness = Math.min(p.roughness, 0.32)
    p.envMapIntensity = 1.6
  }
  mat.needsUpdate = true
}

const cache = new WeakMap<THREE.Object3D, HellcatKit>()

export function prepareHellcat(gltfScene: THREE.Object3D): HellcatKit {
  const hit = cache.get(gltfScene)
  if (hit) return hit

  gltfScene.updateMatrixWorld(true)

  // 1. плоский список мешей с запечёнными матрицами
  const flat: { geom: THREE.BufferGeometry; mat: THREE.Material | THREE.Material[]; name: string }[] = []
  gltfScene.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const g = mesh.geometry.clone()
    g.applyMatrix4(mesh.matrixWorld)
    flat.push({ geom: g, mat: mesh.material, name: mesh.name })
  })

  // 2. ориентация: самая длинная горизонтальная ось = длина; перед определяем по выхлопным
  //    патрубкам (они у заднего бампера) — для этой модели длина лежит вдоль Z, перед в +Z.
  const box = new THREE.Box3()
  flat.forEach((f) => {
    f.geom.computeBoundingBox()
    box.union(f.geom.boundingBox!)
  })
  const size0 = box.getSize(new THREE.Vector3())
  const lengthAlongZ = size0.z >= size0.x
  const orient = new THREE.Matrix4()
  // +Z → +X  (поворот на +90° вокруг Y); если длина уже вдоль X — ничего не делаем
  if (lengthAlongZ) orient.makeRotationY(Math.PI / 2)
  const length = Math.max(size0.x, size0.z)
  const k = REAL_LENGTH / length
  const scale = new THREE.Matrix4().makeScale(k, k, k)
  const m = new THREE.Matrix4().multiplyMatrices(scale, orient)
  flat.forEach((f) => f.geom.applyMatrix4(m))

  // 3. колёса — по материалу «tires»
  const tireEntry = flat.find((f) => !Array.isArray(f.mat) && f.mat.name === 'tires')
  const bb = new THREE.Box3()
  flat.forEach((f) => {
    f.geom.computeBoundingBox()
    bb.union(f.geom.boundingBox!)
  })
  const mid = bb.getCenter(new THREE.Vector3())
  const wheelsRaw: { min: THREE.Vector3; max: THREE.Vector3 }[] = [0, 1, 2, 3].map(() => ({
    min: new THREE.Vector3(Infinity, Infinity, Infinity),
    max: new THREE.Vector3(-Infinity, -Infinity, -Infinity),
  }))
  const quad = (x: number, z: number) => (x > mid.x ? 0 : 2) + (z > mid.z ? 0 : 1)
  if (tireEntry) {
    const p = tireEntry.geom.attributes.position
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const q = wheelsRaw[quad(v.x, v.z)]
      q.min.min(v)
      q.max.max(v)
    }
  }
  const wheelInfo = wheelsRaw.map((w, i) => {
    const center = new THREE.Vector3().addVectors(w.min, w.max).multiplyScalar(0.5)
    const radius = (w.max.y - w.min.y) / 2
    const halfWidth = (w.max.z - w.min.z) / 2
    return { center, radius, halfWidth, front: i < 2, side: (i % 2 === 0 ? 1 : -1) as 1 | -1 }
  })

  // выравнивание: пол y=0, центр по ширине z=0, передняя ось x=FRONT_AXLE_X
  const frontX = (wheelInfo[0].center.x + wheelInfo[1].center.x) / 2
  const rearX = (wheelInfo[2].center.x + wheelInfo[3].center.x) / 2
  const shift = new THREE.Vector3(FRONT_AXLE_X - frontX, -bb.min.y, -mid.z)
  flat.forEach((f) => f.geom.translate(shift.x, shift.y, shift.z))
  wheelInfo.forEach((w) => w.center.add(shift))

  // 4. разделение треугольников: колесо k или кузов
  const bodyGroup = new THREE.Group()
  bodyGroup.name = 'hellcat-body'
  const wheelGroups = wheelInfo.map(() => new THREE.Group())
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const cen = new THREE.Vector3()

  const materialsSeen = new Set<THREE.Material>()
  let paint: THREE.MeshPhysicalMaterial | null = null

  flat.forEach((f) => {
    const mats = Array.isArray(f.mat) ? f.mat : [f.mat]
    mats.forEach((mm) => {
      if (!materialsSeen.has(mm)) {
        materialsSeen.add(mm)
        tuneMaterial(mm)
        const pm = mm as THREE.MeshPhysicalMaterial
        if (pm.isMeshPhysicalMaterial && pm.clearcoat > 0) paint = pm
      }
    })
    const g = f.geom.index ? f.geom.toNonIndexed() : f.geom
    const pos = g.attributes.position
    const triCount = pos.count / 3
    const owner = new Int8Array(triCount).fill(-1)
    for (let t = 0; t < triCount; t++) {
      a.fromBufferAttribute(pos, t * 3)
      b.fromBufferAttribute(pos, t * 3 + 1)
      c.fromBufferAttribute(pos, t * 3 + 2)
      cen.copy(a).add(b).add(c).divideScalar(3)
      for (let w = 0; w < wheelInfo.length; w++) {
        const wi = wheelInfo[w]
        if (
          Math.hypot(cen.x - wi.center.x, cen.y - wi.center.y) < wi.radius * 1.01 &&
          Math.abs(cen.z - wi.center.z) < wi.halfWidth * 1.25
        ) {
          owner[t] = w
          break
        }
      }
    }
    const build = (who: number) => {
      const idx: number[] = []
      for (let t = 0; t < triCount; t++) if (owner[t] === who) idx.push(t)
      if (!idx.length) return null
      const out = new THREE.BufferGeometry()
      for (const key of Object.keys(g.attributes)) {
        const src = g.attributes[key] as THREE.BufferAttribute
        const arr = new (src.array.constructor as Float32ArrayConstructor)(idx.length * 3 * src.itemSize)
        idx.forEach((t, n) => {
          for (let v = 0; v < 3; v++)
            for (let s = 0; s < src.itemSize; s++)
              arr[(n * 3 + v) * src.itemSize + s] = src.array[(t * 3 + v) * src.itemSize + s]
        })
        out.setAttribute(key, new THREE.BufferAttribute(arr, src.itemSize, src.normalized))
      }
      out.computeBoundingSphere()
      return out
    }
    const mk = (geom: THREE.BufferGeometry) => {
      const mesh = new THREE.Mesh(geom, f.mat)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.name = f.name
      return mesh
    }
    const bodyGeom = build(-1)
    if (bodyGeom) bodyGroup.add(mk(bodyGeom))
    wheelInfo.forEach((wi, w) => {
      const wg = build(w)
      if (!wg) return
      // локальные координаты колеса относительно его центра (удобно вращать/двигать)
      wg.translate(-wi.center.x, -wi.center.y, -wi.center.z)
      wheelGroups[w].add(mk(wg))
    })
  })

  const wheels: WheelPart[] = wheelInfo.map((wi, i) => {
    wheelGroups[i].position.copy(wi.center)
    return { group: wheelGroups[i], center: wi.center.clone(), radius: wi.radius, side: wi.side, front: wi.front }
  })

  const finalBox = new THREE.Box3().setFromObject(bodyGroup)
  wheels.forEach((w) => finalBox.expandByObject(w.group))
  const kit: HellcatKit = {
    body: bodyGroup,
    wheels,
    size: finalBox.getSize(new THREE.Vector3()),
    wheelbase: Math.abs(frontX - rearX) * 1,
    paint,
  }
  cache.set(gltfScene, kit)
  return kit
}
