/** Проверка посадки агрегатов: /?viewer&powertrain&angle=... — кузов полупрозрачный, агрегаты внутри */
import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import { HellcatModel } from '../three/hellcat/HellcatModel'

export function PowertrainDebug() {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/powertrain.glb`)
  const obj = useMemo(() => scene.clone(true), [scene])
  return (
    <>
      <HellcatModel ghost />
      <primitive object={obj} />
    </>
  )
}
