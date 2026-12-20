/**
 * Разрезает challenger.glb на именованные детали → public/models/challenger-parts.glb
 *
 *   node scripts/split-parts.mjs
 *
 * Что делает:
 *  1. Запекает трансформации, переводит модель в метры: перед → +X, верх → +Y, длина 5.03 м,
 *     колёса на полу (y = 0), передняя ось в x = 1.45, ось симметрии z = 0.
 *  2. Делит каждый примитив на связные компоненты (вершины сваривает по позиции).
 *  3. Классифицирует компоненты по материалу и положению → id детали.
 *  4. Кузовную оболочку (в исходнике это ОДНА сетка) режет точным отсечением треугольников
 *     плоскостями по линиям панелей: капот, крыша, двери, крылья, бамперы, крышка багажника…
 *  5. Пишет GLB: один узел на деталь (имя = id), исходные материалы и текстуры сохранены.
 *
 * Правила классификации подобраны под конкретный файл
 * «Dodge Challenger SRT Hellcat Jailbreak HPE1000» (RPMRender, Sketchfab).
 */
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune, weld, dedup } from '@gltf-transform/functions'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const IN = path.join(ROOT, 'public/models/challenger.glb')
const OUT = path.join(ROOT, 'public/models/challenger-parts.glb')
const REAL_LENGTH = 5.03
const FRONT_AXLE_X = 1.45

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc = await io.read(IN)
const root = doc.getRoot()

/* ---------------- 1. треугольники в мировых координатах ---------------- */
// soup: { material, pos: number[], nrm: number[], uv: number[]|null }
const soups = []
for (const node of root.listNodes()) {
  const mesh = node.getMesh()
  if (!mesh) continue
  const m = node.getWorldMatrix()
  for (const prim of mesh.listPrimitives()) {
    const P = prim.getAttribute('POSITION').getArray()
    const N = prim.getAttribute('NORMAL')?.getArray()
    const T = prim.getAttribute('TEXCOORD_0')?.getArray() ?? null
    const I = prim.getIndices()?.getArray()
    const count = I ? I.length : P.length / 3
    const pos = new Float32Array(count * 3)
    const nrm = new Float32Array(count * 3)
    const uv = T ? new Float32Array(count * 2) : null
    for (let i = 0; i < count; i++) {
      const v = I ? I[i] : i
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]
      pos[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]
      pos[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
      pos[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
      if (N) {
        const a = N[v * 3], b = N[v * 3 + 1], c = N[v * 3 + 2]
        let nx = m[0] * a + m[4] * b + m[8] * c
        let ny = m[1] * a + m[5] * b + m[9] * c
        let nz = m[2] * a + m[6] * b + m[10] * c
        const l = Math.hypot(nx, ny, nz) || 1
        nrm[i * 3] = nx / l; nrm[i * 3 + 1] = ny / l; nrm[i * 3 + 2] = nz / l
      }
      if (uv) { uv[i * 2] = T[v * 2]; uv[i * 2 + 1] = T[v * 2 + 1] }
    }
    soups.push({ material: prim.getMaterial(), mat: prim.getMaterial()?.getName() ?? '', pos, nrm, uv })
  }
}

/* ---------------- 2. нормализация: метры, перед → +X ---------------- */
const bb = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
for (const s of soups) for (let i = 0; i < s.pos.length; i += 3) for (let d = 0; d < 3; d++) {
  bb.min[d] = Math.min(bb.min[d], s.pos[i + d]); bb.max[d] = Math.max(bb.max[d], s.pos[i + d])
}
// в этом файле после матрицы корня длина лежит вдоль Z, перед — в +Z
const lenZ = bb.max[2] - bb.min[2]
const k = REAL_LENGTH / lenZ
const cz = (bb.min[2] + bb.max[2]) / 2
const cx = (bb.min[0] + bb.max[0]) / 2
// мир (x,y,z) → машина (X,Y,Z) = ((z−cz)·k, (y−minY)·k, −(x−cx)·k)
for (const s of soups) {
  for (let i = 0; i < s.pos.length; i += 3) {
    const x = s.pos[i], y = s.pos[i + 1], z = s.pos[i + 2]
    s.pos[i] = (z - cz) * k
    s.pos[i + 1] = (y - bb.min[1]) * k
    s.pos[i + 2] = -(x - cx) * k
    const nx = s.nrm[i], ny = s.nrm[i + 1], nz = s.nrm[i + 2]
    s.nrm[i] = nz; s.nrm[i + 1] = ny; s.nrm[i + 2] = -nx
  }
}

/* ---------------- 3. колёса (по материалу шин) ---------------- */
const tires = soups.find((s) => s.mat === 'tires')
const quads = [0, 1, 2, 3].map(() => ({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }))
for (let i = 0; i < tires.pos.length; i += 3) {
  const q = (tires.pos[i] > 0 ? 0 : 2) + (tires.pos[i + 2] > 0 ? 0 : 1)
  for (let d = 0; d < 3; d++) {
    quads[q].min[d] = Math.min(quads[q].min[d], tires.pos[i + d]); quads[q].max[d] = Math.max(quads[q].max[d], tires.pos[i + d])
  }
}
const WHEELS = quads.map((q, i) => ({
  id: ['fl', 'fr', 'rl', 'rr'][i],
  c: [0, 1, 2].map((d) => (q.min[d] + q.max[d]) / 2),
  r: (q.max[1] - q.min[1]) / 2,
}))
const frontAxle = (WHEELS[0].c[0] + WHEELS[1].c[0]) / 2
const DX = FRONT_AXLE_X - frontAxle // финальный сдвиг по X

/* ---------------- 4. связные компоненты ---------------- */
function components(s) {
  const tri = s.pos.length / 9
  const key = new Map()
  const vid = new Int32Array(tri * 3)
  for (let v = 0; v < tri * 3; v++) {
    const kk = `${Math.round(s.pos[v * 3] * 2000)},${Math.round(s.pos[v * 3 + 1] * 2000)},${Math.round(s.pos[v * 3 + 2] * 2000)}`
    let id = key.get(kk)
    if (id === undefined) { id = key.size; key.set(kk, id) }
    vid[v] = id
  }
  const par = new Int32Array(key.size).map((_, i) => i)
  const f = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a] } return a }
  for (let t = 0; t < tri; t++) {
    const a = f(vid[t * 3]), b = f(vid[t * 3 + 1]), c = f(vid[t * 3 + 2])
    par[a] = b; par[f(c)] = f(b)
  }
  const map = new Map()
  for (let t = 0; t < tri; t++) {
    const r = f(vid[t * 3])
    if (!map.has(r)) map.set(r, { tris: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] })
    const c = map.get(r)
    c.tris.push(t)
    for (let q = 0; q < 3; q++) for (let d = 0; d < 3; d++) {
      const v = s.pos[(t * 3 + q) * 3 + d]
      c.min[d] = Math.min(c.min[d], v); c.max[d] = Math.max(c.max[d], v)
    }
  }
  return [...map.values()].map((c) => ({ ...c, ctr: [0, 1, 2].map((d) => (c.min[d] + c.max[d]) / 2), n: c.tris.length }))
}

/* ---------------- 5. классификация ---------------- */
const side = (z) => (z >= 0 ? 'l' : 'r') // +Z — левый борт (водительский)
const CALIPER = new Set(['material_2', 'material_3', 'material_4', 'material_5', 'material_6', 'Material'])
const ROTOR = new Set(['material_12', 'material_13', 'material_14', 'material_1'])

function classify(mat, c) {
  const [x, y, z] = c.ctr
  // колёсные узлы: всё внутри цилиндра колеса
  for (const w of WHEELS) {
    if (Math.hypot(x - w.c[0], y - w.c[1]) < w.r * 1.05 && Math.abs(z - w.c[2]) < 0.2) {
      if (mat === 'tires') return `tire-${w.id}`
      if (mat === 'Color_M06') return `rim-${w.id}`
      if (CALIPER.has(mat)) return `caliper-${w.id}`
      if (ROTOR.has(mat)) return `rotor-${w.id}`
    }
  }
  switch (mat) {
    case 'Color_M07': // кузовная краска
      if (c.n > 4000) return 'SHELL'
      if (y > 1.25) return 'roof'
      return `mirror-${side(z)}`
    case 'mirror':
      return y > 1.1 ? 'rearview-mirror' : `mirror-${side(z)}`
    case 'material':
    case 'Color_B02':
      return `headlight-${side(z)}`
    case 'material_7':
      return `taillight-${side(z)}`
    case 'material_8':
      return 'rear-bumper'
    case 'material_9':
      return `fender-${side(z)}`
    case 'material_10':
      return `quarter-${side(z)}`
    case 'material_11':
    case 'Color_A07':
    case 'Color_M08':
      return `badge-${side(z)}`
    case 'Material':
      return `badge-${side(z)}`
    case 'material_25':
      return x > 0 ? 'grille' : y > 0.95 ? 'decklid' : 'tail-panel'
    case 'Color_B01':
    case 'material_26':
      return `exhaust-${side(z)}`
    case 'black1':
      return x > 0 ? 'splitter' : 'diffuser'
    case 'window-1':
    case 'window_1':
    case 'window_2':
      if (y > 1.37) return 'sunroof'
      if (Math.abs(z) > 0.6) return x > -0.4 ? `door-glass-${side(z)}` : `quarter-glass-${side(z)}`
      return x > 0 ? 'windshield' : 'rear-glass'
    case 'tires':
      return 'body'
    case 'black':
      if (x < -2) return `exhaust-${side(z)}`
      if (y > 0.85 && x > 2) return 'hood-scoop'
      if (y > 0.85) return `hood-vent-${side(z)}`
      if (y > 0.55) return 'grille'
      return 'lower-grille'
    case 'black2': {
      if (c.n > 1500) return 'interior'
      if (x < -2.2 && y > 0.95) return 'spoiler'
      if (x < -2.2) return 'tail-panel'
      if (c.n === 340 || (Math.abs(z) > 0.83 && x < -1.3)) return 'fuel-door'
      if (x > 2.2 && y > 0.55) return 'grille'
      if (y > 1.36 && Math.abs(z) < 0.1 && x < -0.8) return 'antenna'
      if (y < 0.36 && x < -0.9) return `exhaust-${side(z)}`
      if (x > 2.0 && y > 0.88) return 'hood-scoop'
      if (x > 1.7 && y > 0.88 && Math.abs(z) > 0.4) return `hood-vent-${side(z)}`
      if (c.n === 435 || c.n === 299) return 'CLIP' // чёрные вставки капота — режем вместе с оболочкой
      if (y > 1.28 && Math.abs(z) > 0.5) return 'roof'
      if (y > 1.15 && x > 0.35 && x < 0.5) return 'rearview-mirror'
      if (Math.abs(z) > 0.85 && x > 0.4 && x < 0.56) return `mirror-${side(z)}`
      if (x > 0.2 && x < 0.7 && y > 0.7) return 'dashboard'
      if (x > -0.6 && x < 0.35 && (c.n === 72 || c.n === 48)) return `seat-${side(z)}`
      if (x > 1.3 && y > 0.68 && y < 0.95) return 'engine-bay'
      return 'interior'
    }
    default:
      return 'body'
  }
}

/* ---------------- 6. отсечение панелей кузова ---------------- */
// плоскость: [nx, ny, nz, d] — «внутри», если n·p ≥ d (координаты до финального сдвига)
const P = (nx, ny, nz, d) => [nx, ny, nz, d]
const X_GT = (v) => P(1, 0, 0, v)
const X_LT = (v) => P(-1, 0, 0, -v)
const Y_GT = (v) => P(0, 1, 0, v)
const Y_LT = (v) => P(0, -1, 0, -v)
const Z_GT = (v) => P(0, 0, 1, v)
const Z_LT = (v) => P(0, 0, -1, -v)
const ABSZ_LT = (v) => [Z_LT(v), Z_GT(-v)]

const REGIONS = [
  { id: 'front-bumper', planes: [X_GT(2.0), Y_LT(0.8)] },
  { id: 'rear-bumper', planes: [X_LT(-1.95), Y_LT(0.72)] },
  { id: 'hood', planes: [X_GT(1.17), Y_GT(0.8), ...ABSZ_LT(0.73)] },
  { id: 'decklid', planes: [X_LT(-1.74), Y_GT(0.93), ...ABSZ_LT(0.74)] },
  { id: 'roof', planes: [Y_GT(1.16), X_LT(0.75), X_GT(-1.4)] },
  { id: 'door-l', planes: [X_LT(0.94), X_GT(-0.54), Y_GT(0.22), Y_LT(0.995), Z_GT(0.55)] },
  { id: 'door-r', planes: [X_LT(0.94), X_GT(-0.54), Y_GT(0.22), Y_LT(0.995), Z_LT(-0.55)] },
  { id: 'fender-l', planes: [X_GT(0.94), Z_GT(0.05), Y_GT(0.18)] },
  { id: 'fender-r', planes: [X_GT(0.94), Z_LT(-0.05), Y_GT(0.18)] },
  { id: 'quarter-l', planes: [X_LT(-0.54), Z_GT(0.05), Y_GT(0.18)] },
  { id: 'quarter-r', planes: [X_LT(-0.54), Z_LT(-0.05), Y_GT(0.18)] },
]

// вершина: { p:[3], n:[3], t:[2]|null }
const lerpV = (a, b, t) => ({
  p: [0, 1, 2].map((d) => a.p[d] + (b.p[d] - a.p[d]) * t),
  n: (() => {
    const n = [0, 1, 2].map((d) => a.n[d] + (b.n[d] - a.n[d]) * t)
    const l = Math.hypot(...n) || 1
    return n.map((v) => v / l)
  })(),
  t: a.t ? [a.t[0] + (b.t[0] - a.t[0]) * t, a.t[1] + (b.t[1] - a.t[1]) * t] : null,
})

/** Sutherland–Hodgman: делит многоугольник плоскостью на «внутри» и «снаружи». */
function splitPoly(poly, pl) {
  const inside = []
  const outside = []
  const dist = (v) => pl[0] * v.p[0] + pl[1] * v.p[1] + pl[2] * v.p[2] - pl[3]
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const da = dist(a)
    const db = dist(b)
    if (da >= 0) inside.push(a)
    else outside.push(a)
    if ((da >= 0) !== (db >= 0)) {
      const v = lerpV(a, b, da / (da - db))
      inside.push(v)
      outside.push(v)
    }
  }
  return [inside.length >= 3 ? inside : null, outside.length >= 3 ? outside : null]
}

function clipByRegions(polys) {
  const out = new Map()
  let rest = polys
  for (const reg of REGIONS) {
    const keep = []
    const nextRest = []
    for (const poly of rest) {
      let cur = poly
      for (const pl of reg.planes) {
        const [inn, outt] = splitPoly(cur, pl)
        if (outt) nextRest.push(outt)
        cur = inn
        if (!cur) break
      }
      if (cur) keep.push(cur)
    }
    if (keep.length) out.set(reg.id, (out.get(reg.id) ?? []).concat(keep))
    rest = nextRest
  }
  out.set('body', (out.get('body') ?? []).concat(rest))
  return out
}

/* ---------------- 7. сборка деталей ---------------- */
// parts: id → Map<material, {pos:[], nrm:[], uv:[]|null}>
const parts = new Map()
function addTri(id, s, a, b, c) {
  if (!parts.has(id)) parts.set(id, new Map())
  const pm = parts.get(id)
  if (!pm.has(s.material)) pm.set(s.material, { pos: [], nrm: [], uv: s.uv ? [] : null })
  const g = pm.get(s.material)
  for (const v of [a, b, c]) {
    g.pos.push(v.p[0] + DX, v.p[1], v.p[2])
    g.nrm.push(...v.n)
    if (g.uv) g.uv.push(...(v.t ?? [0, 0]))
  }
}
const vert = (s, i) => ({
  p: [s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]],
  n: [s.nrm[i * 3], s.nrm[i * 3 + 1], s.nrm[i * 3 + 2]],
  t: s.uv ? [s.uv[i * 2], s.uv[i * 2 + 1]] : null,
})

const report = new Map()
for (const s of soups) {
  for (const c of components(s)) {
    const id = classify(s.mat, c)
    if (id === 'SHELL' || id === 'CLIP') {
      const polys = c.tris.map((t) => [vert(s, t * 3), vert(s, t * 3 + 1), vert(s, t * 3 + 2)])
      for (const [pid, list] of clipByRegions(polys)) {
        const target = id === 'CLIP' && pid !== 'hood' ? 'body' : pid
        for (const poly of list) for (let i = 1; i < poly.length - 1; i++) addTri(target, s, poly[0], poly[i], poly[i + 1])
        report.set(target, (report.get(target) ?? 0) + list.length)
      }
    } else {
      for (const t of c.tris) addTri(id, s, vert(s, t * 3), vert(s, t * 3 + 1), vert(s, t * 3 + 2))
      report.set(id, (report.get(id) ?? 0) + c.n)
    }
  }
}

/* ---------------- 8. запись GLB ---------------- */
const outDoc = doc // переиспользуем документ: материалы, текстуры и расширения остаются
const buffer = root.listBuffers()[0]
for (const scene of root.listScenes()) for (const n of scene.listChildren()) scene.removeChild(n)
for (const n of root.listNodes()) n.dispose()
for (const m of root.listMeshes()) m.dispose()

const scene = root.listScenes()[0] ?? outDoc.createScene('Scene')
const carNode = outDoc.createNode('hellcat')
scene.addChild(carNode)
const ids = [...parts.keys()].sort()
for (const id of ids) {
  const mesh = outDoc.createMesh(id)
  for (const [material, g] of parts.get(id)) {
    const prim = outDoc
      .createPrimitive()
      .setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(g.pos)).setBuffer(buffer))
      .setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(g.nrm)).setBuffer(buffer))
      .setMaterial(material)
    if (g.uv) prim.setAttribute('TEXCOORD_0', outDoc.createAccessor().setType('VEC2').setArray(new Float32Array(g.uv)).setBuffer(buffer))
    mesh.addPrimitive(prim)
  }
  const node = outDoc.createNode(id).setMesh(mesh).setExtras({ part: id })
  carNode.addChild(node)
}
carNode.setExtras({
  wheels: WHEELS.map((w) => ({ id: w.id, center: [w.c[0] + DX, w.c[1], w.c[2]], radius: w.r })),
  source: root.getAsset().extras ?? {},
})
await outDoc.transform(weld(), dedup(), prune())
await io.write(OUT, outDoc)

console.log(`Готово: ${OUT}`)
console.log(`Деталей: ${ids.length}`)
for (const id of ids) console.log('  ', id.padEnd(18), report.get(id))
