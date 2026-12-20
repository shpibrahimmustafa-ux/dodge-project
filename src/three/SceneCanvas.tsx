import { Canvas, type CanvasProps } from '@react-three/fiber'
import { Suspense, type ReactNode } from 'react'
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three'
import { useInView } from '../hooks/useInView'

type Props = {
  children: ReactNode
  className?: string
  camera?: CanvasProps['camera']
  shadows?: boolean
  /** Принудительно рендерить, даже если вне экрана (для pinned-секций) */
  alwaysOn?: boolean
}

/**
 * Обёртка над R3F Canvas:
 *  - останавливает рендер-цикл, когда секция вне экрана (frameloop = 'never'),
 *  - ограничивает DPR для производительности,
 *  - выставляет кинематографичный tone mapping.
 */
export function SceneCanvas({ children, className, camera, shadows = true, alwaysOn }: Props) {
  const [ref, inView] = useInView<HTMLDivElement>('300px 0px')
  const active = alwaysOn || inView

  return (
    <div ref={ref} className={className ?? 'absolute inset-0'}>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        shadows={shadows ? 'percentage' : false}
        dpr={[1, 2]}
        camera={camera ?? { position: [6, 2.5, 6], fov: 35 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          gl.outputColorSpace = SRGBColorSpace
        }}
      >
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  )
}
