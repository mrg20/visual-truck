import { assemblies, partsById, type PartId } from './specification'

export type PartVariant = 'original' | 'replacement'
export type InstalledParts = Partial<Record<PartId, PartVariant>>

export type AssemblyAction =
  | { type: 'remove'; id: PartId }
  | { type: 'install'; id: PartId; variant: PartVariant }
  | { type: 'reset' }

export const completeAssembly: InstalledParts = Object.fromEntries(
  assemblies.map(part => [part.id, 'original']),
)

export function accessOrder(id: PartId): PartId[] {
  const ordered = new Set<PartId>()
  const visited = new Set<PartId>([id])

  function visit(target: PartId) {
    const dependents = assemblies.filter(part => part.mount === target).map(part => part.id)
    const blockers = partsById[target].blockedBy ?? []
    for (const part of [...blockers, ...dependents]) {
      if (visited.has(part)) continue
      visited.add(part)
      visit(part)
      ordered.add(part)
    }
  }

  visit(id)
  return [...ordered]
}

export function remainingAccess(id: PartId, installed: InstalledParts): PartId[] {
  return accessOrder(id).filter(part => installed[part])
}

export function missingMount(id: PartId, installed: InstalledParts): PartId | undefined {
  const mount = partsById[id].mount
  return mount && !installed[mount] ? mount : undefined
}

export function updateAssembly(installed: InstalledParts, action: AssemblyAction): InstalledParts {
  if (action.type === 'reset') return completeAssembly
  const { id } = action
  if (remainingAccess(id, installed).length > 0) return installed

  if (action.type === 'install') {
    if (installed[id] || missingMount(id, installed)) return installed
    return { ...installed, [id]: action.variant }
  }

  if (!installed[id]) return installed
  const next = { ...installed }
  delete next[id]
  return next
}
