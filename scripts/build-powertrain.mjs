/**
 * Собирает двигатель HEMI V8 и агрегаты из скачанных моделей → public/models/powertrain.glb
 *
 *   node scripts/build-powertrain.mjs
 *
 * Исходники (Sketchfab, CC BY 4.0) лежат в models-src/ (в сайт не попадают):
 *   hc-hemi-*.glb   — «V8 Hemi …», Lame3D models
 *   hc-throttle-body.glb — «Throttle body», Lame3D models
 *   hc-coilover.glb — «[Free] Coilover Shock Absorber Damper», Robert Prispilović
 *   hc-gearbox.glb  — «Manual Transmission Gearbox With Differential», avredu
 *
 * У автора детали HEMI ориентированы одинаково (коленвал вдоль X, верх — Y) и стоят на своих
 * высотах, но разнесены вдоль оси коленвала. Скрипт сдвигает каждую деталь по X на место,
 * делит парные детали (головки, крышки, коллекторы) на левую/правую по знаку Z,
 * масштабирует мотор до реальных размеров и ставит его в моторный отсек модели Challenger.
 * Каждая деталь — отдельный узел (имя = id детали в каталоге «Гаража»).
 */
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, prune, simplifyPrimitive, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const RAW = path.join(ROOT, 'models-src')
const OUT = path.join(ROOT, 'public/models/powertrain.glb')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': (await import('meshoptimizer')).MeshoptDecoder })

/* ---------- чтение: все треугольники детали в координатах её сцены ---------- */
async function readSoup(file) {
  const doc = await io.read(path.join(RAW, file))
  const tris = [] // {p:[9], n:[9]}
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh()
    if (!mesh) continue
    const m = node.getWorldMatrix()
    for (const prim of mesh.listPrimitives()) {
      const P = prim.getAttribute('POSITION').getArray()
      const N = prim.getAttribute('NORMAL')?.getArray()
      const I = prim.getIndices()?.getArray()
      const cnt = I ? I.length : P.length / 3
      for (let t = 0; t < cnt; t += 3) {
        const p = []
        const n = []
        for (let k = 0; k < 3; k++) {
          const v = I ? I[t + k] : t + k
          const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]
          p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14])
          if (N) {
            const a = N[v * 3], b = N[v * 3 + 1], c = N[v * 3 + 2]
            let nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c
            const l = Math.hypot(nx, ny, nz) || 1
            n.push(nx / l, ny / l, nz / l)
          } else n.push(0, 1, 0)
        }
        tris.push({ p, n })
      }
    }
  }
  return tris
}
const bounds = (tris) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const t of tris) for (let i = 0; i < 9; i++) { const d = i % 3; min[d] = Math.min(min[d], t.p[i]); max[d] = Math.max(max[d], t.p[i]) }
  return { min, max, ctr: min.map((v, i) => (v + max[i]) / 2), size: min.map((v, i) => max[i] - v) }
}
const transform = (tris, fn) => tris.map((t) => {
  const p = [], n = []
  for (let k = 0; k < 3; k++) {
    const [x, y, z, nx, ny, nz] = fn(t.p[k * 3], t.p[k * 3 + 1], t.p[k * 3 + 2], t.n[k * 3], t.n[k * 3 + 1], t.n[k * 3 + 2])
    p.push(x, y, z); n.push(nx, ny, nz)
  }
  return { p, n }
})
const splitBySide = (tris, zMid) => {
  const l = [], r = []
  for (const t of tris) ((t.p[2] + t.p[5] + t.p[8]) / 3 >= zMid ? l : r).push(t)
  return [l, r]
}

/* ---------- 1. сборка HEMI в координатах автора ---------- */
const hemi = {}
for (const k of ['block', 'head', 'head-cover', 'headers', 'intake', 'oilpan', 'timing-cover', 'waterpump']) hemi[k] = await readSoup(`hc-hemi-${k}.glb`)
const B = bounds(hemi.block)
const shiftX = (tris, dx) => transform(tris, (x, y, z, a, b, c) => [x + dx, y, z, a, b, c])
// всё, что вдоль блока, — центрируем по X на блоке
for (const k of ['head', 'head-cover', 'headers', 'intake', 'oilpan']) {
  const b = bounds(hemi[k])
  hemi[k] = shiftX(hemi[k], B.ctr[0] - b.ctr[0])
}
// крышка ГРМ — к переднему торцу блока (+X), насос — на крышку ГРМ
{
  const b = bounds(hemi['timing-cover'])
  hemi['timing-cover'] = shiftX(hemi['timing-cover'], B.max[0] - b.min[0] - 0.02)
  const tc = bounds(hemi['timing-cover'])
  const w = bounds(hemi.waterpump)
  hemi.waterpump = shiftX(hemi.waterpump, tc.max[0] - w.min[0] - 0.12)
}
// поддон: глубокая часть у него на +X; выравниваем задний край поддона по заднему торцу блока
{
  const b = bounds(hemi.oilpan)
  hemi.oilpan = shiftX(hemi.oilpan, B.min[0] - b.min[0])
}

/* ---------- 2. масштаб и место в машине ---------- */
// реальная длина блока Gen III HEMI ≈ 0.56 м (4 цилиндра × 111.8 мм между осями + торцы)
const K = 0.56 / B.size[0]
const all = Object.values(hemi).flat()
const A = bounds(all)
// цель: передний торец (насос) чуть впереди оси передних колёс (x = 1.45), мотор уходит назад к щиту;
// ось симметрии z = 0, низ поддона на y ≈ 0.2
const ENGINE_FRONT_X = 1.78
const ENGINE_FLOOR_Y = 0.2
const toCar = (tris) =>
  transform(tris, (x, y, z, a, b, c) => [
    (x - A.max[0]) * K + ENGINE_FRONT_X,
    (y - A.min[1]) * K + ENGINE_FLOOR_Y,
    (z - B.ctr[2]) * K,
    a, b, c,
  ])

const parts = {} // id → { tris, mat }
const [headL, headR] = splitBySide(hemi.head, B.ctr[2])
const [covL, covR] = splitBySide(hemi['head-cover'], B.ctr[2])
const [hdrL, hdrR] = splitBySide(hemi.headers, B.ctr[2])
Object.assign(parts, {
  'engine-block': { tris: toCar(hemi.block), mat: 'blockOrange' },
  'cyl-head-l': { tris: toCar(headL), mat: 'aluminium' },
  'cyl-head-r': { tris: toCar(headR), mat: 'aluminium' },
  'valve-cover-l': { tris: toCar(covL), mat: 'satinBlack' },
  'valve-cover-r': { tris: toCar(covR), mat: 'satinBlack' },
  'headers-l': { tris: toCar(hdrL), mat: 'headerSteel' },
  'headers-r': { tris: toCar(hdrR), mat: 'headerSteel' },
  'intake-manifold': { tris: toCar(hemi.intake), mat: 'satinBlack' },
  'oil-pan': { tris: toCar(hemi.oilpan), mat: 'darkMetal' },
  'timing-cover': { tris: toCar(hemi['timing-cover']), mat: 'aluminium' },
  'water-pump': { tris: toCar(hemi.waterpump), mat: 'aluminium' },
})
const engine = bounds(Object.values(parts).flatMap((p) => p.tris))

/* ---------- 3. дроссель: на передний торец впуска ---------- */
{
  const raw = await readSoup('hc-throttle-body.glb')
  const b = bounds(raw)
  const intake = bounds(parts['intake-manifold'].tris)
  const s = 0.13 / Math.max(...b.size) // корпус ≈ 130 мм
  parts['throttle-body'] = {
    mat: 'aluminium',
    tris: transform(raw, (x, y, z, a, bb, c) => [
      (z - b.ctr[2]) * s + intake.max[0] + 0.04,
      (y - b.ctr[1]) * s + (intake.min[1] + intake.max[1]) / 2 + 0.02,
      -(x - b.ctr[0]) * s,
      c, bb, -a,
    ]),
  }
}

/* ---------- 4. амортизаторы: 4 шт. в колёсных узлах ---------- */
{
  const raw = await readSoup('hc-coilover.glb')
  const b = bounds(raw)
  const s = 0.45 / b.size[1] // длина стойки ≈ 450 мм
  const corners = [
    ['coilover-fl', 1.45, 1], ['coilover-fr', 1.45, -1],
    ['coilover-rl', -1.51, 1], ['coilover-rr', -1.51, -1],
  ]
  for (const [id, x, side] of corners) {
    const tilt = side * 0.18 // верх стойки наклонён внутрь
    const c = Math.cos(tilt), sn = Math.sin(tilt)
    parts[id] = {
      mat: 'coilover',
      keepMaterials: true,
      tris: transform(raw, (px, py, pz, a, bb, cc) => {
        const X = (px - b.ctr[0]) * s, Y = (py - b.min[1]) * s, Z = (pz - b.ctr[2]) * s
        // наклон вокруг оси X
        const y2 = Y * c - Z * sn, z2 = Y * sn + Z * c
        const ny2 = bb * c - cc * sn, nz2 = bb * sn + cc * c
        return [X + x - 0.12, y2 + 0.3, z2 + side * 0.6, a, ny2, nz2]
      }),
    }
  }
}

/* ---------- 5. коробка передач: за двигателем, вдоль оси машины ---------- */
{
  const raw = await readSoup('hc-gearbox.glb')
  const b = bounds(raw)
  // длинная сторона коробки → вдоль X машины, длина ≈ 0.62 м
  const longAxis = b.size[0] >= b.size[2] ? 0 : 2
  const s = 0.62 / b.size[longAxis]
  parts.gearbox = {
    mat: 'aluminium',
    keepMaterials: false,
    tris: transform(raw, (x, y, z, a, bb, c) => {
      const L = longAxis === 0 ? x - b.ctr[0] : z - b.ctr[2]
      const W = longAxis === 0 ? z - b.ctr[2] : -(x - b.ctr[0])
      const nL = longAxis === 0 ? a : c
      const nW = longAxis === 0 ? c : -a
      return [L * s + engine.min[0] - 0.62 / 2 + 0.02, (y - b.ctr[1]) * s + 0.42, W * s, nL, bb, nW]
    }),
  }
}

/* ---------- 6. запись GLB ---------- */
// исходники без текстур — задаём PBR-материалы в духе реальных деталей Hellcat
const doc = new Document()
const buffer = doc.createBuffer()
const MATS = {
  blockOrange: { c: [0.62, 0.16, 0.03, 1], m: 0.35, r: 0.5 }, // блок Hellcat окрашен в оранжевый
  aluminium: { c: [0.62, 0.63, 0.65, 1], m: 0.85, r: 0.35 },
  satinBlack: { c: [0.03, 0.03, 0.035, 1], m: 0.4, r: 0.45 },
  headerSteel: { c: [0.36, 0.34, 0.33, 1], m: 0.9, r: 0.38 },
  darkMetal: { c: [0.12, 0.12, 0.13, 1], m: 0.7, r: 0.45 },
  coilover: { c: [0.75, 0.05, 0.03, 1], m: 0.4, r: 0.35 },
}
const matObj = {}
for (const [k, v] of Object.entries(MATS)) {
  matObj[k] = doc.createMaterial(k).setBaseColorFactor(v.c).setMetallicFactor(v.m).setRoughnessFactor(v.r).setDoubleSided(true)
}
const scene = doc.createScene('powertrain')
const group = doc.createNode('powertrain-parts')
scene.addChild(group)
const report = []
for (const [id, part] of Object.entries(parts)) {
  const pos = new Float32Array(part.tris.length * 9)
  const nrm = new Float32Array(part.tris.length * 9)
  part.tris.forEach((t, i) => { pos.set(t.p, i * 9); nrm.set(t.n, i * 9) })
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(nrm).setBuffer(buffer))
    .setMaterial(matObj[part.mat])
  const mesh = doc.createMesh(id).addPrimitive(prim)
  group.addChild(doc.createNode(id).setMesh(mesh).setExtras({ part: id }))
  const b = bounds(part.tris)
  report.push([id, part.tris.length, b.size.map((v) => Math.round(v * 1000)).join('×') + ' mm'])
}
group.setExtras({
  credits: [
    'V8 Hemi parts, Throttle body — Lame3D models (sketchfab.com/Lame3dModels), CC BY 4.0',
    'Coilover Shock Absorber Damper — Robert Prispilović (sketchfab.com/rprispil), CC BY 4.0',
    'Manual Transmission Gearbox With Differential — avredu (sketchfab.com/avredu), CC BY 4.0',
  ],
})
await MeshoptSimplifier.ready
await MeshoptEncoder.ready
await doc.transform(weld(), dedup())
// Детали двигателя и амортизаторы идут в полном качестве исходников.
// Упрощаем только сетки больше бюджета (коробка ≈350 тыс. треуг.), до ~150 тыс.
const BUDGET = 150_000
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const idx = prim.getIndices()
    const tris = (idx ? idx.getCount() : prim.getAttribute('POSITION').getCount()) / 3
    if (tris > BUDGET) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: BUDGET / tris, error: 0.0008, lockBorder: false })
  }
}
await doc.transform(prune())
// Lossless EXT_meshopt_compression: full detail and exact float positions (no quantization,
// so node transforms stay identity and the Garage can read the geometry as is).
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write(OUT, doc)
console.log('Done:', OUT)
for (const r of report) console.log('  ', r[0].padEnd(16), String(r[1]).padStart(7), 'tris', r[2])
