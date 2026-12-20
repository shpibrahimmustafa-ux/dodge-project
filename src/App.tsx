import { useCallback, useEffect, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Loader } from './components/ui/Loader'
import { Nav } from './components/ui/Nav'
import { Footer } from './components/ui/Footer'
import { Hero } from './sections/Hero'
import { EngineSection } from './sections/Engine'
import { TransmissionSection } from './sections/Transmission'
import { SuspensionSection } from './sections/Suspension'
import { ExplodedSection } from './sections/Exploded'
import { PerformanceSection } from './sections/Performance'
import { ExhaustSection } from './sections/Exhaust'
import { FinalSection } from './sections/Final'

export default function App() {
  const [loaded, setLoaded] = useState(false)
  /** Увеличивается при RESTART EXPERIENCE — перезапускает интро героя */
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (loaded) requestAnimationFrame(() => ScrollTrigger.refresh())
  }, [loaded])

  const restart = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => setRun((r) => r + 1), 700)
  }, [])

  return (
    <>
      <Loader onDone={() => setLoaded(true)} />
      <Nav />
      <main>
        <Hero ready={loaded} run={run} />
        <EngineSection />
        <TransmissionSection />
        <SuspensionSection />
        <ExplodedSection />
        <PerformanceSection />
        <ExhaustSection />
        <FinalSection onRestart={restart} />
      </main>
      <Footer />
    </>
  )
}
