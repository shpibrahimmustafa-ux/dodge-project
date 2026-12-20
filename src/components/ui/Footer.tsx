import { MODEL } from '../../data/specs'

export function Footer() {
  return (
    <footer className="border-t border-line bg-ink px-5 py-10 md:px-10">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-4 text-xs leading-relaxed text-mute md:flex-row md:justify-between">
        <p className="max-w-3xl">
          Unofficial fan project and engineering visualisation. Not affiliated with Dodge, SRT or Stellantis; the names
          are used only to describe the car. Car model: RPMRender; engine, gearbox and coilover models: Lame3D models,
          Robert Prispilović, avredu (Sketchfab, CC BY 4.0). Some mechanism scenes are stylised schematics. Specs: {MODEL.name}{' '}
          {MODEL.years}, {MODEL.note}. Mechanism animations are slowed down for clarity.
        </p>
        <p className="font-mono uppercase tracking-widest">Built with React · Three.js · GSAP</p>
      </div>
    </footer>
  )
}
