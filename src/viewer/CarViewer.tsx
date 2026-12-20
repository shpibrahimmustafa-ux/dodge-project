/**
 * Служебный просмотрщик модели: /?viewer&angle=front|side|rear|q34|q34r|top
 * Нужен, чтобы быстро проверить модель со всех сторон (ориентация, масштаб, материалы).
 */
import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { HellcatModel, ModelErrorBoundary } from '../three/hellcat/HellcatModel'
import { PartsDebug } from './PartsDebug'
import { PowertrainDebug } from './PowertrainDebug'
import { SceneCanvas } from '../three/SceneCanvas'
import { CarStudio } from '../three/Studio'

const ANGLES: Record<string, [number, number, number]> = {
  front: [8.5, 0.7, 0],
  side: [0, 0.7, 9],
  rear: [-8.5, 1.1, 0],
  q34: [6, 1.6, 6],
  q34r: [-6, 1.6, -6],
  top: [0.01, 10, 0],
}

function Cam({ angle }: { angle: string }) {
  const { camera } = useThree()
  useEffect(() => {
    const p = ANGLES[angle] ?? ANGLES.q34
    camera.position.set(...p)
    camera.lookAt(0, 0.65, 0)
  }, [angle, camera])
  return null
}

export function CarViewer() {
  const params = new URLSearchParams(location.search)
  const angle = params.get('angle') ?? 'q34'
  return (
    <div className="fixed inset-0 bg-ink">
      <SceneCanvas camera={{ position: [6, 1.6, 6], fov: 32 }} alwaysOn>
        <color attach="background" args={['#0b0b0c']} />
        <CarStudio />
        <Cam angle={angle} />
        <ModelErrorBoundary>
          {params.has('powertrain') ? <PowertrainDebug /> : params.has('parts') ? <PartsDebug /> : <HellcatModel />}
        </ModelErrorBoundary>
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color="#0d0d0e" roughness={0.9} />
        </mesh>
        <gridHelper args={[12, 12, '#552222', '#222']} position-y={0.002} />
      </SceneCanvas>
      <div className="absolute left-4 top-4 font-mono text-xs text-mute">viewer · {angle}</div>
    </div>
  )
}
