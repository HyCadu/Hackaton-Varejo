import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei/core/RoundedBox.js'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Group, InstancedMesh, MathUtils, Mesh, Object3D } from 'three'
import type { Emotion, MissionId } from '../../shared/domain'

export type CharacterState = 'idle' | 'speaking' | 'listening' | 'thinking' | Emotion
export type PresenceState = 'at_counter' | 'leaving'

export interface SceneProps {
  mission: MissionId
  state: CharacterState
  emotion: Emotion
  presence?: PresenceState
  leaveTarget?: 'exit' | 'pharmacist'
  onLost: () => void
}

interface LookPalette {
  skin: string
  skinDeep: string
  blush: string
  lip: string
  hair: string
  hairHi: string
  jacket: string
  shirt: string
  pants: string
  shoes: string
  eyes: string
}

const looks: Record<MissionId, LookPalette> = {
  produto: {
    skin: '#c98a6b',
    skinDeep: '#a5674b',
    blush: '#cc7868',
    lip: '#9c4c49',
    hair: '#231815',
    hairHi: '#3a2822',
    jacket: '#5e8c74',
    shirt: '#f2eee4',
    pants: '#2c3a35',
    shoes: '#dfd9cc',
    eyes: '#3b2618',
  },
  especialista: {
    skin: '#8d5940',
    skinDeep: '#6d3f2b',
    blush: '#965442',
    lip: '#683832',
    hair: '#1b1819',
    hairHi: '#2e292b',
    jacket: '#4f6284',
    shirt: '#e8e6ec',
    pants: '#252b36',
    shoes: '#3a3f47',
    eyes: '#2d1c14',
  },
  pressao: {
    skin: '#d6a382',
    skinDeep: '#b37c5c',
    blush: '#cf826d',
    lip: '#8f4d45',
    hair: '#3f2e24',
    hairHi: '#594235',
    jacket: '#a88250',
    shirt: '#ebe5d5',
    pants: '#343b36',
    shoes: '#4a382b',
    eyes: '#333a2c',
  },
}

function SkinMaterial({ color }: { color: string }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={0.56}
      metalness={0.0}
      sheen={0.35}
      sheenRoughness={0.65}
      sheenColor="#ffd9c4"
      clearcoat={0.08}
      clearcoatRoughness={0.6}
    />
  )
}

function ClothMaterial({ color, roughness = 0.82 }: { color: string; roughness?: number }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={roughness}
      metalness={0.0}
      sheen={0.45}
      sheenRoughness={0.8}
      sheenColor="#ffffff"
    />
  )
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function smoothstep(x: number) {
  const t = MathUtils.clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

function Character({
  mission,
  state,
  emotion,
  presence = 'at_counter',
  leaveTarget = 'exit',
}: Omit<SceneProps, 'onLost'>) {
  const root = useRef<Group>(null)
  const hips = useRef<Group>(null)
  const spine = useRef<Group>(null)
  const head = useRef<Group>(null)
  const jaw = useRef<Group>(null)
  const mouth = useRef<Mesh>(null)
  const brows = useRef<Group>(null)
  const browL = useRef<Mesh>(null)
  const browR = useRef<Mesh>(null)
  const pupils = useRef<Group>(null)
  const lidsL = useRef<Mesh>(null)
  const lidsR = useRef<Mesh>(null)

  const shoulderL = useRef<Group>(null)
  const elbowL = useRef<Group>(null)
  const shoulderR = useRef<Group>(null)
  const elbowR = useRef<Group>(null)
  const legL = useRef<Group>(null)
  const kneeL = useRef<Group>(null)
  const legR = useRef<Group>(null)
  const kneeR = useRef<Group>(null)

  // Controle de chegada (0 -> 1) e saída (0 -> 1)
  const enterProgress = useRef(prefersReducedMotion() ? 1 : 0)
  const exitProgress = useRef(0)
  const walkCycle = useRef(0)
  const saccade = useRef({ x: 0, y: 0, nextAt: 1.5 })

  useEffect(() => {
    enterProgress.current = prefersReducedMotion() ? 1 : 0
    exitProgress.current = 0
    walkCycle.current = 0
  }, [mission])

  const palette = looks[mission]
  const isWoman = mission === 'produto'
  const hasGlasses = mission === 'especialista'
  const hasBeard = mission === 'pressao'

  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const time = clock.elapsedTime
    const damp = Math.min(1, delta * 10)

    if (
      !root.current || !hips.current || !spine.current || !head.current ||
      !mouth.current || !brows.current || !browL.current || !browR.current ||
      !pupils.current || !lidsL.current || !lidsR.current ||
      !shoulderL.current || !elbowL.current || !shoulderR.current || !elbowR.current ||
      !legL.current || !kneeL.current || !legR.current || !kneeR.current
    ) return

    const reduced = prefersReducedMotion()
    if (presence === 'leaving' && !reduced) {
      exitProgress.current = Math.min(1, exitProgress.current + delta * 0.42)
    } else if (presence !== 'leaving') {
      exitProgress.current = Math.max(0, exitProgress.current - delta * 0.8)
      if (enterProgress.current < 1) {
        enterProgress.current = Math.min(1, enterProgress.current + delta * 0.52)
      }
    }

    const enterT = smoothstep(enterProgress.current)
    const exitT = smoothstep(exitProgress.current)
    const isEntering = enterProgress.current < 0.995
    const isLeaving = exitProgress.current > 0.005
    const walking = isEntering || (isLeaving && exitProgress.current < 0.98)

    // Trajetória de chegada (porta ao fundo à direita -> balcão central)
    const startX = 2.05
    const startZ = -1.45
    const counterX = 0
    const counterZ = 0.14

    let posX = MathUtils.lerp(startX, counterX, enterT)
    let posZ = MathUtils.lerp(startZ, counterZ, enterT) - Math.sin(enterT * Math.PI) * 0.18
    let targetYaw = isEntering ? MathUtils.lerp(-0.62, 0, smoothstep((enterProgress.current - 0.35) / 0.65)) : 0

    // Trajetória de saída (balcão -> consultório farmacêutico à esquerda ou porta de saída à direita)
    if (isLeaving) {
      const dir = leaveTarget === 'pharmacist' ? -1 : 1
      const endX = dir * 2.35
      const endZ = leaveTarget === 'pharmacist' ? -1.15 : -1.55
      // Nos primeiros 22% gira o corpo e acena brevemente antes de dar os passos
      const walkOutT = smoothstep((exitProgress.current - 0.18) / 0.82)
      posX = MathUtils.lerp(counterX, endX, walkOutT)
      posZ = MathUtils.lerp(counterZ, endZ, walkOutT)
      targetYaw = MathUtils.lerp(0, dir * 2.25, smoothstep(exitProgress.current / 0.32))
    }

    // Ciclo de passos realista quando caminhando
    const strideWeight = walking ? (isEntering ? 1 - Math.pow(enterT, 4) : Math.sin(Math.min(1, exitProgress.current * 1.15) * Math.PI)) : 0
    if (walking) walkCycle.current += delta * 6.8
    const stepSin = Math.sin(walkCycle.current)
    const stepCos = Math.cos(walkCycle.current)
    const walkBob = Math.abs(stepCos) * 0.038 * strideWeight
    const idleBreath = Math.sin(time * 1.7) * 0.008 * (1 - strideWeight)
    const weightShift = Math.sin(time * 0.75) * 0.022 * (1 - strideWeight)

    root.current.position.set(posX + weightShift, walkBob, posZ)
    root.current.rotation.y = MathUtils.lerp(root.current.rotation.y, targetYaw, Math.min(1, delta * 8))

    // Pernas e joelhos articulados
    legL.current.rotation.x = MathUtils.lerp(legL.current.rotation.x, stepSin * 0.48 * strideWeight, damp)
    legR.current.rotation.x = MathUtils.lerp(legR.current.rotation.x, -stepSin * 0.48 * strideWeight, damp)
    kneeL.current.rotation.x = MathUtils.lerp(kneeL.current.rotation.x, Math.max(0, -stepCos) * 0.55 * strideWeight, damp)
    kneeR.current.rotation.x = MathUtils.lerp(kneeR.current.rotation.x, Math.max(0, stepCos) * 0.55 * strideWeight, damp)
    hips.current.rotation.z = MathUtils.lerp(hips.current.rotation.z, stepSin * 0.035 * strideWeight + weightShift * 0.5, damp)

    const talking = state === 'speaking' && !walking
    const thinking = state === 'thinking' && !walking
    const listening = state === 'listening' && !walking

    // Tronco: inclinação atenta ao ouvir, leve balanço ao falar
    const targetSpineX = walking
      ? 0.04 * strideWeight
      : listening
        ? 0.055
        : thinking
          ? -0.025
          : talking
            ? 0.03 + Math.sin(time * 3.1) * 0.018
            : 0.015
    const targetSpineY = walking
      ? -stepSin * 0.06 * strideWeight
      : talking
        ? Math.sin(time * 1.9) * 0.055
        : Math.sin(time * 0.8) * 0.02
    spine.current.position.y = 0.94 + idleBreath
    spine.current.rotation.x = MathUtils.lerp(spine.current.rotation.x, targetSpineX, damp)
    spine.current.rotation.y = MathUtils.lerp(spine.current.rotation.y, targetSpineY, damp)
    spine.current.rotation.z = MathUtils.lerp(spine.current.rotation.z, listening ? -0.02 : 0, damp)

    // Cabeça: aceno de despedida ao sair, escuta empática, fala viva
    const goodbyeNod = isLeaving && exitProgress.current < 0.25 ? Math.sin(exitProgress.current * Math.PI * 8) * 0.09 : 0
    const headX = goodbyeNod + (talking
      ? 0.02 + Math.sin(time * 6.2) * 0.032
      : listening
        ? 0.045 + Math.sin(time * 2.2) * 0.012
        : thinking
          ? -0.07
          : Math.sin(time * 1.2) * 0.01)
    const headY = talking
      ? Math.sin(time * 2.7) * 0.085
      : thinking
        ? 0.16
        : Math.sin(time * 0.95) * 0.035
    const headZ = listening
      ? -0.055
      : emotion === 'happy'
        ? 0.04
        : emotion === 'frustrated'
          ? -0.035
          : 0.01
    head.current.rotation.x = MathUtils.lerp(head.current.rotation.x, headX * (1 - strideWeight * 0.6), damp)
    head.current.rotation.y = MathUtils.lerp(head.current.rotation.y, headY * (1 - strideWeight * 0.7), damp)
    head.current.rotation.z = MathUtils.lerp(head.current.rotation.z, headZ * (1 - strideWeight * 0.7), damp)

    // Braços: balanço natural ao caminhar × apoio no balcão e gesticulação brasileira ao falar
    if (walking) {
      shoulderL.current.rotation.set(-stepSin * 0.38 * strideWeight, 0, 0.08)
      elbowL.current.rotation.set(-0.22 - Math.max(0, -stepSin) * 0.25 * strideWeight, 0, 0)
      shoulderR.current.rotation.set(stepSin * 0.38 * strideWeight, 0, -0.08)
      elbowR.current.rotation.set(-0.22 - Math.max(0, stepSin) * 0.25 * strideWeight, 0, 0)
    } else {
      const gestureA = Math.sin(time * 4.4) * 0.14 + Math.cos(time * 2.3) * 0.08
      const gestureB = Math.cos(time * 3.8) * 0.12
      const lShX = talking ? -0.52 + gestureA : thinking ? -0.35 : -0.32
      const lElX = talking ? -0.92 + gestureB : -0.78
      const lShZ = talking ? 0.16 + Math.sin(time * 3.1) * 0.06 : 0.11

      const rShX = thinking
        ? -0.95
        : talking
          ? -0.58 - gestureB
          : emotion === 'frustrated' && mission === 'pressao'
            ? -0.62
            : -0.36
      const rElX = thinking
        ? -1.28
        : talking
          ? -0.96 + gestureA * 0.7
          : -0.82
      const rShZ = thinking ? -0.22 : talking ? -0.18 - Math.cos(time * 2.9) * 0.06 : -0.12

      shoulderL.current.rotation.x = MathUtils.lerp(shoulderL.current.rotation.x, lShX, damp)
      shoulderL.current.rotation.z = MathUtils.lerp(shoulderL.current.rotation.z, lShZ, damp)
      elbowL.current.rotation.x = MathUtils.lerp(elbowL.current.rotation.x, lElX, damp)
      elbowL.current.rotation.y = MathUtils.lerp(elbowL.current.rotation.y, talking ? 0.28 : 0.12, damp)

      shoulderR.current.rotation.x = MathUtils.lerp(shoulderR.current.rotation.x, rShX, damp)
      shoulderR.current.rotation.z = MathUtils.lerp(shoulderR.current.rotation.z, rShZ, damp)
      elbowR.current.rotation.x = MathUtils.lerp(elbowR.current.rotation.x, rElX, damp)
      elbowR.current.rotation.y = MathUtils.lerp(elbowR.current.rotation.y, thinking ? -0.45 : talking ? -0.28 : -0.14, damp)
    }

    // Saccades oculares (micro-movimentos naturais do olhar) + piscada suave das pálpebras
    if (time >= saccade.current.nextAt) {
      saccade.current = {
        x: thinking ? 0.014 : (Math.sin(time * 7.3) * 0.008),
        y: thinking ? 0.01 : (Math.cos(time * 5.1) * 0.005),
        nextAt: time + 1.4 + ((time * 13) % 1.8),
      }
    }
    pupils.current.position.x = MathUtils.lerp(pupils.current.position.x, saccade.current.x, damp)
    pupils.current.position.y = MathUtils.lerp(pupils.current.position.y, saccade.current.y, damp)

    const blinkPhase = (time + 0.7) % 4.1
    const blinkClose = blinkPhase < 0.15 ? Math.sin((blinkPhase / 0.15) * Math.PI) : 0
    const emotionSquint = emotion === 'happy' ? 0.18 : emotion === 'frustrated' ? 0.22 : 0
    const lidScale = Math.max(0.08, Math.min(1, blinkClose + emotionSquint * (1 - blinkClose)))
    lidsL.current.scale.y = lidScale
    lidsR.current.scale.y = lidScale

    // Sobrancelhas expressivas
    const browY = emotion === 'concerned' || thinking ? 0.016 : emotion === 'frustrated' ? -0.012 : emotion === 'happy' ? 0.009 : 0
    const browTilt = emotion === 'frustrated' ? 0.22 : emotion === 'concerned' ? -0.16 : -0.04
    brows.current.position.y = MathUtils.lerp(brows.current.position.y, browY, damp)
    browL.current.rotation.z = MathUtils.lerp(browL.current.rotation.z, -browTilt, damp)
    browR.current.rotation.z = MathUtils.lerp(browR.current.rotation.z, browTilt, damp)

    // Visemas de fala (abertura vertical + variação de largura para vogais naturais)
    const syllable = Math.abs(Math.sin(time * 14.5) * Math.cos(time * 6.3))
    const openAmount = talking ? 0.012 + syllable * 0.032 : emotion === 'happy' ? 0.014 : 0.007
    const widthAmount = talking ? 0.046 + Math.sin(time * 9.2) * 0.01 : emotion === 'happy' ? 0.058 : 0.044
    mouth.current.scale.set(
      MathUtils.lerp(mouth.current.scale.x, widthAmount, damp * 1.4),
      MathUtils.lerp(mouth.current.scale.y, openAmount, damp * 1.6),
      0.018,
    )
    if (jaw.current) {
      jaw.current.position.y = MathUtils.lerp(jaw.current.position.y, talking ? -syllable * 0.014 : 0, damp * 1.5)
    }
  })

  return (
    <group ref={root} position={[0, 0, 0.14]}>
      {/* Quadril e pernas (visíveis na caminhada de chegada e saída) */}
      <group ref={hips} position={[0, 0.92, 0]}>
        <mesh castShadow position={[0, 0.02, 0]}>
          <capsuleGeometry args={[0.17, 0.12, 8, 16]} />
          <ClothMaterial color={palette.pants} />
        </mesh>

        {/* Perna esquerda */}
        <group ref={legL} position={[-0.105, -0.04, 0]}>
          <mesh castShadow position={[0, -0.2, 0]}>
            <capsuleGeometry args={[0.078, 0.3, 8, 14]} />
            <ClothMaterial color={palette.pants} />
          </mesh>
          <group ref={kneeL} position={[0, -0.4, 0]}>
            <mesh castShadow position={[0, -0.2, 0]}>
              <capsuleGeometry args={[0.064, 0.3, 8, 14]} />
              <ClothMaterial color={palette.pants} />
            </mesh>
            <RoundedBox castShadow args={[0.11, 0.075, 0.22]} position={[0, -0.41, 0.04]} radius={0.03} smoothness={3}>
              <ClothMaterial color={palette.shoes} roughness={0.65} />
            </RoundedBox>
          </group>
        </group>

        {/* Perna direita */}
        <group ref={legR} position={[0.105, -0.04, 0]}>
          <mesh castShadow position={[0, -0.2, 0]}>
            <capsuleGeometry args={[0.078, 0.3, 8, 14]} />
            <ClothMaterial color={palette.pants} />
          </mesh>
          <group ref={kneeR} position={[0, -0.4, 0]}>
            <mesh castShadow position={[0, -0.2, 0]}>
              <capsuleGeometry args={[0.064, 0.3, 8, 14]} />
              <ClothMaterial color={palette.pants} />
            </mesh>
            <RoundedBox castShadow args={[0.11, 0.075, 0.22]} position={[0, -0.41, 0.04]} radius={0.03} smoothness={3}>
              <ClothMaterial color={palette.shoes} roughness={0.65} />
            </RoundedBox>
          </group>
        </group>
      </group>

      {/* Tronco, casaco estruturado, braços articulados e cabeça */}
      <group ref={spine} position={[0, 0.94, 0]}>
        {/* Camisa interna */}
        <mesh castShadow position={[0, 0.34, 0.01]} scale={[1.05, 1, 0.76]}>
          <cylinderGeometry args={[0.19, 0.165, 0.56, 22]} />
          <ClothMaterial color={palette.shirt} roughness={0.78} />
        </mesh>

        {/* Jaqueta / blazer estruturado */}
        <mesh castShadow position={[0, 0.34, -0.005]} scale={[1.14, 1, 0.82]}>
          <cylinderGeometry args={[0.215, 0.185, 0.58, 24, 1, true, Math.PI * 0.16, Math.PI * 1.68]} />
          <ClothMaterial color={palette.jacket} roughness={0.74} />
        </mesh>

        {/* Ombros suaves conectados */}
        <mesh castShadow position={[0, 0.58, 0]} scale={[1.45, 0.52, 0.82]}>
          <sphereGeometry args={[0.185, 22, 16]} />
          <ClothMaterial color={palette.jacket} roughness={0.74} />
        </mesh>

        {/* Lapelas frontais do casaco */}
        {[-1, 1].map(sign => (
          <RoundedBox
            key={sign}
            castShadow
            args={[0.085, 0.48, 0.045]}
            position={[sign * 0.105, 0.36, 0.145]}
            rotation={[0, sign * 0.18, sign * -0.06]}
            radius={0.018}
            smoothness={3}
          >
            <ClothMaterial color={palette.jacket} roughness={0.7} />
          </RoundedBox>
        ))}

        {/* Gola e pescoço anatômico */}
        <mesh castShadow position={[0, 0.69, 0.01]}>
          <cylinderGeometry args={[0.068, 0.078, 0.16, 18]} />
          <SkinMaterial color={palette.skin} />
        </mesh>

        {/* Braço esquerdo articulado */}
        <group ref={shoulderL} position={[-0.255, 0.56, 0]}>
          <mesh castShadow position={[0, -0.13, 0]}>
            <capsuleGeometry args={[0.062, 0.2, 8, 14]} />
            <ClothMaterial color={palette.jacket} roughness={0.74} />
          </mesh>
          <group ref={elbowL} position={[0, -0.26, 0]}>
            <mesh castShadow position={[0, -0.12, 0]}>
              <capsuleGeometry args={[0.052, 0.19, 8, 14]} />
              <ClothMaterial color={palette.jacket} roughness={0.74} />
            </mesh>
            {/* Punho + mão */}
            <group position={[0, -0.26, 0.01]}>
              <mesh castShadow scale={[0.85, 1.05, 0.62]}>
                <sphereGeometry args={[0.052, 16, 12]} />
                <SkinMaterial color={palette.skin} />
              </mesh>
              <mesh position={[0.032, 0.01, 0.02]} rotation={[0, 0, -0.5]}>
                <capsuleGeometry args={[0.014, 0.028, 6, 8]} />
                <SkinMaterial color={palette.skin} />
              </mesh>
              {/* Relógio de pulso para João (missão pressão) */}
              {mission === 'pressao' && (
                <mesh position={[0, 0.055, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.048, 0.01, 8, 18]} />
                  <meshStandardMaterial color="#3b2c20" metalness={0.4} roughness={0.4} />
                </mesh>
              )}
            </group>
          </group>
        </group>

        {/* Braço direito articulado (segura caixinha de referência na missão produto) */}
        <group ref={shoulderR} position={[0.255, 0.56, 0]}>
          <mesh castShadow position={[0, -0.13, 0]}>
            <capsuleGeometry args={[0.062, 0.2, 8, 14]} />
            <ClothMaterial color={palette.jacket} roughness={0.74} />
          </mesh>
          <group ref={elbowR} position={[0, -0.26, 0]}>
            <mesh castShadow position={[0, -0.12, 0]}>
              <capsuleGeometry args={[0.052, 0.19, 8, 14]} />
              <ClothMaterial color={palette.jacket} roughness={0.74} />
            </mesh>
            <group position={[0, -0.26, 0.01]}>
              <mesh castShadow scale={[0.85, 1.05, 0.62]}>
                <sphereGeometry args={[0.052, 16, 12]} />
                <SkinMaterial color={palette.skin} />
              </mesh>
              <mesh position={[-0.032, 0.01, 0.02]} rotation={[0, 0, 0.5]}>
                <capsuleGeometry args={[0.014, 0.028, 6, 8]} />
                <SkinMaterial color={palette.skin} />
              </mesh>
              {mission === 'produto' && (
                <RoundedBox args={[0.095, 0.062, 0.042]} position={[-0.02, -0.02, 0.045]} rotation={[0.2, 0.3, 0]} radius={0.008} smoothness={2}>
                  <meshStandardMaterial color="#e8efe2" roughness={0.5} />
                </RoundedBox>
              )}
            </group>
          </group>
        </group>

        {/* Cabeça esculpida e expressiva */}
        <group ref={head} position={[0, 0.88, 0.02]}>
          {/* Crânio + face superior suave */}
          <mesh castShadow position={[0, 0.03, 0]} scale={[0.88, 1.02, 0.92]}>
            <sphereGeometry args={[0.205, 32, 24]} />
            <SkinMaterial color={palette.skin} />
          </mesh>

          {/* Mandíbula / queixo articulado sutilmente na fala */}
          <group ref={jaw}>
            <mesh castShadow position={[0, -0.075, 0.022]} scale={[0.76, 0.68, 0.78]}>
              <sphereGeometry args={[0.18, 26, 18]} />
              <SkinMaterial color={palette.skin} />
            </mesh>
            {hasBeard && (
              <mesh position={[0, -0.092, 0.036]} scale={[0.77, 0.56, 0.79]}>
                <sphereGeometry args={[0.182, 24, 16]} />
                <ClothMaterial color={palette.hair} roughness={0.92} />
              </mesh>
            )}
          </group>

          {/* Orelhas e brincos */}
          {[-1, 1].map(sign => (
            <group key={sign} position={[sign * 0.182, -0.01, -0.005]} rotation={[0, sign * -0.18, sign * 0.08]}>
              <mesh scale={[0.38, 0.68, 0.32]}>
                <sphereGeometry args={[0.068, 14, 12]} />
                <SkinMaterial color={palette.skinDeep} />
              </mesh>
              {isWoman && (
                <mesh position={[sign * 0.006, -0.048, 0.008]} rotation={[0, Math.PI / 2, 0]}>
                  <torusGeometry args={[0.016, 0.0035, 8, 16]} />
                  <meshStandardMaterial color="#e5be6b" metalness={0.75} roughness={0.25} />
                </mesh>
              )}
            </group>
          ))}

          {/* Maçãs do rosto suaves */}
          {[-1, 1].map(sign => (
            <mesh key={sign} position={[sign * 0.105, -0.032, 0.158]} rotation={[0, sign * 0.42, 0]} scale={[1.2, 0.65, 0.3]}>
              <sphereGeometry args={[0.036, 12, 10]} />
              <meshStandardMaterial color={palette.blush} transparent opacity={0.32} roughness={0.9} />
            </mesh>
          ))}

          {/* Olhos realistas com córnea brilhante, íris, pupila e pálpebras superiores */}
          {[-1, 1].map(sign => (
            <group key={sign} position={[sign * 0.068, 0.028, 0.168]} rotation={[0, sign * 0.14, 0]}>
              {/* Esclera */}
              <mesh scale={[1.18, 0.88, 0.58]}>
                <sphereGeometry args={[0.032, 20, 16]} />
                <meshPhysicalMaterial color="#f7f4ec" roughness={0.14} clearcoat={1} clearcoatRoughness={0.08} />
              </mesh>
              {/* Pálpebra superior que desce na piscada */}
              <mesh
                ref={sign < 0 ? lidsL : lidsR}
                position={[0, 0.016, 0.006]}
                scale={[1.24, 0.1, 0.66]}
              >
                <sphereGeometry args={[0.033, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
                <SkinMaterial color={palette.skinDeep} />
              </mesh>
            </group>
          ))}

          {/* Grupo de íris/pupilas com micro-saccades */}
          <group ref={pupils}>
            {[-1, 1].map(sign => (
              <group key={sign} position={[sign * 0.068, 0.028, 0.184]} rotation={[0, sign * 0.14, 0]}>
                <mesh scale={[1, 1.05, 0.35]}>
                  <sphereGeometry args={[0.017, 18, 14]} />
                  <meshPhysicalMaterial color={palette.eyes} roughness={0.2} clearcoat={1} />
                </mesh>
                <mesh position={[0, 0, 0.005]} scale={[1, 1.05, 0.25]}>
                  <sphereGeometry args={[0.009, 14, 12]} />
                  <meshBasicMaterial color="#101413" />
                </mesh>
                <mesh position={[-0.005, 0.006, 0.008]}>
                  <sphereGeometry args={[0.0036, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
          </group>

          {/* Óculos elegantes para Rafael (missão especialista) */}
          {hasGlasses && (
            <group position={[0, 0.028, 0.192]}>
              {[-1, 1].map(sign => (
                <mesh key={sign} position={[sign * 0.068, 0, 0]}>
                  <torusGeometry args={[0.04, 0.0038, 10, 26]} />
                  <meshStandardMaterial color="#232830" metalness={0.55} roughness={0.32} />
                </mesh>
              ))}
              <mesh position={[0, 0.006, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.0032, 0.0032, 0.056, 8]} />
                <meshStandardMaterial color="#232830" metalness={0.55} roughness={0.32} />
              </mesh>
            </group>
          )}

          {/* Sobrancelhas esculpidas */}
          <group ref={brows}>
            <mesh ref={browL} position={[-0.068, 0.074, 0.174]} rotation={[0, -0.16, -0.05]}>
              <capsuleGeometry args={[0.0075, 0.044, 6, 10]} />
              <ClothMaterial color={palette.hair} roughness={0.85} />
            </mesh>
            <mesh ref={browR} position={[0.068, 0.074, 0.174]} rotation={[0, 0.16, 0.05]}>
              <capsuleGeometry args={[0.0075, 0.044, 6, 10]} />
              <ClothMaterial color={palette.hair} roughness={0.85} />
            </mesh>
          </group>

          {/* Nariz anatômico */}
          <group position={[0, -0.008, 0.188]}>
            <mesh position={[0, 0.016, -0.004]} rotation={[-0.28, 0, 0]}>
              <capsuleGeometry args={[0.013, 0.036, 8, 12]} />
              <SkinMaterial color={palette.skin} />
            </mesh>
            <mesh position={[0, -0.01, 0.008]} scale={[1.18, 0.85, 0.95]}>
              <sphereGeometry args={[0.019, 14, 12]} />
              <SkinMaterial color={palette.skin} />
            </mesh>
          </group>

          {/* Lábios e cavidade da boca com dentes superiores sutis */}
          <mesh position={[0, -0.072, 0.174]} scale={[0.052, 0.016, 0.016]}>
            <sphereGeometry args={[1, 18, 12]} />
            <meshPhysicalMaterial color={palette.lip} roughness={0.48} clearcoat={0.25} />
          </mesh>
          <mesh ref={mouth} position={[0, -0.074, 0.181]} scale={[0.044, 0.008, 0.018]}>
            <sphereGeometry args={[1, 20, 14]} />
            <meshStandardMaterial color="#3b191b" roughness={0.9} />
          </mesh>

          {/* Cabelo volumétrico por personagem */}
          {isWoman ? (
            <group>
              {/* Topo e volume traseiro longo em camadas */}
              <mesh castShadow position={[0, 0.068, -0.022]} scale={[0.96, 0.96, 0.98]}>
                <sphereGeometry args={[0.212, 28, 22]} />
                <ClothMaterial color={palette.hair} roughness={0.68} />
              </mesh>
              <mesh castShadow position={[0, -0.08, -0.075]} scale={[1.05, 1.25, 0.78]}>
                <capsuleGeometry args={[0.165, 0.18, 10, 18]} />
                <ClothMaterial color={palette.hair} roughness={0.72} />
              </mesh>
              {/* Franja lateral fluida e mechas que emolduram o rosto */}
              <mesh position={[-0.075, 0.145, 0.115]} rotation={[0.25, -0.18, 0.48]} scale={[1.25, 0.48, 0.7]}>
                <sphereGeometry args={[0.115, 18, 14]} />
                <ClothMaterial color={palette.hairHi} roughness={0.64} />
              </mesh>
              <mesh position={[0.085, 0.148, 0.105]} rotation={[0.22, 0.18, -0.44]} scale={[1.18, 0.46, 0.68]}>
                <sphereGeometry args={[0.11, 18, 14]} />
                <ClothMaterial color={palette.hair} roughness={0.66} />
              </mesh>
              {[-1, 1].map(sign => (
                <mesh key={sign} castShadow position={[sign * 0.178, -0.065, 0.035]} rotation={[0.08, 0, sign * -0.08]}>
                  <capsuleGeometry args={[0.048, 0.22, 8, 14]} />
                  <ClothMaterial color={palette.hair} roughness={0.7} />
                </mesh>
              ))}
            </group>
          ) : (
            <group>
              {/* Corte masculino estruturado com topo texturizado e laterais baixas */}
              <mesh castShadow position={[0, 0.085, -0.018]} scale={[0.92, 0.86, 0.95]}>
                <sphereGeometry args={[0.208, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
                <ClothMaterial color={palette.hair} roughness={0.76} />
              </mesh>
              <mesh castShadow position={[-0.02, 0.185, 0.065]} rotation={[-0.18, 0.12, 0.14]} scale={[1.25, 0.52, 0.95]}>
                <sphereGeometry args={[0.12, 18, 14]} />
                <ClothMaterial color={palette.hairHi} roughness={0.72} />
              </mesh>
              {hasBeard && (
                <mesh position={[0, -0.056, 0.176]} rotation={[0, 0, Math.PI / 2]}>
                  <capsuleGeometry args={[0.0085, 0.048, 6, 10]} />
                  <ClothMaterial color={palette.hair} roughness={0.88} />
                </mesh>
              )}
            </group>
          )}
        </group>
      </group>
    </group>
  )
}

const packColors = ['#b8c4a0', '#8ab3a8', '#6b9079', '#c2b38c', '#d4d7b2', '#7a93a6', '#9ca68c', '#dfd6b8']
const racks = [-2.55, 0, 2.55]

function Stock() {
  const cartons = useRef<InstancedMesh>(null)
  const labels = useRef<InstancedMesh>(null)
  const products = useMemo(() => racks.slice(0, 2).flatMap((rack, bay) => [0, 1, 2, 3].flatMap(row => Array.from({ length: 9 }, (_, number) => {
    const value = (number * 11 + bay * 5 + row * 3) % 19
    const width = 0.12 + (value % 5) * 0.016
    const height = 0.155 + (value % 6) * 0.046
    return { x: rack - 0.96 + number * 0.24, y: 0.52 + row * 0.64, width, height, color: packColors[value % packColors.length] }
  }))), [])

  useLayoutEffect(() => {
    if (!cartons.current || !labels.current) return
    const transform = new Object3D()
    products.forEach(({ x, y, width, height, color }, index) => {
      transform.position.set(x, y + height / 2, -2.08)
      transform.scale.set(width, height, 0.2)
      transform.updateMatrix()
      cartons.current?.setMatrixAt(index, transform.matrix)
      cartons.current?.setColorAt(index, new Color(color))
      transform.position.set(x, y + height * 0.64, -1.975)
      transform.scale.set(width * 0.76, 0.032 + height * 0.2, 0.008)
      transform.updateMatrix()
      labels.current?.setMatrixAt(index, transform.matrix)
    })
    cartons.current.instanceMatrix.needsUpdate = true
    if (cartons.current.instanceColor) cartons.current.instanceColor.needsUpdate = true
    labels.current.instanceMatrix.needsUpdate = true
  }, [products])

  return (
    <>
      <instancedMesh ref={cartons} args={[undefined, undefined, products.length]}>
        <boxGeometry />
        <meshStandardMaterial color="#e8ede0" roughness={0.72} />
      </instancedMesh>
      <instancedMesh ref={labels} args={[undefined, undefined, products.length]}>
        <boxGeometry />
        <meshStandardMaterial color="#ffffff" roughness={0.85} />
      </instancedMesh>
    </>
  )
}

function Room() {
  return (
    <>
      {/* Piso de granilite/cimento queimado claro que recebe sombra dos passos */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.4]}>
        <planeGeometry args={[14, 9]} />
        <meshStandardMaterial color="#8f9486" roughness={0.86} />
      </mesh>

      {/* Parede de fundo verde-floresta arquitetônica */}
      <mesh position={[-1.1, 1.9, -2.62]}>
        <boxGeometry args={[8.6, 4.4, 0.16]} />
        <meshStandardMaterial color="#2a4439" roughness={0.88} />
      </mesh>

      {/* Entrada envidraçada iluminada à direita (de onde o cliente chega e por onde sai) */}
      <group position={[2.65, 1.55, -2.55]}>
        <mesh>
          <boxGeometry args={[2.1, 3.2, 0.08]} />
          <meshPhysicalMaterial color="#d8ebd9" emissive="#a8cfaf" emissiveIntensity={0.55} roughness={0.2} transmission={0.25} />
        </mesh>
        {[-1.02, 0, 1.02].map(x => (
          <mesh key={x} position={[x, 0, 0.05]}>
            <boxGeometry args={[0.06, 3.25, 0.1]} />
            <meshStandardMaterial color="#1d3329" roughness={0.6} />
          </mesh>
        ))}
        <mesh position={[0, 1.58, 0.05]}>
          <boxGeometry args={[2.16, 0.08, 0.12]} />
          <meshStandardMaterial color="#1d3329" roughness={0.6} />
        </mesh>
      </group>

      {/* Estantes de madeira clara com fitas de LED quentes */}
      {racks.slice(0, 2).map(x => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 1.58, -2.42]}>
            <boxGeometry args={[2.35, 2.75, 0.08]} />
            <meshStandardMaterial color="#21382f" roughness={0.85} />
          </mesh>
          {[0, 1, 2, 3, 4].map(row => (
            <group key={row} position={[0, 0.48 + row * 0.64, -2.14]}>
              <mesh>
                <boxGeometry args={[2.36, 0.055, 0.54]} />
                <meshStandardMaterial color="#b89872" roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.032, 0.25]}>
                <boxGeometry args={[2.3, 0.018, 0.016]} />
                <meshStandardMaterial color="#f6e7c8" emissive="#d8c394" emissiveIntensity={0.9} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      <Stock />

      {/* Luminárias pendentes de latão acima do balcão */}
      {[-1.15, 1.15].map(x => (
        <group key={x} position={[x, 2.72, 0.35]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.9, 8]} />
            <meshStandardMaterial color="#262c28" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.16, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#c7a059" metalness={0.65} roughness={0.32} />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <sphereGeometry args={[0.07, 12, 10]} />
            <meshStandardMaterial color="#fff5dc" emissive="#ffe5ad" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}

      {/* Balcão de atendimento em carvalho natural + frente verde canelada */}
      <RoundedBox receiveShadow castShadow args={[7.6, 0.095, 1.15]} position={[0, 0.82, 0.95]} radius={0.028} smoothness={3}>
        <meshStandardMaterial color="#c4a47c" roughness={0.52} />
      </RoundedBox>
      <RoundedBox receiveShadow args={[7.5, 0.78, 0.96]} position={[0, 0.39, 1.02]} radius={0.03} smoothness={3}>
        <meshStandardMaterial color="#1f4032" roughness={0.76} />
      </RoundedBox>

      {/* Terminal PDV à esquerda do atendente */}
      <group position={[-1.42, 0.87, 0.78]} rotation={[0, 0.28, 0]}>
        <RoundedBox castShadow args={[0.42, 0.03, 0.24]} radius={0.012} smoothness={2}>
          <meshStandardMaterial color="#26332c" roughness={0.5} />
        </RoundedBox>
        <RoundedBox castShadow args={[0.34, 0.24, 0.035]} position={[0, 0.15, -0.02]} rotation={[-0.22, 0, 0]} radius={0.016} smoothness={2}>
          <meshStandardMaterial color="#18241e" roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, 0.15, 0.002]} rotation={[-0.22, 0, 0]}>
          <planeGeometry args={[0.29, 0.19]} />
          <meshStandardMaterial color="#4e7a65" emissive="#2f5e48" emissiveIntensity={0.55} />
        </mesh>
      </group>

      {/* Vaso botânico decorativo à direita do balcão */}
      <group position={[1.52, 0.87, 0.72]}>
        <mesh castShadow position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.085, 0.068, 0.14, 16]} />
          <meshStandardMaterial color="#d8d2c3" roughness={0.75} />
        </mesh>
        {[-0.05, 0, 0.055].map((dx, idx) => (
          <mesh key={idx} position={[dx, 0.19 + idx * 0.02, (idx - 1) * 0.03]} rotation={[0.2 * (idx - 1), idx * 1.1, (idx - 1) * -0.35]} scale={[0.7, 1.35, 0.25]}>
            <sphereGeometry args={[0.065, 12, 10]} />
            <meshStandardMaterial color="#3c6e4b" roughness={0.62} />
          </mesh>
        ))}
      </group>
    </>
  )
}

function CameraRig({ state, presence, onLost }: Pick<SceneProps, 'state' | 'presence' | 'onLost'>) {
  const { camera, size, gl } = useThree()
  const initialized = useRef(false)

  useLayoutEffect(() => {
    const wide = size.width / size.height
    const baseZ = wide < 1.18 ? 4.45 : 4.15
    if (!initialized.current) {
      camera.position.set(0.06, 1.72, baseZ + 0.22)
      camera.lookAt(0, 1.48, 0)
      initialized.current = true
    }
    camera.updateProjectionMatrix()
  }, [camera, size])

  useFrame(({ clock }, delta) => {
    if (prefersReducedMotion()) return
    const wide = size.width / size.height
    const baseZ = wide < 1.18 ? 4.45 : 4.15
    const targetZ = presence === 'leaving' ? baseZ + 0.25 : state === 'listening' ? baseZ - 0.08 : baseZ
    const targetX = Math.sin(clock.elapsedTime * 0.45) * 0.035
    const targetY = 1.7 + Math.cos(clock.elapsedTime * 0.6) * 0.015
    const damp = Math.min(1, delta * 3.5)
    camera.position.x = MathUtils.lerp(camera.position.x, targetX, damp)
    camera.position.y = MathUtils.lerp(camera.position.y, targetY, damp)
    camera.position.z = MathUtils.lerp(camera.position.z, targetZ, damp)
    camera.lookAt(0, 1.48, 0.05)
  })

  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onLost)
    return () => canvas.removeEventListener('webglcontextlost', onLost)
  }, [gl, onLost])

  return null
}

export default function Scene({ mission, state, emotion, presence = 'at_counter', leaveTarget = 'exit', onLost }: SceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: 'low-power' }}
      camera={{ fov: 33, near: 0.1, far: 30 }}
    >
      <color attach="background" args={['#243b31']} />
      <fog attach="fog" args={['#2b4439', 5.2, 10.5]} />

      <hemisphereLight args={['#e6efe0', '#3d372e', 1.35]} />
      <directionalLight
        castShadow
        position={[2.8, 4.4, 3.6]}
        color="#fff1d4"
        intensity={2.35}
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
      />
      <directionalLight position={[-3.2, 2.6, 2.2]} color="#9ec7ab" intensity={0.95} />
      <pointLight position={[2.4, 2.3, -1.8]} color="#ffe9bf" intensity={5.5} distance={6.5} />

      <Room />
      <Character
        mission={mission}
        state={state}
        emotion={emotion}
        presence={presence}
        leaveTarget={leaveTarget}
      />
      <CameraRig state={state} presence={presence} onLost={onLost} />
    </Canvas>
  )
}
