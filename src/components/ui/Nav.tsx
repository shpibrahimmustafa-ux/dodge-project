import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { SECTIONS } from '../../data/specs'

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function Nav() {
  const [active, setActive] = useState<string>('hero')
  const [progress, setProgress] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement
      setProgress(h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight))
      // активная секция — та, что пересекает середину экрана
      const mid = window.innerHeight * 0.5
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id)
        if (!el) continue
        const r = el.getBoundingClientRect()
        if (r.top <= mid && r.bottom >= mid) {
          setActive(s.id)
          break
        }
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 bg-gradient-to-b from-ink/90 via-ink/60 to-transparent backdrop-blur-[2px]">
        <div className="absolute inset-x-0 top-0 h-[2px] origin-left bg-srt" style={{ transform: `scaleX(${progress})` }} />
        <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between px-5 md:px-10">
          <button onClick={() => scrollToId('hero')} className="group flex items-center gap-3" aria-label="Back to top">
            <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden>
              <path d="M8 44 L32 12 L56 44 L44 44 L32 28 L20 44Z" fill="#e10600" />
              <rect x="8" y="49" width="48" height="5" fill="#e10600" />
            </svg>
            <span className="font-display text-sm font-semibold tracking-[0.3em]">
              SRT <span className="text-srt">HELLCAT</span>
            </span>
          </button>

          <nav className="hidden items-center gap-1 lg:flex">
            {SECTIONS.slice(1).map((s) => (
              <button
                key={s.id}
                onClick={() => scrollToId(s.id)}
                className={`relative px-3 py-2 font-mono text-[11px] uppercase tracking-[0.18em] transition-colors ${
                  active === s.id ? 'text-white' : 'text-mute hover:text-white'
                }`}
              >
                {s.label}
                {active === s.id && (
                  <motion.span layoutId="nav-dot" className="absolute inset-x-3 -bottom-0.5 h-px bg-srt" />
                )}
              </button>
            ))}
          </nav>

          <a
            href="garage.html"
            className="hidden border border-srt/60 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-white transition-colors hover:bg-srt lg:inline-block"
          >
            Garage · 79 parts
          </a>

          <button
            className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Menu"
          >
            <span className={`h-px w-6 bg-white transition-transform ${open ? 'translate-y-[3.5px] rotate-45' : ''}`} />
            <span className={`h-px w-6 bg-white transition-transform ${open ? '-translate-y-[3.5px] -rotate-45' : ''}`} />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-40 flex flex-col justify-center gap-2 bg-ink/95 px-8 backdrop-blur-lg lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <a href="garage.html" className="mb-4 font-display text-3xl uppercase text-srt">
              Garage · part-by-part teardown →
            </a>
            {SECTIONS.map((s, i) => (
              <motion.button
                key={s.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0, transition: { delay: i * 0.04 } }}
                onClick={() => {
                  setOpen(false)
                  scrollToId(s.id)
                }}
                className="flex items-baseline gap-4 py-2 text-left"
              >
                <span className="font-mono text-xs text-srt">0{i + 1}</span>
                <span className="font-display text-3xl uppercase">{s.label}</span>
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* side section indicator */}
      <div className="fixed right-5 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-3 xl:flex">
        {SECTIONS.map((s) => (
          <button key={s.id} onClick={() => scrollToId(s.id)} className="group flex items-center justify-end gap-3" aria-label={s.label}>
            <span className="font-mono text-[10px] uppercase tracking-widest text-mute opacity-0 transition-opacity group-hover:opacity-100">
              {s.label}
            </span>
            <span className={`block h-px transition-all duration-500 ${active === s.id ? 'w-8 bg-srt' : 'w-4 bg-white/30'}`} />
          </button>
        ))}
      </div>
    </>
  )
}
