export const dimensions = {
  overallLength: 3.169,
  width: 1.12,
  wheelbase: 1.465,
  mastHeight: 2.067,
  guardHeight: 2.040,
  frontTrack: 0.914,
  rearTrack: 0.176,
  forkLength: 1.15,
  forkWidth: 0.1,
  forkThickness: 0.04,
  carriageWidth: 0.98,
  axleToFork: 0.364,
}

const definitions = [
  { id: 'battery', name: 'Battery pack', area: 'Power & body', description: 'The power pack sits beneath the operator seat and battery cover.', mount: 'chassis', blockedBy: ['cover'] },
  { id: 'cover', name: 'Battery cover', area: 'Power & body', description: 'The cover encloses the battery and supports the seat.', mount: 'chassis' },
  { id: 'body', name: 'Rear counterweight', area: 'Power & body', description: 'The curved rear body section carries the side panels.', mount: 'chassis' },
  { id: 'leftPanel', name: 'Left side panel', area: 'Power & body', description: 'The outer body panel on the operator’s left.', mount: 'body' },
  { id: 'rightPanel', name: 'Right side panel', area: 'Power & body', description: 'The outer body panel on the operator’s right.', mount: 'body' },
  { id: 'seat', name: 'Operator seat', area: 'Operator area', description: 'The seat and armrest are mounted above the battery cover.', mount: 'cover' },
  { id: 'guard', name: 'Overhead guard', area: 'Operator area', description: 'The protective frame and slatted roof above the operator.', mount: 'chassis' },
  { id: 'controls', name: 'Steering and controls', area: 'Operator area', description: 'The steering column, display, dashboard and pedals.', mount: 'chassis' },
  { id: 'mast', name: 'Lift mast', area: 'Lift system', description: 'The nested steel rails that guide the fork carriage.', mount: 'chassis' },
  { id: 'hydraulics', name: 'Lift hydraulics', area: 'Lift system', description: 'The cylinders and lines between the mast rails.', mount: 'mast', blockedBy: ['carriage'] },
  { id: 'carriage', name: 'Fork carriage', area: 'Lift system', description: 'The crossbars that support the two removable fork tines.', mount: 'mast' },
  { id: 'leftFork', name: 'Left fork', area: 'Lift system', description: 'The removable steel tine on the operator’s left.', mount: 'carriage' },
  { id: 'rightFork', name: 'Right fork', area: 'Lift system', description: 'The removable steel tine on the operator’s right.', mount: 'carriage' },
  { id: 'leftFrontWheel', name: 'Left front wheel', area: 'Running gear', description: 'The front drive wheel on the operator’s left.', mount: 'chassis' },
  { id: 'rightFrontWheel', name: 'Right front wheel', area: 'Running gear', description: 'The front drive wheel on the operator’s right.', mount: 'chassis' },
  { id: 'leftRearWheel', name: 'Left rear wheel', area: 'Running gear', description: 'The left wheel of the rear steering pair.', mount: 'steering' },
  { id: 'rightRearWheel', name: 'Right rear wheel', area: 'Running gear', description: 'The right wheel of the rear steering pair.', mount: 'steering' },
  { id: 'steering', name: 'Rear steering unit', area: 'Running gear', description: 'The pivot and axle that carry the rear wheel pair.', mount: 'chassis' },
  { id: 'chassis', name: 'Chassis', area: 'Running gear', description: 'The lower steel structure that supports the assemblies.' },
] as const

export type PartId = (typeof definitions)[number]['id']
interface Part {
  id: PartId
  name: string
  area: string
  description: string
  mount?: PartId
  blockedBy?: readonly PartId[]
}

export const assemblies: readonly Part[] = definitions
export const partsById = Object.fromEntries(assemblies.map(part => [part.id, part])) as Record<PartId, Part>
export const partAreas = [...new Set(assemblies.map(part => part.area))]
