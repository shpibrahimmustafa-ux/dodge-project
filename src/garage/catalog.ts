/**
 * Part catalog for challenger-parts.glb and powertrain.glb.
 * id matches the node name inside the GLB (created by scripts/split-parts.mjs and scripts/build-powertrain.mjs).
 *
 *  explode — part offset at full explode, metres (car space: +X forward, +Y up, +Z left)
 *  delay   — delay within the explode wave (0..0.5)
 *  attach  — part is mounted on another one (mirror on a door, spoiler on the decklid…)
 *  hinge   — how the part opens (doors, hood, trunk, fuel door) or spins (wheels)
 */

export type Category = 'body' | 'aero' | 'glass' | 'lights' | 'engine' | 'chassis' | 'wheels' | 'exhaust' | 'interior' | 'details'

export const CATEGORIES: { id: Category; name: string }[] = [
  { id: 'body', name: 'Body' },
  { id: 'aero', name: 'Aero & grilles' },
  { id: 'glass', name: 'Glass' },
  { id: 'lights', name: 'Lights' },
  { id: 'engine', name: 'HEMI V8 engine' },
  { id: 'chassis', name: 'Drivetrain & suspension' },
  { id: 'wheels', name: 'Wheels & brakes' },
  { id: 'exhaust', name: 'Exhaust' },
  { id: 'interior', name: 'Interior' },
  { id: 'details', name: 'Details' },
]

export type Hinge =
  | { kind: 'door'; side: 1 | -1 }
  | { kind: 'hood' }
  | { kind: 'trunk' }
  | { kind: 'fuel'; side: 1 | -1 }
  | { kind: 'wheel'; corner: Corner }

export type Corner = 'fl' | 'fr' | 'rl' | 'rr'

export type PartMeta = {
  id: string
  name: string
  cat: Category
  desc: string
  explode: [number, number, number]
  delay: number
  attach?: string
  hinge?: Hinge
}

const L = 1
const R = -1
const side = (s: number) => (s > 0 ? 'left' : 'right')

const parts: PartMeta[] = [
  // ---------------- body ----------------
  { id: 'hood', name: 'Hood', cat: 'body', delay: 0.12, explode: [0.9, 1.15, 0], hinge: { kind: 'hood' },
    desc: 'Hood with a centre air scoop and two heat extractors. The hinges sit at the windshield, so the hood lifts at its front edge.' },
  { id: 'roof', name: 'Roof', cat: 'body', delay: 0.05, explode: [0, 1.55, 0],
    desc: 'Roof panel with its pillars and drip rails. This version of the model has a glass sunroof.' },
  { id: 'decklid', name: 'Decklid', cat: 'body', delay: 0.12, explode: [-0.9, 1.05, 0], hinge: { kind: 'trunk' },
    desc: 'Trunk lid with the SRT badge. The hinges sit at the rear glass, so the lid lifts at its rear edge.' },
  ...[L, R].map((s) => ({
    id: `door-${s > 0 ? 'l' : 'r'}`, name: `Door, ${side(s)}`, cat: 'body' as const, delay: 0.18,
    explode: [0, 0.05, s * 1.35] as [number, number, number], hinge: { kind: 'door' as const, side: s as 1 | -1 },
    desc: 'Long frameless coupe door. Hinged at the front edge; the cut follows the real panel seams of the model.',
  })),
  ...[L, R].map((s) => ({
    id: `fender-${s > 0 ? 'l' : 'r'}`, name: `Front fender, ${side(s)}`, cat: 'body' as const, delay: 0.24,
    explode: [0.4, 0.05, s * 1.05] as [number, number, number],
    desc: 'Front fender with the wheel arch and side marker light.',
  })),
  ...[L, R].map((s) => ({
    id: `quarter-${s > 0 ? 'l' : 'r'}`, name: `Rear quarter panel, ${side(s)}`, cat: 'body' as const, delay: 0.24,
    explode: [-0.35, 0.05, s * 1.0] as [number, number, number],
    desc: 'The Challenger\u2019s muscular rear "hip": a pronounced arch, rear marker light and part of the C-pillar.',
  })),
  { id: 'front-bumper', name: 'Front bumper', cat: 'body', delay: 0.2, explode: [1.35, -0.02, 0],
    desc: 'Front bumper cover framing the grille, headlights and lower air intakes.' },
  { id: 'rear-bumper', name: 'Rear bumper', cat: 'body', delay: 0.2, explode: [-1.35, -0.02, 0],
    desc: 'Rear bumper with reflectors and cut-outs for the exhaust tips.' },
  { id: 'fuel-door', name: 'Fuel door', cat: 'body', delay: 0.1, explode: [-0.1, 0.25, 1.25], hinge: { kind: 'fuel', side: 1 },
    desc: 'Racing-style fuel filler door, a signature Challenger detail.' },
  { id: 'body', name: 'Body structure', cat: 'body', delay: 0, explode: [0, 0, 0],
    desc: 'Everything left after the bolt-on panels come off: sills, pillars, windshield frame and rear panel.' },

  // ---------------- aero ----------------
  { id: 'hood-scoop', name: 'Hood scoop', cat: 'aero', delay: 0.1, attach: 'hood', explode: [0.1, 0.45, 0],
    desc: 'The centre scoop feeds cold air to the engine intake.' },
  ...[L, R].map((s) => ({
    id: `hood-vent-${s > 0 ? 'l' : 'r'}`, name: `Hood heat extractor, ${side(s)}`, cat: 'aero' as const, delay: 0.1, attach: 'hood',
    explode: [0, 0.35, s * 0.15] as [number, number, number],
    desc: 'Lets hot air out of the engine bay and reduces front-end lift.',
  })),
  { id: 'grille', name: 'Grille', cat: 'aero', delay: 0.08, explode: [1.8, 0.3, 0],
    desc: 'Full-width upper grille with the SRT badge; the four headlights sit inside it.' },
  { id: 'lower-grille', name: 'Lower air intakes', cat: 'aero', delay: 0.08, explode: [1.75, -0.05, 0],
    desc: 'Lower bumper grille and side air ducts.' },
  { id: 'splitter', name: 'Front splitter', cat: 'aero', delay: 0.06, explode: [2.0, -0.12, 0],
    desc: 'The splitter under the bumper cuts airflow beneath the car and presses the nose onto the road.' },
  { id: 'spoiler', name: 'Rear spoiler', cat: 'aero', delay: 0.06, attach: 'decklid', explode: [-0.35, 0.45, 0],
    desc: 'The decklid spoiler reduces lift on the rear axle.' },
  { id: 'diffuser', name: 'Rear diffuser', cat: 'aero', delay: 0.06, explode: [-2.0, -0.12, 0],
    desc: 'Lower section of the rear bumper with openings for the exhaust tips.' },

  // ---------------- glass ----------------
  { id: 'windshield', name: 'Windshield', cat: 'glass', delay: 0.02, explode: [0.75, 1.0, 0],
    desc: 'Laminated windshield with a steep rake.' },
  { id: 'rear-glass', name: 'Rear window', cat: 'glass', delay: 0.02, explode: [-0.85, 1.0, 0],
    desc: 'Rear glass following the gentle fastback roofline.' },
  { id: 'sunroof', name: 'Sunroof', cat: 'glass', delay: 0.02, attach: 'roof', explode: [0, 0.45, 0],
    desc: 'Glass sunroof panel.' },
  ...[L, R].map((s) => ({
    id: `door-glass-${s > 0 ? 'l' : 'r'}`, name: `Door glass, ${side(s)}`, cat: 'glass' as const, delay: 0.02, attach: `door-${s > 0 ? 'l' : 'r'}`,
    explode: [0, 0.45, s * 0.15] as [number, number, number],
    desc: 'Frameless roll-down coupe door glass.',
  })),
  ...[L, R].map((s) => ({
    id: `quarter-glass-${s > 0 ? 'l' : 'r'}`, name: `Quarter glass, ${side(s)}`, cat: 'glass' as const, delay: 0.02,
    explode: [-0.2, 0.4, s * 0.9] as [number, number, number],
    desc: 'Fixed rear side window.',
  })),

  // ---------------- lights ----------------
  ...[L, R].map((s) => ({
    id: `headlight-${s > 0 ? 'l' : 'r'}`, name: `Headlight, ${side(s)}`, cat: 'lights' as const, delay: 0.04,
    explode: [1.45, 0.35, s * 0.35] as [number, number, number],
    desc: 'Twin round lamps with LED halo rings: the Challenger\u2019s famous four-eyed face.',
  })),
  ...[L, R].map((s) => ({
    id: `taillight-${s > 0 ? 'l' : 'r'}`, name: `Taillight, ${side(s)}`, cat: 'lights' as const, delay: 0.04,
    explode: [-1.45, 0.35, s * 0.35] as [number, number, number],
    desc: 'LED taillight, one half of the full-width "racetrack" light bar.',
  })),
  { id: 'tail-panel', name: 'Taillight centre panel', cat: 'lights', delay: 0.04, explode: [-1.6, 0.25, 0],
    desc: 'Black panel between the taillights with the chrome DODGE lettering.' },

  // ---------------- exhaust ----------------
  ...[L, R].map((s) => ({
    id: `exhaust-${s > 0 ? 'l' : 'r'}`, name: `Exhaust, ${side(s)} bank`, cat: 'exhaust' as const, delay: 0.3,
    explode: [-0.9, -0.3, s * 0.35] as [number, number, number],
    desc: 'Rear section of the exhaust: the pipe under the floor and the tip in the rear bumper.',
  })),

  // ---------------- interior ----------------
  ...[L, R].map((s) => ({
    id: `seat-${s > 0 ? 'l' : 'r'}`, name: s > 0 ? 'Driver seat' : 'Passenger seat', cat: 'interior' as const, delay: 0.32,
    explode: [0, 0.85, s * 0.45] as [number, number, number],
    desc: 'Front bucket seat with headrest (simplified geometry in the model).',
  })),
  { id: 'dashboard', name: 'Dashboard & steering wheel', cat: 'interior', delay: 0.32, explode: [0.45, 0.95, 0],
    desc: 'Instrument panel, steering wheel and centre console (simplified geometry).' },
  { id: 'rearview-mirror', name: 'Rear-view mirror', cat: 'interior', delay: 0.3, explode: [0.35, 1.4, 0],
    desc: 'Interior mirror on the windshield.' },
  { id: 'interior', name: 'Interior trim & floor', cat: 'interior', delay: 0.34, explode: [0, 0.3, 0],
    desc: 'Floor, trim panels, rear seats and headrests; one shared simplified mesh in the model.' },

  // ---------------- details ----------------
  ...[L, R].map((s) => ({
    id: `mirror-${s > 0 ? 'l' : 'r'}`, name: `Side mirror, ${side(s)}`, cat: 'details' as const, delay: 0.08, attach: `door-${s > 0 ? 'l' : 'r'}`,
    explode: [0.25, 0.15, s * 0.45] as [number, number, number],
    desc: 'Body-colour housing and mirror glass. Mounted on the door and swings open with it.',
  })),
  ...[L, R].map((s) => ({
    id: `badge-${s > 0 ? 'l' : 'r'}`, name: `Fender badge, ${side(s)}`, cat: 'details' as const, delay: 0.06,
    explode: [0.3, 0.3, s * 1.55] as [number, number, number],
    desc: 'Front fender badge: the logo and the HPE1000 lettering of this version of the model.',
  })),
  { id: 'antenna', name: 'Antenna', cat: 'details', delay: 0.03, attach: 'roof', explode: [0, 0.3, 0],
    desc: 'Roof antenna.' },
  { id: 'engine-bay', name: 'Engine bay parts', cat: 'details', delay: 0.28, explode: [0.8, 0.7, 0],
    desc: 'Under-hood pieces from the body model. The engine itself is built from separate models; see the HEMI V8 engine category.' },
]

// ---------------- engine & drivetrain (separate downloaded models, powertrain.glb) ----------------
parts.push(
  { id: 'engine-block', name: 'Engine block', cat: 'engine', delay: 0.3, explode: [0.15, 0.55, 0],
    desc: 'V8 block with a 90° bank angle. The Hellcat\u2019s 6.2-litre HEMI uses a cast-iron block painted in signature orange.' },
  ...[L, R].map((s) => ({
    id: `cyl-head-${s > 0 ? 'l' : 'r'}`, name: `Cylinder head, ${side(s)}`, cat: 'engine' as const, delay: 0.34,
    explode: [0.15, 0.95, s * 0.55] as [number, number, number],
    desc: 'Aluminium head with hemispherical (HEMI) combustion chambers and two valves per cylinder.',
  })),
  ...[L, R].map((s) => ({
    id: `valve-cover-${s > 0 ? 'l' : 'r'}`, name: `Valve cover, ${side(s)}`, cat: 'engine' as const, delay: 0.36,
    explode: [0.15, 1.35, s * 0.75] as [number, number, number],
    desc: 'Covers the rocker arms and the valvetrain of the head.',
  })),
  { id: 'intake-manifold', name: 'Intake manifold', cat: 'engine', delay: 0.36, explode: [0.15, 1.45, 0],
    desc: 'Distributes air to all eight cylinders. This is a naturally aspirated HEMI manifold; the Hellcat has a supercharger here, and no free model of it exists.' },
  { id: 'throttle-body', name: 'Throttle body', cat: 'engine', delay: 0.38, explode: [0.7, 1.35, 0],
    desc: 'Meters the air entering the engine. The Hellcat\u2019s throttle body is 92 mm across.' },
  ...[L, R].map((s) => ({
    id: `headers-${s > 0 ? 'l' : 'r'}`, name: `Exhaust header, ${side(s)}`, cat: 'engine' as const, delay: 0.34,
    explode: [0.1, 0.25, s * 1.0] as [number, number, number],
    desc: 'Tubular header collecting exhaust gas from the four cylinders of its bank.',
  })),
  { id: 'oil-pan', name: 'Oil pan', cat: 'engine', delay: 0.32, explode: [0.15, -0.35, 0],
    desc: 'Sump holding the engine oil underneath the crankshaft.' },
  { id: 'timing-cover', name: 'Timing cover', cat: 'engine', delay: 0.34, explode: [0.75, 0.55, 0],
    desc: 'Front cover over the camshaft drive chain.' },
  { id: 'water-pump', name: 'Water pump', cat: 'engine', delay: 0.38, explode: [1.15, 0.6, 0],
    desc: 'Pushes coolant through the block and heads; belt-driven from the crankshaft.' },
  { id: 'gearbox', name: 'Gearbox', cat: 'chassis', delay: 0.3, explode: [-0.55, 0.25, 0],
    desc: 'Manual gearbox shown in cutaway with its shafts and gears, to illustrate how it works. The Hellcat uses a Tremec TR-6060 or a TorqueFlite 8HP90 automatic; no free models of those exist.' },
)
for (const [c, name, s] of [['fl', 'front left', 1], ['fr', 'front right', -1], ['rl', 'rear left', 1], ['rr', 'rear right', -1]] as const) {
  parts.push({
    id: `coilover-${c}`, name: `Coilover, ${name}`, cat: 'chassis', delay: 0.4, explode: [0, 0.75, s * 1.05],
    desc: 'Shock absorber with a coil spring that damps wheel movement. The Challenger SRT Hellcat uses adaptive Bilstein dampers.',
  })
}

// ---------------- wheel corners ----------------
const CORNERS: { c: Corner; name: string; front: boolean; s: 1 | -1 }[] = [
  { c: 'fl', name: 'front left', front: true, s: 1 },
  { c: 'fr', name: 'front right', front: true, s: -1 },
  { c: 'rl', name: 'rear left', front: false, s: 1 },
  { c: 'rr', name: 'rear right', front: false, s: -1 },
]
for (const { c, name, front, s } of CORNERS) {
  parts.push(
    { id: `tire-${c}`, name: `Tire, ${name}`, cat: 'wheels', delay: 0.4, explode: [0, 0, s * 1.85], hinge: { kind: 'wheel', corner: c },
      desc: 'Low-profile 275/40 R20 tire, the stock size for the Challenger SRT Hellcat.' },
    { id: `rim-${c}`, name: `Wheel, ${name}`, cat: 'wheels', delay: 0.42, explode: [0, 0, s * 1.4], hinge: { kind: 'wheel', corner: c },
      desc: 'Multi-spoke 20″ wheel with lug nuts and centre cap.' },
    { id: `rotor-${c}`, name: `Brake rotor, ${name}`, cat: 'wheels', delay: 0.44, explode: [0, 0, s * 0.95], hinge: { kind: 'wheel', corner: c },
      desc: front
        ? 'Cross-drilled brake rotor. The Hellcat runs 390 mm rotors up front.'
        : 'Cross-drilled brake rotor. The Hellcat runs 350 mm rotors at the rear.' },
    { id: `caliper-${c}`, name: `Brembo caliper, ${name}`, cat: 'wheels', delay: 0.46, explode: [0, 0.1, s * 0.55],
      desc: front
        ? 'Red Brembo caliper, six pistons at the front of the Hellcat. The caliper does not spin with the wheel.'
        : 'Red Brembo caliper, four pistons at the rear of the Hellcat. The caliper does not spin with the wheel.' },
  )
}

export const PARTS = parts
export const PART_BY_ID = new Map(parts.map((p) => [p.id, p]))

export const MATERIAL_NAMES: Record<string, string> = {
  blockOrange: 'Cast iron, orange paint',
  aluminium: 'Aluminium',
  satinBlack: 'Satin black',
  headerSteel: 'Heat-resistant steel',
  darkMetal: 'Steel',
  coilover: 'Painted steel',
  Color_M07: 'Clear-coated body paint',
  tires: 'Rubber',
  Color_M06: 'Wheel metal',
  'window-1': 'Tinted glass',
  window_1: 'Tinted glass',
  window_2: 'Tinted glass',
  mirror: 'Mirror coating',
  black: 'Black plastic',
  black1: 'Black plastic',
  black2: 'Black plastic',
  material_2: 'Caliper paint',
  material_3: 'Caliper parts',
  material_4: 'Caliper parts',
  material_5: 'Caliper parts',
  material_6: 'Caliper parts',
  Material: 'Small details',
  material_1: 'Rotor metal',
  material_8: 'Reflector',
  material_9: 'Marker light',
  material_10: 'Marker light',
  material_12: 'Rotor metal',
  material_13: 'Rotor metal',
  material_14: 'Rotor metal',
  material_25: 'Chrome',
  material: 'Headlight optics (texture)',
  Color_B02: 'Headlight lens',
  material_7: 'Taillight optics (texture)',
  Color_A07: 'Badge',
  Color_M08: 'Badge',
  material_11: 'Badge (texture)',
  Color_B01: 'Exhaust tip metal',
  material_26: 'Exhaust tip metal',
}
