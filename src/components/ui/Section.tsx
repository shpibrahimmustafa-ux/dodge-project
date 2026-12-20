import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

export function SectionHeader({
  index,
  eyebrow,
  title,
  lead,
  align = 'left',
}: {
  index: string
  eyebrow: string
  title: ReactNode
  lead?: ReactNode
  align?: 'left' | 'center'
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      className={align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl'}
    >
      <div className={`mb-5 flex items-center gap-4 ${align === 'center' ? 'justify-center' : ''}`}>
        <span className="font-mono text-xs text-mute">{index}</span>
        <span className="h-px w-10 bg-srt" />
        <span className="eyebrow">{eyebrow}</span>
      </div>
      <h2 className="font-display text-4xl font-semibold uppercase leading-[0.95] md:text-6xl xl:text-7xl">{title}</h2>
      {lead && <p className="mt-6 text-base leading-relaxed text-mute md:text-lg">{lead}</p>}
    </motion.div>
  )
}

/** Карточка-подсказка о выбранной детали */
export function InfoCard({ title, desc, hint }: { title?: string; desc?: string; hint: string }) {
  return (
    <div className="glass min-h-[112px] p-5">
      {title ? (
        <motion.div key={title} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-srt shadow-[0_0_10px_#e10600]" />
            <span className="font-display text-lg uppercase tracking-wider">{title}</span>
          </div>
          <p className="text-sm leading-relaxed text-mute">{desc}</p>
        </motion.div>
      ) : (
        <div className="flex h-full items-center gap-3 text-sm text-mute">
          <span className="inline-block h-6 w-6 rounded-full border border-white/20 text-center text-xs leading-6">i</span>
          {hint}
        </div>
      )}
    </div>
  )
}

export function Readout({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className="border-l border-line pl-4">
      <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-mute">{label}</div>
      <div className="font-display text-2xl tabular-nums md:text-3xl">
        {value}
        {unit && <span className="ml-1 text-sm text-mute">{unit}</span>}
      </div>
    </div>
  )
}
