import { Html, RoundedBox } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import {
  Box3, CanvasTexture, Color, DoubleSide, Group, Quaternion, Shape, Vector2, Vector3,
} from 'three'
import { assemblies, dimensions as d, type PartId } from './specification'
import type { InstalledParts } from './assembly'
import { shortPartNames, stagingPosition, type StagedParts } from './staging'

type Vec3 = [number, number, number]
type Point = [number, number]

const finishes = {
  yellow: { color: '#f3aa04', metalness: 0.23, roughness: 0.32 },
  darkYellow: { color: '#ba7903', metalness: 0.3, roughness: 0.48 },
  frame: { color: '#30353a', metalness: 0.42, roughness: 0.46 },
  steel: { color: '#464d55', metalness: 0.67, roughness: 0.35 },
  bare: { color: '#9da7ac', metalness: 0.76, roughness: 0.29 },
  rubber: { color: '#17191b', metalness: 0, roughness: 0.88 },
  vinyl: { color: '#24262a', metalness: 0, roughness: 0.66 },
  red: { color: '#c72616', metalness: 0.15, roughness: 0.3, emissive: '#400902' },
  lens: { color: '#e6f4f6', metalness: 0.25, roughness: 0.21, emissive: '#58686a' },
  screen: { color: '#769da4', metalness: 0.22, roughness: 0.25, emissive: '#113538' },
} as const

type Finish = keyof typeof finishes
const DisplayMode = createContext({ selected: false, hovered: false, replacement: false })
const highlight = new Color('#ffe37b')
const replacementColor = new Color('#5fa99e')
const replacementHighlight = new Color('#8ae4d3')
const axleX = 0.37
const rearAxleX = axleX - d.wheelbase
const forkFace = axleX + d.axleToFork
const forkTip = forkFace + d.forkLength
const rearX = forkTip - d.overallLength

function Surface({ finish }: { finish: Finish }) {
  const { selected, hovered, replacement } = useContext(DisplayMode)
  const material = finishes[finish]
  const color = new Color(material.color)
  if (replacement && finish !== 'red') color.lerp(replacementColor, 0.47)
  if (selected || hovered) color.lerp(replacement ? replacementHighlight : highlight, selected ? 0.54 : 0.25)
  return (
    <meshStandardMaterial
      {...material}
      color={color}
      emissive={selected ? replacement ? '#19534a' : '#714b00' : 'emissive' in material ? material.emissive : '#000'}
      emissiveIntensity={selected ? 0.34 : 0.55}
    />
  )
}

interface BlockProps {
  at: Vec3
  size: Vec3
  finish: Finish
  radius?: number
  rotation?: Vec3
}

function Block({ at, size, finish, radius = 0.012, rotation }: BlockProps) {
  return (
    <RoundedBox args={size} radius={radius} smoothness={2} position={at} rotation={rotation} castShadow receiveShadow>
      <Surface finish={finish} />
    </RoundedBox>
  )
}

function Profile({ points, depth, bevel, at, rotation, finish }: {
  points: Point[]
  depth: number
  bevel: number
  at: Vec3
  rotation?: Vec3
  finish: Finish
}) {
  const shape = useMemo(() => new Shape(points.map(([x, y]) => new Vector2(x, y))), [points])
  return (
    <mesh position={at} rotation={rotation} castShadow receiveShadow>
      <extrudeGeometry args={[shape, {
        depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
      }]} />
      <Surface finish={finish} />
    </mesh>
  )
}

function Cylinder({ from, to, radius, finish, sides = 24 }: {
  from: Vec3
  to: Vec3
  radius: number
  finish: Finish
  sides?: number
}) {
  const start = new Vector3(...from)
  const axis = new Vector3(...to).sub(start)
  const length = axis.length()
  const middle = start.addScaledVector(axis, 0.5)
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize())
  return (
    <mesh position={middle} quaternion={quaternion} castShadow receiveShadow>
      <cylinderGeometry args={[radius, radius, length, sides]} />
      <Surface finish={finish} />
    </mesh>
  )
}

function Bar({ from, to, width, finish }: { from: Vec3; to: Vec3; width: number; finish: Finish }) {
  const start = new Vector3(...from)
  const axis = new Vector3(...to).sub(start)
  const length = axis.length()
  const middle = start.addScaledVector(axis, 0.5)
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize())
  return (
    <group position={middle} quaternion={quaternion}>
      <Block at={[0, 0, 0]} size={[width, length, width]} radius={0.009} finish={finish} />
    </group>
  )
}

// Positions use metres. X points toward the fork tips and Y points up.
const rearPlan: Point[] = [
  [rearX + 0.04, -0.23], [rearX + 0.095, -0.37], [rearX + 0.2, -0.455],
  [rearX + 0.4, -0.50], [-0.69, -0.50], [-0.65, -0.36], [-0.65, 0.36],
  [-0.69, 0.50], [rearX + 0.4, 0.50], [rearX + 0.2, 0.455],
  [rearX + 0.095, 0.37], [rearX + 0.04, 0.23],
]

const sideCover: Point[] = [
  [-0.77, 0.378], [-0.83, 0.44], [-0.80, 0.80], [-0.65, 0.815],
  [0.09, 0.74], [0.19, 0.64], [0.10, 0.54], [0.068, 0.42], [-0.25, 0.38],
]

const frontApron: Point[] = [
  [0.085, 0.54], [0.18, 0.625], [0.39, 0.648], [0.57, 0.59],
  [0.638, 0.49], [0.62, 0.415], [0.535, 0.48], [0.44, 0.52], [0.23, 0.51],
]

function Body() {
  return (
    <>
      <Profile points={rearPlan} depth={0.42} bevel={0.04} at={[0, 0.385, 0]} rotation={[-Math.PI / 2, 0, 0]} finish="yellow" />
      <Profile points={rearPlan} depth={0.07} bevel={0.025} at={[0.01, 0.317, 0]} rotation={[-Math.PI / 2, 0, 0]} finish="frame" />
      {[-1, 1].map(side => <Block key={side} at={[-1.18, 0.701, side * 0.376]} size={[0.04, 0.073, 0.137]} rotation={[0, side * 0.29, 0]} finish="red" />)}
    </>
  )
}

function SidePanel({ side }: { side: number }) {
  return (
    <>
      <Profile points={sideCover} depth={0.027} bevel={0.016} at={[0, 0, side > 0 ? 0.492 : -0.519]} finish="yellow" />
      <Block at={[-0.45, 0.416, side * 0.529]} size={[0.47, 0.021, 0.011]} radius={0.003} finish="darkYellow" />
      <Block at={[-0.64, 0.741, side * 0.536]} size={[0.16, 0.032, 0.01]} radius={0.004} finish="frame" />
    </>
  )
}

function BatteryCover() {
  return (
    <>
      <Block at={[-0.718, 0.815, 0]} size={[0.56, 0.103, 0.92]} radius={0.045} finish="vinyl" />
      <Block at={[-0.44, 0.754, 0]} size={[0.61, 0.077, 0.873]} radius={0.023} finish="frame" />
    </>
  )
}

function Chassis() {
  return (
    <>
      <Block at={[-0.25, 0.259, 0]} size={[1.49, 0.307, 0.66]} radius={0.059} finish="frame" />
      <Block at={[0.35, 0.32, 0]} size={[0.48, 0.3, 0.68]} radius={0.048} finish="frame" />
      <Block at={[-0.067, 0.579, 0]} size={[0.61, 0.09, 0.9]} radius={0.025} finish="rubber" />
      <Block at={[-0.849, 0.626, 0]} size={[0.128, 0.12, 0.94]} radius={0.025} finish="frame" />
      {[-1, 1].map(side => (
        <group key={side}>
          <Block at={[-0.54, 0.626, side * 0.428]} size={[0.57, 0.12, 0.085]} radius={0.02} finish="frame" />
          <Profile points={frontApron} depth={0.031} bevel={0.018} at={[0, 0, side > 0 ? 0.462 : -0.493]} finish="frame" />
          <Block at={[-0.265, 0.335, side * 0.461]} size={[0.44, 0.088, 0.158]} radius={0.02} finish="frame" />
          {[0, 1, 2, 3].map(rib => <Block key={rib} at={[-0.265, 0.381, side * (0.413 + rib * 0.028)]} size={[0.31, 0.009, 0.009]} radius={0.002} finish="bare" />)}
          <Block at={[0.27, 0.47, side * 0.38]} size={[0.47, 0.12, 0.14]} finish="steel" />
        </group>
      ))}
    </>
  )
}

function Battery() {
  return (
    <group position={[0, -0.085, 0]}>
      <Block at={[-0.47, 0.54, 0]} size={[0.59, 0.32, 0.78]} radius={0.025} finish="steel" />
      <Block at={[-0.47, 0.706, 0]} size={[0.6, 0.046, 0.78]} finish="vinyl" />
      {[-0.3, -0.11, 0.11, 0.3].map(z => <Block key={z} at={[-0.47, 0.732, z]} size={[0.49, 0.018, 0.032]} finish="frame" />)}
      <Cylinder from={[-0.22, 0.725, 0.277]} to={[-0.22, 0.754, 0.277]} radius={0.023} finish="red" />
      <Cylinder from={[-0.22, 0.725, -0.277]} to={[-0.22, 0.754, -0.277]} radius={0.023} finish="bare" />
    </group>
  )
}

function Wheel({ at, radius, width, side }: { at: Vec3; radius: number; width: number; side: number }) {
  const w = width / 2
  // The lathe section includes shoulder bevels and circumferential grooves.
  const contour = [
    [radius * 0.53, -w], [radius * 0.82, -w], [radius * 0.92, -w * 0.94], [radius * 0.985, -w * 0.77],
    [radius, -w * 0.59], [radius, -w * 0.43], [radius * 0.973, -w * 0.35],
    [radius, -w * 0.27], [radius, w * 0.27], [radius * 0.973, w * 0.35],
    [radius, w * 0.43], [radius, w * 0.59], [radius * 0.985, w * 0.77],
    [radius * 0.92, w * 0.94], [radius * 0.82, w], [radius * 0.53, w], [radius * 0.53, -w],
  ].map(([x, y]) => new Vector2(x, y))
  return (
    <group position={at} rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[contour, 48]} />
        <Surface finish="rubber" />
      </mesh>
      <Cylinder from={[0, -w * 0.92, 0]} to={[0, w * 0.92, 0]} radius={radius * 0.565} finish="steel" sides={36} />
      <Cylinder from={[0, side * w * 0.9, 0]} to={[0, side * (w + 0.001), 0]} radius={radius * 0.35} finish="frame" />
      <Cylinder from={[0, side * w, 0]} to={[0, side * (w + 0.01), 0]} radius={radius * 0.16} finish="steel" />
      {Array.from({ length: 5 }, (_, index) => {
        const angle = index * 2 * Math.PI / 5
        const x = Math.cos(angle) * radius * 0.268
        const z = Math.sin(angle) * radius * 0.268
        return <Cylinder key={index} from={[x, side * w, z]} to={[x, side * (w + 0.006), z]} radius={radius * 0.047} finish="bare" sides={6} />
      })}
    </group>
  )
}

function FrontWheel({ side }: { side: number }) {
  const radius = 0.227
  return <Wheel at={[axleX, radius, side * d.frontTrack / 2]} radius={radius} width={d.width - d.frontTrack} side={side} />
}

function RearWheel({ side }: { side: number }) {
  const radius = 0.191
  return <Wheel at={[rearAxleX, radius, side * d.rearTrack / 2]} radius={radius} width={0.14} side={side} />
}

function Steering() {
  return (
    <>
      <Cylinder from={[rearAxleX, 0.185, -0.14]} to={[rearAxleX, 0.185, 0.14]} radius={0.075} finish="frame" />
      <Cylinder from={[rearAxleX, 0.196, 0]} to={[rearAxleX, 0.398, 0]} radius={0.064} finish="steel" />
    </>
  )
}

function Guard() {
  const top = d.guardHeight - 0.041
  return (
    <>
      {[-1, 1].map(side => (
        <group key={side}>
          <Bar from={[-0.99, 0.75, side * 0.423]} to={[-0.98, 1.54, side * 0.445]} width={0.073} finish="frame" />
          <Bar from={[-0.98, 1.53, side * 0.445]} to={[-0.84, top, side * 0.433]} width={0.073} finish="frame" />
          <Bar from={[0.265, 0.665, side * 0.403]} to={[0.133, top, side * 0.433]} width={0.073} finish="frame" />
          <Block at={[-0.366, top, side * 0.433]} size={[1.064, 0.082, 0.074]} radius={0.017} finish="frame" />
          <Block at={[0.159, 1.872, side * 0.387]} size={[0.129, 0.113, 0.166]} radius={0.02} finish="rubber" />
          <Block at={[0.225, 1.872, side * 0.387]} size={[0.012, 0.079, 0.128]} radius={0.004} finish="lens" />
        </group>
      ))}
      <Block at={[0.145, top, 0]} size={[0.08, 0.082, 0.89]} radius={0.015} finish="frame" />
      <Block at={[-0.85, top, 0]} size={[0.08, 0.082, 0.89]} radius={0.015} finish="frame" />
      {[-0.7, -0.55, -0.4, -0.25, -0.1, 0.045].map(x => (
        <Block key={x} at={[x, top, 0]} size={[0.048, 0.043, 0.847]} radius={0.006} finish="steel" />
      ))}
    </>
  )
}

function Seat() {
  return (
    <>
      <Block at={[-0.62, 0.854, 0]} size={[0.31, 0.07, 0.39]} finish="rubber" />
      <Block at={[-0.585, 0.931, 0]} size={[0.373, 0.115, 0.46]} radius={0.053} finish="vinyl" />
      <Block at={[-0.742, 1.161, 0]} size={[0.126, 0.465, 0.424]} rotation={[0, 0, 0.21]} radius={0.055} finish="vinyl" />
      {[-1, 1].map(side => <Block key={side} at={[-0.56, 0.995, side * 0.191]} size={[0.33, 0.041, 0.064]} radius={0.019} finish="rubber" />)}
      <Block at={[-0.489, 1.079, -0.289]} size={[0.285, 0.095, 0.106]} radius={0.028} finish="vinyl" />
      {[-0.395, -0.45, -0.505].map(x => <Cylinder key={x} from={[x, 1.119, -0.292]} to={[x + 0.013, 1.167, -0.292]} radius={0.018} finish="rubber" />)}
    </>
  )
}

function Controls() {
  return (
    <>
      <Block at={[0.165, 0.918, 0]} size={[0.24, 0.214, 0.76]} radius={0.041} rotation={[0, 0, -0.15]} finish="frame" />
      <Block at={[0.105, 1.039, -0.211]} size={[0.14, 0.048, 0.165]} radius={0.013} rotation={[0, 0, -0.18]} finish="vinyl" />
      <Block at={[0.105, 1.064, -0.211]} size={[0.085, 0.007, 0.119]} radius={0.003} rotation={[0, 0, -0.18]} finish="screen" />
      <Cylinder from={[0.083, 0.814, 0.105]} to={[-0.164, 1.196, 0.105]} radius={0.039} finish="frame" />
      <group position={[-0.17, 1.205, 0.105]} rotation={[Math.PI / 2, -0.37, 0]}>
        <mesh castShadow>
          <torusGeometry args={[0.151, 0.015, 10, 40]} />
          <Surface finish="rubber" />
        </mesh>
        <Block at={[0, 0, 0]} size={[0.286, 0.026, 0.016]} radius={0.006} finish="vinyl" />
        <Block at={[0, -0.044, 0]} size={[0.043, 0.155, 0.02]} radius={0.008} finish="vinyl" />
        <Block at={[0, 0, 0]} size={[0.081, 0.069, 0.032]} finish="rubber" />
      </group>
      <Block at={[0.086, 0.65, 0.145]} size={[0.105, 0.019, 0.106]} rotation={[0, 0, 0.22]} finish="steel" />
      <Block at={[0.124, 0.654, -0.15]} size={[0.09, 0.019, 0.077]} rotation={[0, 0, 0.22]} finish="rubber" />
    </>
  )
}

function Mast() {
  const bottom = 0.105
  return (
    <>
      {[-1, 1].map(side => (
        <group key={side}>
          <Block at={[0.547, (d.mastHeight + bottom) / 2, side * 0.344]} size={[0.129, d.mastHeight - bottom, 0.102]} radius={0.012} finish="frame" />
          <Block at={[0.603, 1.075, side * 0.291]} size={[0.062, 1.87, 0.036]} radius={0.005} finish="steel" />
          <Block at={[0.625, 1.083, side * 0.252]} size={[0.095, 1.855, 0.056]} radius={0.007} finish="frame" />
          <Block at={[0.671, 1.06, side * 0.25]} size={[0.008, 1.68, 0.024]} radius={0.002} finish="steel" />
          <Block at={[0.569, 0.305, side * 0.324]} size={[0.193, 0.145, 0.109]} finish="steel" />
        </group>
      ))}
      <Block at={[0.552, 2.016, 0]} size={[0.118, 0.102, 0.734]} finish="frame" />
      <Block at={[0.627, 1.945, 0]} size={[0.068, 0.077, 0.54]} finish="steel" />
      <Block at={[0.53, 0.212, 0]} size={[0.13, 0.09, 0.735]} finish="frame" />
    </>
  )
}

function Hydraulics() {
  return (
    <>
      {[-1, 1].map(side => (
        <group key={side}>
          <Cylinder from={[0.505, 0.224, side * 0.172]} to={[0.505, 1.635, side * 0.172]} radius={0.031} finish="frame" />
          <Cylinder from={[0.505, 1.595, side * 0.172]} to={[0.505, 1.951, side * 0.172]} radius={0.016} finish="bare" />
          <Cylinder from={[0.598, 0.257, side * 0.121]} to={[0.598, 1.901, side * 0.121]} radius={0.013} finish="rubber" />
        </group>
      ))}
      <Cylinder from={[0.598, 1.899, -0.10]} to={[0.598, 1.899, 0.10]} radius={0.038} finish="steel" />
    </>
  )
}

const forkBottom = 0.077
const forkBevel = 0.003
const forkTop = forkBottom + d.forkThickness - forkBevel * 2
const forkProfile: Point[] = [
  [forkFace - 0.04, 0.118], [forkFace - 0.04, 0.515], [forkFace, 0.515],
  [forkFace, 0.144], [forkFace + 0.035, forkTop], [forkTip - 0.13, forkTop],
  [forkTip - forkBevel, 0.092], [forkTip - forkBevel, forkBottom],
  [forkFace + 0.04, forkBottom], [forkFace - 0.016, 0.085],
]

function Carriage() {
  return (
    <>
      <Block at={[0.699, 0.497, 0]} size={[0.048, 0.098, d.carriageWidth]} radius={0.009} finish="steel" />
      <Block at={[0.698, 0.253, 0]} size={[0.044, 0.066, d.carriageWidth]} radius={0.009} finish="steel" />
      {[-0.42, 0.42].map(z => <Block key={z} at={[0.699, 0.375, z]} size={[0.045, 0.295, 0.051]} finish="frame" />)}
    </>
  )
}

function Fork({ side }: { side: number }) {
  const z = side * 0.31
  return (
    <>
      <Profile points={forkProfile} depth={d.forkWidth - forkBevel * 2} bevel={forkBevel} at={[0, 0, z - d.forkWidth / 2 + forkBevel]} finish="steel" />
      <Block at={[0.714, 0.531, z]} size={[0.057, 0.031, 0.104]} radius={0.005} finish="frame" />
    </>
  )
}

const geometry: Record<PartId, () => ReactNode> = {
  battery: Battery, cover: BatteryCover, body: Body,
  leftPanel: () => <SidePanel side={-1} />, rightPanel: () => <SidePanel side={1} />,
  seat: Seat, controls: Controls, guard: Guard,
  mast: Mast, hydraulics: Hydraulics, carriage: Carriage,
  leftFork: () => <Fork side={-1} />, rightFork: () => <Fork side={1} />,
  leftFrontWheel: () => <FrontWheel side={-1} />, rightFrontWheel: () => <FrontWheel side={1} />,
  leftRearWheel: () => <RearWheel side={-1} />, rightRearWheel: () => <RearWheel side={1} />,
  steering: Steering, chassis: Chassis,
}

interface PartTravel {
  from: Vector3
  to: Vector3
  fromScale: number
  toScale: number
  start: number
  lift: number
}

function MovablePart({ id, name, slot, selected, hovered, replacement, onHover, onSelect }: {
  id: PartId
  name: string
  slot: number | undefined
  selected: boolean
  hovered: boolean
  replacement: boolean
  onHover: (id: PartId | null) => void
  onSelect: (id: PartId) => void
}) {
  const mesh = useRef<Group>(null)
  const bounds = useRef<{ anchor: Vector3; scale: number } | null>(null)
  const travel = useRef<PartTravel | null>(null)
  const invalidate = useThree(state => state.invalidate)
  const Part = geometry[id]

  useLayoutEffect(() => {
    const group = mesh.current
    if (!group) return

    if (!bounds.current) {
      const box = new Box3().setFromObject(group)
      const anchor = box.getCenter(new Vector3())
      anchor.y = box.min.y
      const { x, y, z } = box.getSize(new Vector3())
      bounds.current = { anchor, scale: Math.min(1, 0.88 / Math.max(x, y, z)) }
    }

    const { anchor, scale } = bounds.current
    const to = slot === undefined ? anchor : new Vector3(...stagingPosition(slot))
    const toScale = slot === undefined ? 1 : scale
    const fromScale = group.scale.x
    const from = group.position.clone().addScaledVector(anchor, fromScale)

    if (from.distanceToSquared(to) < 0.000001 && Math.abs(fromScale - toScale) < 0.001) {
      travel.current = null
      return
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      travel.current = null
      group.scale.setScalar(toScale)
      group.position.copy(to).addScaledVector(anchor, -toScale)
    } else {
      travel.current = { from, to, fromScale, toScale, start: performance.now(), lift: Math.min(0.82, from.distanceTo(to) * 0.35) }
    }
    invalidate()
  }, [invalidate, slot])

  useFrame(() => {
    const group = mesh.current
    const step = travel.current
    const anchor = bounds.current?.anchor
    if (!group || !step || !anchor) return

    const time = Math.min(1, (performance.now() - step.start) / 820)
    const progress = time * time * (3 - 2 * time)
    const scale = step.fromScale + (step.toScale - step.fromScale) * progress
    group.scale.setScalar(scale)
    group.position.lerpVectors(step.from, step.to, progress).addScaledVector(anchor, -scale)
    group.position.y += step.lift * Math.sin(Math.PI * progress)

    if (time < 1) invalidate()
    else travel.current = null
  })

  return (
    <group
      ref={mesh}
      name={name}
      onPointerOver={event => {
        event.stopPropagation()
        if (event.pointerType === 'mouse') onHover(id)
      }}
      onPointerOut={() => onHover(null)}
      onClick={event => {
        event.stopPropagation()
        if (event.delta < 6) onSelect(id)
      }}
    >
      <DisplayMode.Provider value={{ selected, hovered, replacement }}>
        <Part />
      </DisplayMode.Provider>
    </group>
  )
}

export function Forklift({ installed, staged, highlighted, hovered, onHover, onSelect }: {
  installed: InstalledParts
  staged: StagedParts
  highlighted: PartId | null
  hovered: PartId | null
  onHover: (id: PartId | null) => void
  onSelect: (id: PartId) => void
}) {
  return (
    <group name="Truck assembly">
      {assemblies.map(({ id, name }) => (
        <MovablePart
          key={id}
          id={id}
          name={name}
          slot={staged[id]?.slot}
          selected={id === highlighted}
          hovered={id === hovered}
          replacement={(installed[id] ?? staged[id]?.variant) === 'replacement'}
          onHover={onHover}
          onSelect={onSelect}
        />
      ))}
    </group>
  )
}

export function StagingPads({ staged, ready, onHover, onSelect }: {
  staged: StagedParts
  ready: ReadonlySet<PartId>
  onHover: (id: PartId | null) => void
  onSelect: (id: PartId) => void
}) {
  return (
    <group name="Removed parts">
      {assemblies.map(({ id, name }) => {
        const part = staged[id]
        if (!part) return null
        const canRefit = ready.has(id)
        return (
          <group key={id} position={stagingPosition(part.slot)}>
            <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.98, 0.98]} />
              <meshBasicMaterial color={canRefit ? '#596c58' : '#646a73'} transparent opacity={0.29} />
            </mesh>
            <mesh position={[0, -0.023, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.015, 1.015]} />
              <meshBasicMaterial color="#a6b0bd" transparent opacity={0.2} />
            </mesh>
            <Html position={[0, 0.015, 0.46]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
              <button
                type="button"
                className="staged-part"
                data-ready={canRefit}
                aria-label={`Refit staged ${name.toLowerCase()}`}
                onPointerEnter={() => onHover(id)}
                onPointerLeave={() => onHover(null)}
                onClick={event => {
                  event.stopPropagation()
                  onSelect(id)
                }}
              >
                <span className="staged-dot" aria-hidden="true" />
                <span className="staged-name">{name}</span>
                <span className="staged-short" aria-hidden="true">{shortPartNames[id]}</span>
              </button>
            </Html>
          </group>
        )
      })}
    </group>
  )
}

const wheelShadows = [
  { ids: ['leftRearWheel', 'rightRearWheel'] as const, x: rearAxleX, z: 0, width: 0.47, depth: 0.5 },
  { ids: ['leftFrontWheel'] as const, x: axleX, z: -d.frontTrack / 2, width: 0.52, depth: 0.4 },
  { ids: ['rightFrontWheel'] as const, x: axleX, z: d.frontTrack / 2, width: 0.52, depth: 0.4 },
]

export function GroundShadow({ installed }: { installed: InstalledParts }) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const context = canvas.getContext('2d')!
    const fade = context.createRadialGradient(64, 64, 6, 64, 64, 63)
    fade.addColorStop(0, 'rgba(0,0,0,0.87)')
    fade.addColorStop(0.52, 'rgba(0,0,0,0.6)')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    context.fillStyle = fade
    context.fillRect(0, 0, 128, 128)
    return new CanvasTexture(canvas)
  }, [])

  useEffect(() => () => map.dispose(), [map])

  return (
    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
      {installed.chassis && (
        <mesh position={[-0.21, 0, 0]}>
          <planeGeometry args={[2.8, 1.74]} />
          <meshBasicMaterial map={map} transparent depthWrite={false} side={DoubleSide} />
        </mesh>
      )}
      {wheelShadows.filter(shadow => shadow.ids.some(id => installed[id])).map(({ x, z, width, depth }) => (
        <mesh key={`${x}-${z}`} position={[x, -z, 0.001]}>
          <planeGeometry args={[width, depth]} />
          <meshBasicMaterial map={map} transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
