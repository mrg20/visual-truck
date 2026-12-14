import { describe, expect, it } from 'vitest'
import { accessOrder, completeAssembly, remainingAccess, updateAssembly } from './assembly'
import { assemblies } from './specification'
import { nextStagingSlot, stagingPosition } from './staging'

describe('removed parts staging', () => {
  it('uses the first free slot while keeping staged parts in their assigned places', () => {
    expect(nextStagingSlot({})).toBe(0)
    const staged = { seat: { variant: 'original', slot: 0 }, battery: { variant: 'replacement', slot: 2 } } as const
    expect(nextStagingSlot(staged)).toBe(1)
    expect(stagingPosition(nextStagingSlot(staged))).not.toEqual(stagingPosition(staged.battery.slot))
  })

  it('assigns a distinct placement to all editable assemblies', () => {
    const positions = assemblies.map((_, slot) => stagingPosition(slot).join(','))
    expect(new Set(positions).size).toBe(assemblies.length)
  })
})

describe('truck assembly', () => {
  it('clears the seat and cover before removing the battery', () => {
    expect(remainingAccess('battery', completeAssembly)).toEqual(['seat', 'cover'])
    expect(updateAssembly(completeAssembly, { type: 'remove', id: 'battery' })).toBe(completeAssembly)
    const withoutSeat = updateAssembly(completeAssembly, { type: 'remove', id: 'seat' })
    expect(remainingAccess('battery', withoutSeat)).toEqual(['cover'])
  })

  it('holds a component off the truck when its mounting point is absent', () => {
    const withoutSeat = updateAssembly(completeAssembly, { type: 'remove', id: 'seat' })
    const withoutCover = updateAssembly(withoutSeat, { type: 'remove', id: 'cover' })
    expect(updateAssembly(withoutCover, { type: 'install', id: 'seat', variant: 'replacement' })).toBe(withoutCover)
  })

  it.each(assemblies)('replaces $name and restores the access parts in reverse order', ({ id }) => {
    const access = accessOrder(id)
    let installed = completeAssembly

    for (const component of [...access, id]) {
      installed = updateAssembly(installed, { type: 'remove', id: component })
      expect(installed[component]).toBeUndefined()
    }

    installed = updateAssembly(installed, { type: 'install', id, variant: 'replacement' })
    expect(installed[id]).toBe('replacement')

    for (const component of access.reverse()) {
      installed = updateAssembly(installed, { type: 'install', id: component, variant: 'original' })
      expect(installed[component]).toBe('original')
    }

    expect(installed).toEqual({ ...completeAssembly, [id]: 'replacement' })
  })
})
