import * as THREE from 'three'

/** Общие материалы: создаются один раз и переиспользуются всеми сценами. */
export const M = {
  paint: new THREE.MeshPhysicalMaterial({
    color: '#8e0a06',
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  }),
  paintGhost: new THREE.MeshStandardMaterial({
    color: '#ff2a1a',
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  glass: new THREE.MeshPhysicalMaterial({
    color: '#050608',
    metalness: 0.2,
    roughness: 0.05,
    clearcoat: 1,
    transparent: true,
    opacity: 0.88,
  }),
  black: new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.6, metalness: 0.3 }),
  satin: new THREE.MeshStandardMaterial({ color: '#1c1d20', roughness: 0.45, metalness: 0.6 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#111112', roughness: 0.92, metalness: 0 }),
  rim: new THREE.MeshStandardMaterial({ color: '#2a2b2f', roughness: 0.28, metalness: 0.9 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#d8dadf', roughness: 0.12, metalness: 1 }),
  steel: new THREE.MeshStandardMaterial({ color: '#8d9096', roughness: 0.35, metalness: 0.85 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: '#45474d', roughness: 0.4, metalness: 0.85 }),
  aluminium: new THREE.MeshStandardMaterial({ color: '#a9acb2', roughness: 0.3, metalness: 0.9 }),
  orangeBlock: new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.45, metalness: 0.5 }),
  red: new THREE.MeshStandardMaterial({ color: '#d10a00', roughness: 0.35, metalness: 0.3 }),
  redEmissive: new THREE.MeshStandardMaterial({ color: '#ff1a0a', emissive: '#ff1a0a', emissiveIntensity: 3, toneMapped: false }),
  whiteEmissive: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e8f0ff', emissiveIntensity: 2.5, toneMapped: false }),
  disc: new THREE.MeshStandardMaterial({ color: '#6c6e73', roughness: 0.5, metalness: 0.9 }),
  leather: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.7, metalness: 0.05 }),
  leatherRed: new THREE.MeshStandardMaterial({ color: '#5a0a08', roughness: 0.7, metalness: 0.05 }),
  xray: new THREE.MeshPhysicalMaterial({
    color: '#9aa3b5',
    metalness: 0.2,
    roughness: 0.2,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  highlight: new THREE.MeshStandardMaterial({
    color: '#ff2a1a',
    emissive: '#ff1a0a',
    emissiveIntensity: 0.9,
    roughness: 0.4,
    metalness: 0.4,
  }),
}

const _a = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)
const _q = new THREE.Quaternion()

/** Позиционирует объект (ось Y длиной 1) между двумя точками. */
export function placeBetween(obj: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, thickness = 1) {
  _a.subVectors(to, from)
  const len = _a.length()
  obj.position.copy(from).addScaledVector(_a, 0.5)
  _q.setFromUnitVectors(_up, _a.normalize())
  obj.quaternion.copy(_q)
  obj.scale.set(thickness, len, thickness)
}

/** Плоская шестерня с эвольвентоподобными (трапециевидными) зубьями. */
export function gearShape(teeth: number, pitchR: number, toothH: number, holeR = 0): THREE.Shape {
  const shape = new THREE.Shape()
  const rOut = pitchR + toothH * 0.5
  const rIn = pitchR - toothH * 0.6
  const step = (Math.PI * 2) / teeth
  for (let i = 0; i < teeth; i++) {
    const a = i * step
    const pts: [number, number][] = [
      [rIn, a],
      [rIn, a + step * 0.12],
      [rOut, a + step * 0.3],
      [rOut, a + step * 0.52],
      [rIn, a + step * 0.7],
    ]
    pts.forEach(([r, ang], j) => {
      const x = Math.cos(ang) * r
      const y = Math.sin(ang) * r
      if (i === 0 && j === 0) shape.moveTo(x, y)
      else shape.lineTo(x, y)
    })
  }
  shape.closePath()
  if (holeR > 0) {
    const hole = new THREE.Path()
    hole.absarc(0, 0, holeR, 0, Math.PI * 2, true)
    shape.holes.push(hole)
  }
  return shape
}

/** Кольцевая шестерня с внутренними зубьями. */
export function ringGearShape(teeth: number, pitchR: number, toothH: number, outerR: number): THREE.Shape {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false)
  const hole = new THREE.Path()
  const rOut = pitchR + toothH * 0.6
  const rIn = pitchR - toothH * 0.5
  const step = (Math.PI * 2) / teeth
  for (let i = 0; i < teeth; i++) {
    const a = -i * step
    const pts: [number, number][] = [
      [rOut, a],
      [rOut, a - step * 0.12],
      [rIn, a - step * 0.3],
      [rIn, a - step * 0.52],
      [rOut, a - step * 0.7],
    ]
    pts.forEach(([r, ang], j) => {
      const x = Math.cos(ang) * r
      const y = Math.sin(ang) * r
      if (i === 0 && j === 0) hole.moveTo(x, y)
      else hole.lineTo(x, y)
    })
  }
  hole.closePath()
  shape.holes.push(hole)
  return shape
}

/** Спираль пружины как кривая для TubeGeometry. */
export class HelixCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private radius = 0.08, private turns = 7, private height = 1) {
    super()
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * Math.PI * 2 * this.turns
    return target.set(Math.cos(a) * this.radius, t * this.height - this.height / 2, Math.sin(a) * this.radius)
  }
}
