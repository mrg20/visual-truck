import type { PartVariant } from './assembly'
import type { PartId } from './specification'

export type StagedParts = Partial<Record<PartId, { variant: PartVariant; slot: number }>>

export const slotSpacing = 1.07
const slotsPerRow = 3

export const shortPartNames: Record<PartId, string> = {
  battery: 'Battery', cover: 'Cover', body: 'Weight',
  leftPanel: 'L panel', rightPanel: 'R panel',
  seat: 'Seat', guard: 'Guard', controls: 'Controls',
  mast: 'Mast', hydraulics: 'Lift rams', carriage: 'Carriage',
  leftFork: 'L fork', rightFork: 'R fork',
  leftFrontWheel: 'LF wheel', rightFrontWheel: 'RF wheel',
  leftRearWheel: 'LR wheel', rightRearWheel: 'RR wheel',
  steering: 'Steering', chassis: 'Chassis',
}

export function nextStagingSlot(staged: StagedParts): number {
  const occupied = new Set(Object.values(staged).map(part => part.slot))
  let slot = 0
  while (occupied.has(slot)) slot++
  return slot
}

export function stagingPosition(slot: number): [number, number, number] {
  return [2.4 + (slot % slotsPerRow) * slotSpacing, 0.026, -0.93 - Math.floor(slot / slotsPerRow) * slotSpacing]
}
