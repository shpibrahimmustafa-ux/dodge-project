# 3D models

`challenger.glb` — Dodge Challenger SRT Hellcat Jailbreak HPE1000 by RPMRender (Sketchfab),
Sketchfab Standard licence. The source is recorded in the file itself (asset.extras).

`challenger-parts.glb` — the same car split into 62 named parts (`npm run parts`).

`powertrain.glb` — HEMI V8 engine, gearbox and coilovers assembled from separate Sketchfab models
(CC BY 4.0: Lame3D models, Robert Prispilović, avredu) by `npm run powertrain`.

To swap the car, put another glTF 2.0 Binary here under the same name.
Orientation and scale are adjusted automatically (src/three/hellcat/kit.ts);
wheels are detected by the material named `tires`, lights by the materials listed in
HEAD_MATS / TAIL_MATS in src/three/hellcat/HellcatModel.tsx.
