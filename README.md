# Dodge Challenger SRT Hellcat — Interactive Engineering Experience

An interactive engineering showcase of the Challenger SRT Hellcat built with React and Three.js:
8 sections, 7 live 3D scenes and a part-by-part Garage.

The car is a **real 3D model**, `public/models/challenger.glb`
("Dodge Challenger SRT Hellcat Jailbreak HPE1000" by RPMRender, Sketchfab, Sketchfab Standard licence).
The engine, gearbox and coilovers are real downloaded models too (see below). The transmission,
suspension and exhaust sections use procedural engineering schematics.

> Unofficial fan project. Not affiliated with Dodge, SRT or Stellantis.

## Running

Requires **Node.js 20.19+ or 22.12+**.

```bash
npm install
npm run dev        # http://localhost:5173
```

Production build:

```bash
npm run build      # type check + build into dist/
npm run preview    # preview the build locally
```

The `dist/` folder can go on any static host (Vercel, Netlify, GitHub Pages, Nginx).

## Hellcat Garage — part-by-part teardown

A separate page, `garage.html` (`http://localhost:5173/garage.html`, linked from the header and the hero).
The model is split into **79 parts**: 62 body parts plus 17 engine, gearbox and suspension parts. For each part:

- **hover** highlights it and shows its name, **click** selects it;
- the **part card** shows a description, real dimensions in mm (the model is 1:1 scale), triangle count, materials,
  what it is mounted on, and previous/next navigation;
- **Detach part** slides it away from the car, **Isolate** leaves only that part, **Hide** removes it;
- **explode** with the button or slider: parts move out in a wave, by category;
- **hinged opening**: doors (with their glass and mirrors), hood (with the scoop and vents),
  decklid (with the spoiler), fuel door;
- **wheel spin**: tire, wheel and rotor spin while the Brembo caliper stays put, as on the real car;
- **X-ray**: body, glass and grilles turn see-through, revealing the engine;
- searchable catalog, hide parts or whole categories, 360° auto-rotate, reset;
- shortcuts: `E` explode, `D` detach, `I` isolate, `H` hide, `Esc` deselect.

### How the body parts were made

`npm run parts` runs `scripts/split-parts.mjs`, which builds `challenger-parts.glb` from `challenger.glb`:

1. converts the model to metres (front → +X) and bakes the transforms;
2. splits each mesh into connected pieces and works out which part each one is from its material and position;
3. cuts the **body shell** (one continuous mesh in the source file) with clipping planes along the panel lines:
   hood, roof, doors, fenders, bumpers, decklid. The door lines follow the seams visible on the model;
   the other cuts approximate the real panel lines;
4. keeps the original materials and textures, one GLB node per part.

Descriptions, categories, explode vectors and hinges live in `src/garage/catalog.ts`.
Check the split at `/?viewer&parts&angle=q34` (each part in its own colour) and the engine placement at
`/?viewer&powertrain&angle=side`.

## Stack

React 19 · Vite · TypeScript · Tailwind CSS v4 · Three.js · React Three Fiber · Drei ·
GSAP + ScrollTrigger · Framer Motion · glTF-Transform + meshoptimizer (build scripts).

## Structure

```
src/
├── App.tsx                 # page assembly, intro restart
├── main.tsx                # GSAP plugin registration
├── index.css               # Tailwind theme, buttons, sliders, effects
├── data/specs.ts           # ALL specs (one version) + sources
├── hooks/useInView.ts      # section visibility, mobile detection
├── components/ui/          # Nav, Loader, Footer, Section (headers, cards), Tachometer
├── three/
│   ├── SceneCanvas.tsx     # Canvas: pauses off-screen, DPR limit, tone mapping
│   ├── Studio.tsx          # dark studio built from Lightformers (no HDRI download)
│   ├── materials.ts        # shared materials + gear and spring generators
│   ├── hellcat/kit.ts      # GLB prep: baked transforms, 1:1 scale, wheel extraction
│   ├── hellcat/HellcatModel.tsx  # loading via useGLTF (GLTFLoader), lights, explode, "ghost" mode
│   ├── powertrain.ts       # access to powertrain.glb (engine, gearbox, coilovers)
│   ├── RealEngine.tsx      # Engine section: the downloaded HEMI V8, hover, explode, rev rocking
│   ├── Mechanicals.tsx     # assemblies revealed inside the body in the Exploded view
│   ├── Drivetrain3D.tsx    # torque converter, planetary gearset, driveshaft, final drive
│   ├── Chassis3D.tsx       # SLA front, multi-link rear, spring-damper physics
│   └── Exhaust3D.tsx       # headers → mufflers, gas flow pulsed by the exhaust strokes
├── sections/               # Hero, Engine, Transmission, Suspension, Exploded, Performance, Exhaust, Final
└── garage/                 # the Garage page: catalog.ts, GarageScene.tsx, Garage.tsx
scripts/split-parts.mjs     # splits the car GLB into parts
scripts/build-powertrain.mjs  # assembles powertrain.glb from models-src/
```

## What moves and how

| Section | Mechanics |
|---|---|
| **Hero** | Sticky 280vh scene. The car rolls out of the dark (wheels turn at ω = v/r) and flashes its lights. 360° turntable (pause with the button), mouse/finger camera control with inertia; scrolling flies the camera along a spline: front 3/4 → profile → rear → top. |
| **Engine** | The downloaded HEMI V8 model in 12 parts. Hover or tap a part for its description, explode the engine, hold REV: revs rise with flywheel inertia and the engine rocks on its mounts with the torque reaction. |
| **Transmission** | Real 8HP90 gear ratios (4.71 … 0.67) and a 2.62 final drive. The planetary gearset follows the Willis equation; engaged shift elements A–E are highlighted. Street/Sport/Track modes and an auto run 1→8 with correct rev drops on each shift. |
| **Suspension** | 4 independent spring-damper systems; arms, links and struts are rebuilt between their joints every frame. Scenarios: road, bump, braking, launch, cornering. Rotate with the mouse. |
| **Exploded View** | Sticky 420vh section: the car body lifts, the wheels slide out and the engine, gearbox and coilovers are revealed; scrolling back reassembles the car. |
| **Performance** | GSAP counters, metric/imperial units, interactive power and torque chart, real-time quarter-mile timer. |
| **Exhaust** | Particles leave in pulses on each cylinder’s exhaust stroke and cool along the way; throttle, blip, active valves (open: straight through, closed: through the muffler chambers). |
| **Final** | The car emerges from the dark in red rim light, light lines sweep, and RESTART EXPERIENCE scrolls back up and replays the intro. |

Mechanism animations are slowed down for clarity, and the interface says so.

## Specs and sources

One version only: **Challenger SRT Hellcat 2019–2023, standard body** (not Redeye/Widebody/Super Stock).

| Spec | Value | Source |
|---|---|---|
| Engine | 6.2 L (6166 cc) Supercharged HEMI V8 | Dodge / Stellantis |
| Power | 717 hp @ 6000 rpm | Stellantis 2019 press release, TrueCar |
| Torque | 656 lb-ft (889 N·m) @ 4800 rpm | same |
| Quarter mile | 11.2 s | dodge.com (2020 Challenger SRT Hellcat) |
| Top speed | 199 mph (320 km/h) | dodge.com |
| 0–60 mph | ≈3.6 s | independent tests (Dodge does not publish one) |
| Gearbox | Tremec 6MT (standard) / TorqueFlite 8HP90 (option) | Dodge 2022 fact sheet |
| 8HP90 ratios | 4.71 / 3.14 / 2.10 / 1.67 / 1.29 / 1.00 / 0.84 / 0.67 | Stellantis media |
| Final drive (auto) | 2.62 | Stellantis media |

The power curve on the chart is schematic, built from the official peak points.
All values live in `src/data/specs.ts`.

## The car model

File: `public/models/challenger.glb` (glTF 2.0 Binary, ~2.5 MB, ~70k triangles, embedded textures).

It is loaded with drei’s `useGLTF` (Three.js `GLTFLoader` with caching and Suspense)
and prepared once (`src/three/hellcat/kit.ts`):

- node transforms are baked into the geometry and the model is turned to face +X;
- it is scaled **uniformly** to the real length of 5.03 m, so the proportions don’t change
  (wheelbase 2.96 m, wheel centre 0.36 m high, as on the real car);
- the original materials and textures are kept; only reflections, the paint clear coat, glass and tires
  are tuned, textures get anisotropic filtering, and the lights glow from their own textures;
- the wheels are found by the tire material and split into their own groups for the explode.

The level of detail of the car body is set by the source file (70k triangles, textures up to 1024 px);
it can’t be raised without a more detailed model.

**Check every side:** open `http://localhost:5173/?viewer&angle=front`
(`side`, `rear`, `q34`, `q34r`, `top`).

**If the model fails to load**, the hero shows a message and the console has the details.
Check that the file is at `public/models/challenger.glb`, that it is a `.glb` (glTF 2.0),
and that the site runs through `npm run dev`/`npm run preview` rather than being opened by double-click.

**Licence.** The car model is under the Sketchfab Standard licence (RPMRender). Check its terms before
publishing the site: any file in `public/` can be downloaded by visitors.

## Performance

- Each 3D scene pauses while its section is off-screen.
- DPR is capped at 2; the floor reflection is turned off on mobile.
- Particles use one `Points`/`InstancedMesh` per scene, with no per-frame allocations.
- Tachometers update the DOM directly via `requestAnimationFrame`, without React re-renders.

## Engine, gearbox and suspension (powertrain.glb)

The engine section on the home page, the Exploded view and the Garage all use real 3D models
downloaded from Sketchfab (CC BY 4.0), alongside the 62 body parts of the car:

- HEMI V8 engine, 12 parts: block, heads, valve covers, intake, throttle body, headers, oil pan, timing cover, water pump
- gearbox (illustrative cutaway) and 4 coilovers

The raw downloads live in `models-src/` and are not served. Assembly, scaling, placement in the car
and compression:

```bash
npm run powertrain   # models-src/hc-*.glb -> public/models/powertrain.glb
```

Engine parts and coilovers keep the full detail of the source models; only the gearbox
(about 350k triangles) is reduced to 150k. Geometry is stored with lossless EXT_meshopt_compression.

Note: these are generic Chrysler HEMI parts. The Hellcat has a supercharger in place of this intake,
and a Tremec TR-6060 or 8HP90 gearbox; no free models of those exist.

Credits: Challenger by RPMRender; V8 Hemi and throttle body by Lame3D models; coilover by Robert Prispilović;
gearbox by avredu.
