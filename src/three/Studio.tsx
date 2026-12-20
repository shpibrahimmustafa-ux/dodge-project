import { ContactShadows, Environment, Lightformer } from '@react-three/drei'

/**
 * Тёмная студия: окружение собрано из Lightformer'ов (без загрузки HDRI из сети),
 * красные контровые полосы и мягкий верхний софтбокс.
 */
export function Studio({
  intensity = 1,
  shadowY = 0,
  shadowScale = 12,
  red = 1,
}: {
  intensity?: number
  shadowY?: number
  shadowScale?: number
  red?: number
}) {
  return (
    <>
      <ambientLight intensity={0.08 * intensity} />
      <spotLight
        position={[0, 9, 2]}
        angle={0.55}
        penumbra={1}
        intensity={90 * intensity}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0002}
      />
      <pointLight position={[-6, 1.2, -3]} color="#ff1a0a" intensity={30 * red * intensity} distance={14} />
      <pointLight position={[6, 1.0, 3]} color="#ff2410" intensity={18 * red * intensity} distance={12} />
      <Environment resolution={256} frames={1}>
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <Lightformer form="rect" intensity={2.2 * intensity} position={[0, 0, 6]} scale={[10, 2.5, 1]} />
          <Lightformer form="rect" intensity={1.2 * intensity} position={[-6, -2, 2]} rotation-y={Math.PI / 2} scale={[8, 0.6, 1]} />
          <Lightformer form="rect" intensity={1.2 * intensity} position={[6, 2, 2]} rotation-y={-Math.PI / 2} scale={[8, 0.6, 1]} />
          <Lightformer form="rect" color="#ff2a1a" intensity={3 * red * intensity} position={[0, -6, 1]} rotation-x={Math.PI / 2} scale={[14, 0.25, 1]} />
          <Lightformer form="ring" color="#ff3020" intensity={1.5 * red * intensity} position={[8, 4, -2]} scale={3} />
        </group>
      </Environment>
      <ContactShadows position={[0, shadowY, 0]} opacity={0.85} scale={shadowScale} blur={2.4} far={3} resolution={512} color="#000" />
    </>
  )
}

/**
 * Студия для автомобильного CGI: чёрная краска «читается» только отражениями,
 * поэтому окружение — это длинные софтбоксы над машиной и по бокам (дают полосы бликов
 * на капоте, крыше и боковинах) + красные контровые полосы в стиле SRT.
 */
export function CarStudio({ intensity = 1, red = 1, shadows = true }: { intensity?: number; red?: number; shadows?: boolean }) {
  return (
    <>
      <ambientLight intensity={0.05 * intensity} />
      <spotLight
        position={[1.5, 9, 3]}
        angle={0.5}
        penumbra={1}
        intensity={110 * intensity}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <pointLight position={[-6, 1.0, -4]} color="#ff1a0a" intensity={26 * red * intensity} distance={14} />
      <pointLight position={[5, 0.8, -5]} color="#ff2410" intensity={16 * red * intensity} distance={12} />
      <Environment resolution={512} frames={1}>
        <color attach="background" args={['#000']} />
        {/* верхний большой софтбокс — длинные блики на капоте и крыше */}
        <Lightformer form="rect" intensity={3.2 * intensity} position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[11, 2.2, 1]} />
        <Lightformer form="rect" intensity={1.6 * intensity} position={[0, 6, 2.6]} rotation-x={Math.PI / 2} scale={[11, 0.5, 1]} />
        <Lightformer form="rect" intensity={1.6 * intensity} position={[0, 6, -2.6]} rotation-x={Math.PI / 2} scale={[11, 0.5, 1]} />
        {/* боковые полосы на уровне поясной линии — линия блика по борту */}
        <Lightformer form="rect" intensity={2.2 * intensity} position={[0, 1.6, 7]} scale={[16, 0.35, 1]} />
        <Lightformer form="rect" intensity={2.2 * intensity} position={[0, 1.6, -7]} rotation-y={Math.PI} scale={[16, 0.35, 1]} />
        <Lightformer form="rect" intensity={0.9 * intensity} position={[0, 3.2, 7]} scale={[16, 1.2, 1]} />
        <Lightformer form="rect" intensity={0.9 * intensity} position={[0, 3.2, -7]} rotation-y={Math.PI} scale={[16, 1.2, 1]} />
        {/* передний и задний вертикальные софтбоксы */}
        <Lightformer form="rect" intensity={1.3 * intensity} position={[8, 2, 0]} rotation-y={-Math.PI / 2} scale={[5, 2.5, 1]} />
        <Lightformer form="rect" intensity={1.0 * intensity} position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[5, 2.5, 1]} />
        {/* красные контровые полосы */}
        <Lightformer form="rect" color="#ff2414" intensity={4 * red * intensity} position={[-5, 0.4, -6]} rotation-y={Math.PI / 4} scale={[10, 0.12, 1]} />
        <Lightformer form="rect" color="#ff2414" intensity={3 * red * intensity} position={[5, 0.4, -6]} rotation-y={-Math.PI / 4} scale={[10, 0.12, 1]} />
      </Environment>
      <ContactShadows position={[0, 0.002, 0]} opacity={0.9} scale={14} blur={2.2} far={2.5} resolution={1024} color="#000" />
    </>
  )
}
