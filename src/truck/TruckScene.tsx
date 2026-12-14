import { Environment, Grid, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useLayoutEffect, useRef, type ComponentRef, type RefObject } from 'react'
import { Quaternion, Vector3 } from 'three'
import { Forklift, GroundShadow, StagingPads } from './Forklift'
import type { InstalledParts } from './assembly'
import type { PartId } from './specification'
import { stagingPosition, type StagedParts } from './staging'

export type CameraView = '3D' | 'Side' | 'Front'
const cameraAngles: Record<CameraView, [number, number, number]> = {
  '3D': [0.57, 0.4, 1],
  Side: [0, 0, 1],
  Front: [1, 0, 0],
}

function addBoxCorners(points: Vector3[], min: Vector3, max: Vector3) {
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) points.push(new Vector3(x, y, z))
    }
  }
}

function frameStaging(slot: number, direction: Vector3, aspect: number) {
  const right = new Vector3(0, 1, 0).cross(direction).normalize()
  const up = direction.clone().cross(right)
  const halfHeight = Math.tan(36 * Math.PI / 360) * 0.83
  const halfWidth = halfHeight * aspect
  const points: Vector3[] = []
  addBoxCorners(points, new Vector3(-1.35, 0, -0.62), new Vector3(1.94, 2.08, 0.62))
  for (let index = 0; index <= slot; index++) {
    const [x, , z] = stagingPosition(index)
    addBoxCorners(points, new Vector3(x - 0.53, 0, z - 0.53), new Vector3(x + 0.53, 0.95, z + 0.53))
  }

  const target = new Vector3()
  for (const axis of [right, up, direction]) {
    const projected = points.map(point => point.dot(axis))
    target.addScaledVector(axis, (Math.min(...projected) + Math.max(...projected)) / 2)
  }

  const distance = Math.max(4.85, ...points.map(point => {
    const corner = point.clone().sub(target)
    const fit = Math.max(Math.abs(corner.dot(right)) / halfWidth, Math.abs(corner.dot(up)) / halfHeight)
    return corner.dot(direction) + fit
  }))

  return { target, position: target.clone().addScaledVector(direction, distance) }
}

interface CameraMotion {
  from: Vector3
  to: Vector3
  targetFrom: Vector3
  targetTo: Vector3
  start: number
}

function CameraRig({ view, revision, stageExtent }: { view: CameraView; revision: number; stageExtent: number }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const framing = useRef<{ view: CameraView; revision: number; stageExtent: number } | null>(null)
  const motion = useRef<CameraMotion | null>(null)
  const { camera, size, invalidate } = useThree()
  const aspect = size.width / Math.max(1, size.height)

  useLayoutEffect(() => {
    const orbit = controls.current
    if (!orbit || aspect <= 0) return
    const previous = framing.current
    const newPreset = !previous || previous.view !== view || previous.revision !== revision
    const openingStaging = stageExtent >= 0 && (previous?.stageExtent ?? -1) < 0
    const direction = newPreset || openingStaging
      ? new Vector3(...cameraAngles[view]).normalize()
      : camera.position.clone().sub(orbit.target).normalize()

    const target = view === '3D' ? new Vector3(0.39, 0.85, 0) : new Vector3(0.29, 1.02, 0)
    const baseDistance = view === 'Front' ? 4.65 : 4.85
    const distance = baseDistance * Math.max(1, (view === 'Front' ? 0.64 : 1.19) / Math.max(0.1, aspect))
    const frame = stageExtent < 0
      ? { target, position: target.clone().addScaledVector(direction, distance) }
      : frameStaging(stageExtent, direction, aspect)

    framing.current = { view, revision, stageExtent }
    if (!previous || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      camera.position.copy(frame.position)
      orbit.target.copy(frame.target)
      orbit.update()
      motion.current = null
    } else {
      motion.current = {
        from: camera.position.clone(), to: frame.position,
        targetFrom: orbit.target.clone(), targetTo: frame.target, start: performance.now(),
      }
    }
    invalidate()
  }, [aspect, camera, invalidate, revision, stageExtent, view])

  useFrame(() => {
    const orbit = controls.current
    const movement = motion.current
    if (!movement || !orbit) return
    const time = Math.min(1, (performance.now() - movement.start) / 710)
    const progress = time * time * (3 - 2 * time)
    camera.position.lerpVectors(movement.from, movement.to, progress)
    orbit.target.lerpVectors(movement.targetFrom, movement.targetTo, progress)
    orbit.update()
    if (time < 1) invalidate()
    else motion.current = null
  })

  return (
    <OrbitControls
      ref={controls} makeDefault enableDamping dampingFactor={0.1} minDistance={1.8}
      maxDistance={45} maxPolarAngle={Math.PI * 0.55}
      onStart={() => { motion.current = null }}
    />
  )
}

const axisDirections: [number, number, number][] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]

function Orientation({ marker }: { marker: RefObject<SVGGElement | null> }) {
  const inverse = useRef(new Quaternion())
  const projected = useRef(new Vector3())

  useFrame(({ camera }) => {
    if (!marker.current) return
    inverse.current.copy(camera.quaternion).invert()
    axisDirections.forEach((direction, index) => {
      const { x, y } = projected.current.set(...direction).applyQuaternion(inverse.current)
      const axis = marker.current!.children[index]
      const length = Math.hypot(x, y)
      axis.setAttribute('visibility', length < 0.18 ? 'hidden' : 'visible')
      if (length < 0.18) return
      const [line, dot, label] = Array.from(axis.children)
      const endX = 31 + 18 * x
      const endY = 31 - 18 * y
      line.setAttribute('x2', String(endX))
      line.setAttribute('y2', String(endY))
      dot.setAttribute('cx', String(endX))
      dot.setAttribute('cy', String(endY))
      label.setAttribute('x', String(endX + 8 * x / length))
      label.setAttribute('y', String(endY - 8 * y / length))
    })
  })

  return null
}

interface TruckSceneProps {
  view: CameraView
  revision: number
  installed: InstalledParts
  staged: StagedParts
  ready: ReadonlySet<PartId>
  highlighted: PartId | null
  hovered: PartId | null
  onHover: (id: PartId | null) => void
  onSelect: (id: PartId | null) => void
  orientationMarker: RefObject<SVGGElement | null>
}

export function TruckScene({ view, revision, installed, staged, ready, highlighted, hovered, onHover, onSelect, orientationMarker }: TruckSceneProps) {
  const stageExtent = Math.max(-1, ...Object.values(staged).map(part => part.slot))
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ fov: 36, near: 0.03, far: 100, position: [2.4, 2.45, 3.8] }}
      onPointerMissed={event => {
        if (event.button === 0) onSelect(null)
      }}
      fallback={<div className="viewer-fallback">This 3D viewer requires WebGL.</div>}
      aria-label="Interactive 3D truck assembly"
    >
      <hemisphereLight args={['#fff2dc', '#a7b3c9', 1.1]} />
      <directionalLight position={[2, 5, 4]} intensity={2.2} color="#fff4e0" />
      <directionalLight position={[-3, 3, -4]} intensity={2.3} color="#c6d9fc" />
      <directionalLight position={[4, 1.4, -2]} intensity={0.6} />
      <Suspense fallback={null}>
        <Environment resolution={64} environmentIntensity={0.55}>
          <Lightformer position={[1, 4, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[5, 4]} intensity={2} />
          <Lightformer position={[-1, 2, -4]} scale={[4.5, 2]} intensity={1.5} color="#c8dafb" />
          <Lightformer position={[0, 2, 4]} rotation={[0, Math.PI, 0]} scale={[3, 3]} intensity={1.1} />
        </Environment>
      </Suspense>
      <Grid
        position={[0, -0.015, 0]}
        args={[24, 24]}
        infiniteGrid
        cellSize={0.25}
        sectionSize={1}
        cellColor="#343b41"
        sectionColor="#50595e"
        cellThickness={0.56}
        sectionThickness={0.84}
        fadeDistance={11}
        fadeStrength={2.35}
      />
      <GroundShadow installed={installed} />
      <Forklift installed={installed} staged={staged} highlighted={highlighted} hovered={hovered} onHover={onHover} onSelect={onSelect} />
      <StagingPads staged={staged} ready={ready} onHover={onHover} onSelect={onSelect} />
      <CameraRig view={view} revision={revision} stageExtent={stageExtent} />
      <Orientation marker={orientationMarker} />
    </Canvas>
  )
}
