import { useProgress } from '@react-three/drei'
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useIsMobile } from '../hooks/useInView'
import { ModelErrorBoundary } from '../three/hellcat/HellcatModel'
import { SceneCanvas } from '../three/SceneCanvas'
import { CATEGORIES, MATERIAL_NAMES, PART_BY_ID, PARTS, type Category } from './catalog'
import { GarageScene, type GarageTargets, type PartStats } from './GarageScene'

const fmt = (m: number) => `${Math.round(m * 1000).toLocaleString('en-US')}`

function Toggle({ on, onClick, children, title }: { on?: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button className="btn-ghost whitespace-nowrap !px-3 !py-2 !text-[11px]" data-active={on} onClick={onClick} title={title}>
      {children}
    </button>
  )
}

export function Garage() {
  const mobile = useIsMobile(900)
  const { progress, active } = useProgress()
  const [stats, setStats] = useState<Map<string, PartStats>>(new Map())
  const [selected, setSelected] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [detached, setDetached] = useState<Set<string>>(new Set())
  const [isolate, setIsolate] = useState(false)
  const [xray, setXray] = useState(false)
  const [autoRotate, setAutoRotate] = useState(true)
  const [explode, setExplode] = useState(0)
  const [doors, setDoors] = useState(false)
  const [hood, setHood] = useState(false)
  const [trunk, setTrunk] = useState(false)
  const [fuel, setFuel] = useState(false)
  const [spin, setSpin] = useState(false)
  const [focusTick, setFocusTick] = useState(0)
  const [query, setQuery] = useState('')
  const [openCats, setOpenCats] = useState<Set<Category>>(new Set(['body', 'engine']))
  const [panel, setPanel] = useState(false)
  const mouse = useRef({ x: 0, y: 0 })
  const tip = useRef<HTMLDivElement>(null)

  const targets = useRef<GarageTargets>({ explode: 0, doors: false, hood: false, trunk: false, fuel: false, spin: false, detached })
  targets.current = { explode, doors, hood, trunk, fuel, spin, detached }

  const loaded = stats.size > 0
  const totalTris = useMemo(() => [...stats.values()].reduce((s, p) => s + p.tris, 0), [stats])

  const select = useCallback((id: string | null) => {
    setSelected(id)
    if (!id) setIsolate(false)
    if (id) {
      const cat = PART_BY_ID.get(id)?.cat
      if (cat) setOpenCats((s) => new Set(s).add(cat))
    }
  }, [])

  const toggleIn = (set: Set<string>, id: string) => {
    const n = new Set(set)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  }

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'Escape') select(null)
      if (e.key.toLowerCase() === 'e') setExplode((v) => (v > 0.5 ? 0 : 1))
      if (selected && (e.key.toLowerCase() === 'h')) setHidden((s) => toggleIn(s, selected))
      if (selected && (e.key.toLowerCase() === 'i')) setIsolate((v) => !v)
      if (selected && (e.key.toLowerCase() === 'd')) setDetached((s) => toggleIn(s, selected))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, select])

  // cursor tooltip
  useEffect(() => {
    const move = (e: PointerEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY }
      if (tip.current) tip.current.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  const order = PARTS.map((p) => p.id).filter((id) => stats.has(id))
  const step = (d: number) => {
    const i = selected ? order.indexOf(selected) : -1
    select(order[(i + d + order.length) % order.length])
  }

  const q = query.trim().toLowerCase()
  const meta = selected ? PART_BY_ID.get(selected) : undefined
  const st = selected ? stats.get(selected) : undefined
  const reset = () => {
    setExplode(0)
    setDoors(false)
    setHood(false)
    setTrunk(false)
    setFuel(false)
    setSpin(false)
    setXray(false)
    setHidden(new Set())
    setDetached(new Set())
    select(null)
    setFocusTick((t) => t + 1)
  }

  const list = (
    <div className="flex h-full flex-col">
      <div className="p-4 pb-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search parts…"
          className="w-full border border-line bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none placeholder:text-mute focus:border-srt"
        />
        <div className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.15em] text-mute">
          <span>{stats.size} parts</span>
          <button className="hover:text-white" onClick={() => setHidden(new Set())}>
            Show all
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {CATEGORIES.map((c) => {
          const items = PARTS.filter((p) => p.cat === c.id && stats.has(p.id) && (!q || p.name.toLowerCase().includes(q)))
          if (!items.length) return null
          const open = openCats.has(c.id) || !!q
          const hiddenCount = items.filter((p) => hidden.has(p.id)).length
          return (
            <div key={c.id} className="mb-1">
              <div className="flex items-center">
                <button
                  className="flex flex-1 items-center gap-2 px-2 py-2 text-left font-display text-sm uppercase tracking-wider hover:text-white"
                  onClick={() => setOpenCats((s) => (s.has(c.id) ? (s.delete(c.id), new Set(s)) : new Set(s).add(c.id)))}
                >
                  <span className={`text-srt transition-transform ${open ? 'rotate-90' : ''}`}>›</span>
                  {c.name}
                  <span className="font-mono text-[10px] text-mute">{items.length}</span>
                </button>
                <button
                  className="px-2 font-mono text-[10px] text-mute hover:text-white"
                  title={hiddenCount === items.length ? 'Show category' : 'Hide category'}
                  onClick={() =>
                    setHidden((s) => {
                      const n = new Set(s)
                      const all = items.every((p) => n.has(p.id))
                      items.forEach((p) => (all ? n.delete(p.id) : n.add(p.id)))
                      return n
                    })
                  }
                >
                  {hiddenCount === items.length ? '◌' : '●'}
                </button>
              </div>
              {open &&
                items.map((p) => (
                  <div
                    key={p.id}
                    className={`group flex items-center border-l-2 transition-colors ${
                      selected === p.id ? 'border-srt bg-srt/10' : hovered === p.id ? 'border-white/40 bg-white/5' : 'border-transparent'
                    }`}
                    onMouseEnter={() => setHovered(p.id)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <button
                      className={`flex-1 truncate px-3 py-1.5 text-left text-[13px] ${hidden.has(p.id) ? 'text-white/30 line-through' : 'text-white/85'}`}
                      onClick={() => {
                        select(p.id)
                        if (mobile) setPanel(false)
                      }}
                    >
                      {p.name}
                    </button>
                    <button
                      className="px-2 text-xs text-mute opacity-60 hover:text-white group-hover:opacity-100"
                      title={hidden.has(p.id) ? 'Show' : 'Hide'}
                      onClick={() => setHidden((s) => toggleIn(s, p.id))}
                    >
                      {hidden.has(p.id) ? '◌' : '◉'}
                    </button>
                  </div>
                ))}
            </div>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink text-white">
      <SceneCanvas camera={{ position: [6.4, 2.6, 6.2], fov: 35 }} alwaysOn>
        <ModelErrorBoundary>
          <GarageScene
            targets={targets}
            selected={selected}
            hovered={hovered}
            hidden={hidden}
            isolate={isolate}
            xray={xray}
            autoRotate={autoRotate}
            focusTick={focusTick}
            onHover={setHovered}
            onSelect={select}
            onStats={setStats}
            mobile={mobile}
          />
        </ModelErrorBoundary>
      </SceneCanvas>

      {/* header */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between bg-gradient-to-b from-ink/90 to-transparent px-5 py-4 md:px-8">
        <div className="pointer-events-auto">
          <a href="./" className="font-mono text-[10px] uppercase tracking-[0.25em] text-mute hover:text-white">
            ← Back to home
          </a>
          <div className="mt-1 font-display text-xl uppercase tracking-wider md:text-2xl">
            Hellcat <span className="text-srt">Garage</span>
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
            Part-by-part teardown · {stats.size} parts · {totalTris.toLocaleString('en-US')} tris
          </div>
        </div>
        {mobile && (
          <button className="btn-ghost pointer-events-auto" onClick={() => setPanel((v) => !v)}>
            Parts ({stats.size})
          </button>
        )}
      </header>

      {/* catalog */}
      {!mobile && <aside className="glass absolute bottom-24 left-5 top-28 z-10 w-[300px]">{list}</aside>}
      <AnimatePresence>
        {mobile && panel && (
          <motion.aside
            className="glass absolute inset-x-0 bottom-0 top-24 z-30"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            {list}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* part card */}
      <AnimatePresence>
        {meta && st && (
          <motion.section
            key="card"
            className={`glass absolute z-20 p-5 ${mobile ? 'inset-x-3 bottom-[76px]' : 'right-5 top-28 w-[340px]'}`}
            initial={{ opacity: 0, x: mobile ? 0 : 30, y: mobile ? 30 : 0 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: mobile ? 0 : 30, y: mobile ? 30 : 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="eyebrow mb-2">{CATEGORIES.find((c) => c.id === meta.cat)?.name}</div>
                <motion.h2 key={meta.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="font-display text-2xl uppercase leading-tight">
                  {meta.name}
                </motion.h2>
              </div>
              <button className="text-xl leading-none text-mute hover:text-white" onClick={() => select(null)} aria-label="Close">
                ×
              </button>
            </div>
            <p className={`mt-3 text-[13px] leading-relaxed text-mute ${mobile ? 'line-clamp-3' : ''}`}>{meta.desc}</p>
            <div className="mt-4 grid grid-cols-3 gap-2 border-y border-line py-3 font-mono">
              {(['Length', 'Height', 'Width'] as const).map((l, i) => (
                <div key={l}>
                  <div className="text-[9px] uppercase tracking-[0.18em] text-mute">{l}</div>
                  <div className="text-sm text-white">
                    {fmt(st.size[i])} <span className="text-[10px] text-mute">mm</span>
                  </div>
                </div>
              ))}
            </div>
            {!mobile && (
              <div className="mt-3 space-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-mute">
                <div>
                  Triangles: <span className="text-white">{st.tris.toLocaleString('en-US')}</span>
                </div>
                <div>
                  Materials:{' '}
                  <span className="normal-case tracking-normal text-white/80">
                    {[...new Set(st.materials.map((m) => MATERIAL_NAMES[m] ?? m))].join(', ')}
                  </span>
                </div>
                {meta.attach && (
                  <div>
                    Mounted on:{' '}
                    <button className="text-srt hover:underline" onClick={() => select(meta.attach!)}>
                      {PART_BY_ID.get(meta.attach)?.name}
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Toggle
                on={detached.has(meta.id)}
                onClick={() => {
                  setDetached((s) => toggleIn(s, meta.id))
                  setTimeout(() => setFocusTick((t) => t + 1), 650) // camera follows the detached part
                }}
                title="D"
              >
                {detached.has(meta.id) ? 'Put back' : 'Detach part'}
              </Toggle>
              <Toggle on={isolate} onClick={() => setIsolate((v) => !v)} title="I">
                {isolate ? 'Show all' : 'Isolate'}
              </Toggle>
              <Toggle onClick={() => setHidden((s) => toggleIn(s, meta.id))} title="H">
                {hidden.has(meta.id) ? 'Show' : 'Hide'}
              </Toggle>
              {meta.hinge && meta.hinge.kind !== 'wheel' ? (
                <Toggle
                  on={meta.hinge.kind === 'door' ? doors : meta.hinge.kind === 'hood' ? hood : meta.hinge.kind === 'trunk' ? trunk : fuel}
                  onClick={() => {
                    const k = meta.hinge!.kind
                    if (k === 'door') setDoors((v) => !v)
                    if (k === 'hood') setHood((v) => !v)
                    if (k === 'trunk') setTrunk((v) => !v)
                    if (k === 'fuel') setFuel((v) => !v)
                  }}
                >
                  Open / close
                </Toggle>
              ) : meta.hinge?.kind === 'wheel' ? (
                <Toggle on={spin} onClick={() => setSpin((v) => !v)}>
                  Spin wheels
                </Toggle>
              ) : (
                <Toggle onClick={() => setFocusTick((t) => t + 1)}>Zoom in</Toggle>
              )}
            </div>
            <div className="mt-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.15em] text-mute">
              <button className="hover:text-white" onClick={() => step(-1)}>
                ← Previous
              </button>
              <span>
                {order.indexOf(meta.id) + 1} / {order.length}
              </span>
              <button className="hover:text-white" onClick={() => step(1)}>
                Next →
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* bottom toolbar */}
      <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink via-ink/80 to-transparent px-3 pb-3 pt-6 md:px-5 md:pb-5">
        <div className="mx-auto flex max-w-[1100px] items-center gap-3 overflow-x-auto md:justify-center">
          <button
            className="btn-srt shrink-0 !px-5 !py-2.5 !text-[12px]"
            onClick={() => {
              const next = explode > 0.5 ? 0 : 1
              setExplode(next)
              targets.current.explode = next
              setSelected(null)
              setIsolate(false)
              setFocusTick((t) => t + 1)
            }}
          >
            {explode > 0.5 ? 'Assemble' : 'Explode'}
          </button>
          <div className="flex shrink-0 items-center gap-2">
            <input
              type="range"
              className="srt-range w-28 md:w-40"
              min={0}
              max={100}
              value={Math.round(explode * 100)}
              style={{ ['--fill' as string]: `${explode * 100}%` }}
              onChange={(e) => setExplode(Number(e.target.value) / 100)}
              aria-label="Explode amount"
            />
            <span className="w-9 font-mono text-[11px] text-mute">{Math.round(explode * 100)}%</span>
          </div>
          <span className="h-6 w-px shrink-0 bg-line" />
          <Toggle on={doors} onClick={() => setDoors((v) => !v)}>Doors</Toggle>
          <Toggle on={hood} onClick={() => setHood((v) => !v)}>Hood</Toggle>
          <Toggle on={trunk} onClick={() => setTrunk((v) => !v)}>Trunk</Toggle>
          <Toggle on={fuel} onClick={() => setFuel((v) => !v)}>Fuel door</Toggle>
          <Toggle on={spin} onClick={() => setSpin((v) => !v)}>Wheels</Toggle>
          <span className="h-6 w-px shrink-0 bg-line" />
          <Toggle on={xray} onClick={() => setXray((v) => !v)} title="Makes the body and glass see-through">X-ray</Toggle>
          <Toggle on={autoRotate} onClick={() => setAutoRotate((v) => !v)}>360°</Toggle>
          <Toggle onClick={reset}>Reset</Toggle>
        </div>
        {!mobile && (
          <div className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-mute/70">
            Click — select · drag — rotate · wheel — zoom · E — explode · D — detach · I — isolate · H — hide · Esc — reset
          </div>
        )}
      </div>

      {/* model credits (required by the CC BY licence) */}
      {!mobile && (
        <div className="pointer-events-none absolute bottom-1 right-3 z-10 max-w-[520px] text-right font-mono text-[8px] leading-tight text-white/25">
          Models: Challenger SRT Hellcat Jailbreak HPE1000 — RPMRender · V8 Hemi, Throttle body — Lame3D models · Coilover — R. Prispilović ·
          Gearbox — avredu (Sketchfab, CC BY 4.0)
        </div>
      )}

      {/* cursor tooltip */}
      <div
        ref={tip}
        className="pointer-events-none fixed left-0 top-0 z-40 whitespace-nowrap border-l-2 border-srt bg-black/80 px-3 py-1.5 font-display text-sm uppercase tracking-wider transition-opacity duration-150"
        style={{ opacity: hovered && !mobile ? 1 : 0 }}
      >
        {hovered ? PART_BY_ID.get(hovered)?.name : ''}
      </div>

      {/* loading */}
      <AnimatePresence>
        {!loaded && (
          <motion.div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-ink" exit={{ opacity: 0, transition: { duration: 0.8 } }}>
            <div className="eyebrow mb-4">Loading model</div>
            <div className="font-display text-6xl tabular-nums">
              {Math.round(active ? progress : 100)}
              <span className="text-srt">%</span>
            </div>
            <div className="mt-4 font-mono text-[10px] uppercase tracking-[0.25em] text-mute">challenger-parts.glb</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
