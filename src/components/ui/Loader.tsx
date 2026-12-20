import { useProgress } from '@react-three/drei'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

/**
 * Интро-экран. Показывает реальный прогресс загрузки 3D-модели (useProgress следит за
 * THREE.DefaultLoadingManager, через который GLTFLoader грузит challenger.glb) и исчезает,
 * только когда модель готова (минимум ~1.4 с, чтобы интро не «мигало»).
 */
export function Loader({ onDone }: { onDone: () => void }) {
  const { progress, active, loaded, total } = useProgress()
  const [shown, setShown] = useState(0)
  const [show, setShow] = useState(true)
  const start = useRef(performance.now())
  const done = useRef(false)

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const t = (performance.now() - start.current) / 1400
      const real = total > 0 ? progress : t > 0.5 ? 100 : 0 // если загрузок нет — не ждём
      const target = Math.min(real, Math.min(1, t) * 100)
      setShown((s) => s + (target - s) * Math.min(1, dt * 8))
      const ready = (real >= 100 && !active) || t > 15 // страховка: не держим экран вечно
      if (ready && t >= 1 && !done.current) {
        done.current = true
        setShown(100)
        setTimeout(() => {
          setShow(false)
          onDone()
        }, 300)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, active, total])

  const pct = Math.round(shown)
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink"
          exit={{ opacity: 0, transition: { duration: 0.9, ease: [0.7, 0, 0.3, 1] } }}
        >
          <div className="eyebrow mb-6">Ignition sequence</div>
          <div className="font-display text-6xl font-semibold tabular-nums md:text-8xl">
            {String(pct).padStart(3, '0')}
            <span className="text-srt">%</span>
          </div>
          <div className="mt-8 h-px w-64 overflow-hidden bg-line">
            <div className="h-full bg-srt" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-4 font-mono text-[11px] tracking-[0.3em] text-mute">
            {total > 0 ? `3D MODEL · ${loaded}/${total}` : `${Math.round((pct / 100) * 6200)} RPM`}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
