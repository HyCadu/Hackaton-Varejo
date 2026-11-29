import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei/core/RoundedBox.js'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { Color, Group, InstancedMesh, MathUtils, Mesh, Object3D } from 'three'
import type { Emotion, MissionId } from '../../shared/domain'

export type CharacterState = 'idle' | 'speaking' | 'listening' | 'thinking' | Emotion
export interface SceneProps { mission: MissionId; state: CharacterState; emotion: Emotion; onLost: () => void }

type Vec = [number, number, number]

function Oval({ position, size, color, rotation, children }: { position: Vec; size: Vec; color: string; rotation?: Vec; children?: ReactNode }) {
  return <mesh position={position} scale={size} rotation={rotation}>
    <sphereGeometry args={[1, 28, 18]} />
    <meshStandardMaterial color={color} roughness={0.79} />
    {children}
  </mesh>
}

const looks = {
  produto: { skin: '#bd7e5d', shadow: '#9b5742', blush: '#c87966', hair: '#261b18', accent: '#372720', jacket: '#75a389', shirt: '#dfdbc6', eyes: '#432b1c' },
  especialista: { skin: '#8a563e', shadow: '#6b3b2b', blush: '#9c5b46', hair: '#221e20', accent: '#302526', jacket: '#7584aa', shirt: '#dedbe1', eyes: '#39241d' },
  pressao: { skin: '#d29f7d', shadow: '#af7556', blush: '#d38b75', hair: '#433128', accent: '#554133', jacket: '#b59362', shirt: '#e0d9be', eyes: '#33362b' },
}

function Character({ mission, state, emotion }: { mission: MissionId; state: CharacterState; emotion: Emotion }) {
  const body = useRef<Group>(null)
  const head = useRef<Group>(null)
  const eyes = useRef<Group>(null)
  const mouth = useRef<Mesh>(null)
  const eyebrows = useRef<Group>(null)
  const colors = looks[mission]
  const woman = mission === 'produto'
  useFrame(({ clock }, delta) => {
    if (!body.current || !head.current || !eyes.current || !mouth.current || !eyebrows.current) return
    const time = clock.elapsedTime
    const talking = state === 'speaking'
    const looking = state === 'thinking'
    const listening = state === 'listening'
    const blink = (time + 0.5) % 4.4
    const speed = Math.min(1, delta * 12)
    body.current.position.y = Math.sin(time * 1.65) * .015
    head.current.rotation.x = MathUtils.lerp(head.current.rotation.x, listening ? -.06 : looking ? -.085 : talking ? .025 + Math.sin(time * 6.9) * .038 : 0, speed)
    head.current.rotation.y = MathUtils.lerp(head.current.rotation.y, looking ? .15 : talking ? Math.sin(time * 3.6) * .072 : -.025 + Math.sin(time * 1.4) * .025, speed)
    head.current.rotation.z = MathUtils.lerp(head.current.rotation.z, listening ? -.065 : emotion === 'happy' ? .06 : emotion === 'frustrated' ? -.045 : .016, speed)
    eyes.current.scale.y = blink < .14 ? Math.max(.08, Math.abs(blink - .07) / .07) : 1
    mouth.current.scale.y = MathUtils.lerp(mouth.current.scale.y, talking ? .021 + Math.abs(Math.sin(time * 19) * Math.cos(time * 9)) * .043 : emotion === 'happy' ? .030 : .012, speed)
    eyebrows.current.position.y = MathUtils.lerp(eyebrows.current.position.y, emotion === 'concerned' || looking ? .017 : emotion === 'frustrated' ? -.014 : .003, speed)
  })

  return <group ref={body}>
    <Oval position={[0, 1.14, .08]} size={[.61, .68, .335]} color={colors.jacket} />
    <Oval position={[0, 1.39, .312]} size={[.305, .46, .087]} color={colors.shirt} />
    <Oval position={[-.43, 1.27, .052]} size={[.23, .48, .25]} rotation={[.17, 0, -.25]} color={colors.jacket} />
    <Oval position={[.43, 1.27, .057]} size={[.23, .48, .25]} rotation={[.17, 0, .25]} color={colors.jacket} />
    {[-1, 1].map(sign => <group key={sign}>
      <Oval position={[sign * .25, 1.40, .335]} size={[.15, .36, .092]} color={colors.jacket} rotation={[0, 0, sign * .13]} />
      <Oval position={[sign * .28, 1.52, .403]} size={[.03, .03, .021]} color="#d2d0a3" />
      <Oval position={[sign * .42, .92, .32]} size={[.14, .29, .16]} color={colors.jacket} rotation={[.65, 0, sign * .24]} />
      <Oval position={[sign * .29, .82, .54]} size={[.135, .078, .17]} color={colors.skin} rotation={[0, sign * .2, 0]} />
    </group>)}
    <Oval position={[0, 1.67, .12]} size={[.159, .228, .161]} color={colors.shadow} />
    <group ref={head} position={[0, 2.065, .115]}>
      {woman && <Oval position={[.04, -.15, -.112]} size={[.422, .51, .34]} color={colors.hair} />}
      <Oval position={[.0, .108, -.072]} size={[.412, .401, .332]} color={colors.hair} />
      <Oval position={[0, -.014, .031]} size={[.345, .395, .296]} color={colors.skin} />
      <Oval position={[0, -.178, .072]} size={[.257, .212, .239]} color={colors.skin} />
      {[-1, 1].map(sign => <group key={sign}>
        <Oval position={[sign * .345, -.062, .015]} size={[.079, .115, .065]} color={colors.skin} rotation={[0, 0, sign * .18]} />
        <Oval position={[sign * .365, -.068, .062]} size={[.038, .062, .021]} color={colors.shadow} />
        {woman && <Oval position={[sign * .363, -.158, .075]} size={[.027, .035, .022]} color="#e6b768" />}
        <Oval position={[sign * .226, -.107, .244]} size={[.076, .038, .018]} color={colors.blush} rotation={[0, sign * .50, 0]} />
      </group>)}
      <group ref={eyes} position={[0, .051, 0]}>
        {[-1, 1].map(sign => <group key={sign} position={[sign * .133, 0, .292]} rotation={[0, sign * .19, 0]}>
          <Oval position={[0, .004, -.004]} size={[.083, .053, .035]} color={colors.shadow} />
          <Oval position={[0, 0, .01]} size={[.075, .042, .033]} color="#ece3cf" />
          <Oval position={[-.004, 0, .035]} size={[.037, .040, .021]} color={colors.eyes} />
          <Oval position={[-.003, 0, .05]} size={[.021, .025, .011]} color="#141b19" />
          <Oval position={[-.014, .014, .06]} size={[.009, .010, .005]} color="#fffaf0" />
        </group>)}
      </group>
      <group ref={eyebrows}>
        {[-1, 1].map(sign => <Oval key={sign} position={[sign * .139, .145, .284]} size={[.084, .017, .018]} rotation={[0, sign * .21, emotion === 'frustrated' ? sign * .18 : sign * -.13]} color={colors.accent} />)}
      </group>
      <Oval position={[0, -.037, .306]} size={[.049, .105, .052]} color={colors.skin} rotation={[-.32, 0, 0]} />
      <Oval position={[0, -.094, .355]} size={[.061, .042, .043]} color={colors.skin} />
      <Oval position={[0, -.213, .288]} size={[.086, .024, .027]} color={colors.blush} />
      <mesh ref={mouth} position={[0, -.208, .307]} scale={[.066, .017, .014]}>
        <sphereGeometry args={[1, 24, 12]} /><meshStandardMaterial color="#4d2524" roughness={.88} />
      </mesh>
      {woman ? <>
        <Oval position={[.148, .257, .221]} size={[.248, .124, .156]} rotation={[0, .14, -.54]} color={colors.hair} />
        <Oval position={[-.153, .254, .223]} size={[.265, .108, .146]} rotation={[0, -.05, .57]} color={colors.accent} />
        <Oval position={[-.305, .126, .13]} size={[.102, .24, .137]} rotation={[0, 0, -.25]} color={colors.hair} />
        <Oval position={[.318, .08, .105]} size={[.103, .26, .148]} rotation={[0, 0, .21]} color={colors.hair} />
        <Oval position={[-.344, -.16, .079]} size={[.094, .32, .132]} rotation={[0, 0, .12]} color={colors.hair} />
        <Oval position={[.35, -.185, .09]} size={[.089, .337, .131]} rotation={[0, 0, -.14]} color={colors.hair} />
      </> : <>
        <Oval position={[-.121, .325, .179]} size={[.275, .148, .193]} rotation={[0, -.22, .11]} color={colors.accent} />
        <Oval position={[.113, .33, .125]} size={[.244, .134, .213]} rotation={[0, .17, -.27]} color={colors.hair} />
        {mission === 'pressao' && <Oval position={[0, -.29, .239]} size={[.155, .085, .084]} color={colors.accent} />}
      </>}
    </group>
  </group>
}

const packColors = ['#a1ac86', '#7faaa1', '#648973', '#a09470', '#c7ca9a', '#718a9e', '#959d84', '#c9c2a0']
const racks = [-2.82, .0, 2.82]

function Stock() {
  const cartons = useRef<InstancedMesh>(null)
  const labels = useRef<InstancedMesh>(null)
  const products = useMemo(() => racks.flatMap((rack, bay) => [0, 1, 2, 3].flatMap(row => Array.from({ length: 10 }, (_, number) => {
    const value = (number * 11 + bay * 5 + row * 3) % 19
    const width = .126 + value % 5 * .017
    const height = .16 + value % 7 * .053
    return { x: rack - 1.1 + number * .238, y: .48 + row * .69, width, height, color: packColors[value % packColors.length] }
  }))), [])
  useLayoutEffect(() => {
    if (!cartons.current || !labels.current) return
    const transform = new Object3D()
    products.forEach(({ x, y, width, height, color }, index) => {
      transform.position.set(x, y + height / 2, -1.97)
      transform.scale.set(width, height, .24)
      transform.updateMatrix()
      cartons.current?.setMatrixAt(index, transform.matrix)
      cartons.current?.setColorAt(index, new Color(color))
      transform.position.set(x, y + height * .67, -1.847)
      transform.scale.set(width * .79, .035 + height * .21, .009)
      transform.updateMatrix()
      labels.current?.setMatrixAt(index, transform.matrix)
    })
    cartons.current.instanceMatrix.needsUpdate = true
    labels.current.instanceMatrix.needsUpdate = true
  }, [products])
  return <>
    <instancedMesh ref={cartons} args={[undefined, undefined, products.length]}>
      <boxGeometry /><meshStandardMaterial color="#e2e8d4" roughness={.82} />
    </instancedMesh>
    <instancedMesh ref={labels} args={[undefined, undefined, products.length]}>
      <boxGeometry /><meshStandardMaterial color="#bdc5a9" roughness={.92} />
    </instancedMesh>
  </>
}

function Room() {
  return <>
    <mesh position={[0, 1.75, -2.67]}>
      <boxGeometry args={[11, 4.4, .18]} /><meshStandardMaterial color="#365047" />
    </mesh>
    {racks.map(x => <group key={x} position={[x, 0, 0]}>
      <mesh position={[0, 1.55, -2.43]}>
        <boxGeometry args={[2.65, 2.8, .1]} /><meshStandardMaterial color="#263e36" />
      </mesh>
      {[0, 1, 2, 3, 4].map(row => <group key={row} position={[0, .427 + row * .69, -2.11]}>
        <mesh><boxGeometry args={[2.67, .075, .75]} /><meshStandardMaterial color="#789081" roughness={.82} /></mesh>
        <mesh position={[0, -.045, .385]}><boxGeometry args={[2.65, .026, .019]} /><meshStandardMaterial color="#b0bd9c" emissive="#7e996c" emissiveIntensity={1.1} /></mesh>
      </group>)}
      {[-1.32, 1.32].map(side => <mesh key={side} position={[side, 1.70, -2.10]}>
        <boxGeometry args={[.047, 2.65, .75]} /><meshStandardMaterial color="#526a5b" />
      </mesh>)}
    </group>)}
    <Stock />
    <mesh position={[0, 3.28, -1.825]}><boxGeometry args={[8.4, .045, .09]} /><meshStandardMaterial color="#b4d3b3" emissive="#98b99c" emissiveIntensity={2} /></mesh>
    <RoundedBox args={[12, .128, 1.7]} position={[0, .76, .89]} radius={.038} smoothness={3}>
      <meshStandardMaterial color="#9a987d" roughness={.57} />
    </RoundedBox>
    <RoundedBox args={[12, .68, .98]} position={[0, .365, 1.14]} radius={.045} smoothness={3}>
      <meshStandardMaterial color="#254a3b" roughness={.75} />
    </RoundedBox>
    <mesh position={[0, .658, 1.64]}><boxGeometry args={[12, .023, .018]} /><meshStandardMaterial color="#7fa589" /></mesh>
    <group position={[-1.65, .83, .7]} rotation={[0, -.24, 0]}>
      <RoundedBox args={[.57, .04, .30]} radius={.018} smoothness={3}><meshStandardMaterial color="#28362d" /></RoundedBox>
      <RoundedBox args={[.38, .28, .066]} position={[0, .17, -.035]} rotation={[-.24, 0, 0]} radius={.023} smoothness={3}><meshStandardMaterial color="#192922" /></RoundedBox>
      <mesh position={[0, .18, .01]} rotation={[-.24, 0, 0]}><planeGeometry args={[.30, .205]} /><meshStandardMaterial color="#425c51" emissive="#244637" emissiveIntensity={.65} /></mesh>
    </group>
    <group position={[1.58, .83, .39]} rotation={[0, .18, 0]}>
      <RoundedBox args={[.31, .09, .23]} radius={.021} smoothness={3}><meshStandardMaterial color="#3a6050" /></RoundedBox>
      <RoundedBox args={[.25, .016, .17]} position={[0, .05, 0]} radius={.006} smoothness={3}><meshStandardMaterial color="#b9c2a9" /></RoundedBox>
    </group>
  </>
}

function Camera({ onLost }: Pick<SceneProps, 'onLost'>) {
  const { camera, size, gl } = useThree()
  useLayoutEffect(() => {
    const wide = size.width / size.height
    camera.position.set(.04, 1.93, wide < 1.18 ? 5.05 : 4.8)
    camera.lookAt(0, 1.64, 0)
    camera.updateProjectionMatrix()
  }, [camera, size])
  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onLost)
    return () => canvas.removeEventListener('webglcontextlost', onLost)
  }, [gl, onLost])
  return null
}

export default function Scene({ mission, state, emotion, onLost }: SceneProps) {
  return <Canvas dpr={[1, 1.35]} gl={{ antialias: true, powerPreference: 'low-power' }}
    camera={{ fov: 36, near: .1, far: 32 }}>
    <color attach="background" args={['#263f34']} />
    <fog attach="fog" args={['#395146', 5.9, 10]} />
    <hemisphereLight args={['#c8ddc2', '#3e3b31', 1.6]} />
    <directionalLight position={[-2.5, 4, 4]} color="#fff0ce" intensity={2.25} />
    <directionalLight position={[4, 2, 1]} color="#8dbf9a" intensity={.85} />
    <pointLight position={[1.2, 3.5, -1.15]} color="#c9f9cf" intensity={9} distance={7} />
    <Room />
    <Character mission={mission} state={state} emotion={emotion} />
    <Camera onLost={onLost} />
  </Canvas>
}
