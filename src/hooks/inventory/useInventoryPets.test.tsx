/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';

const { handlers, removals } = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>(), removals: [] as number[] }));

vi.mock('@octane/renderer', () => ({
    PetAddedToInventoryEvent: class {},
    PetInventoryEvent: class {},
    PetRemovedFromInventory: class {},
    RequestPetsComposer: class {}
}));
vi.mock('@/state/useSharedHook', () => ({ registerSharedHook: vi.fn(), useSharedHook: (hook: () => unknown) => hook() }));
vi.mock('../../api', () => ({
    addSinglePetItem: (petData: { id: number }, list: { petData: unknown }[]) => list.push({ petData }),
    mergePetFragments: vi.fn(),
    processPetFragment: vi.fn(),
    removePetItemById: (id: number, list: { petData: { id: number } }[]) => {
        // Stands for the placement cancel and inventory link the real helper runs for the pet being placed.
        removals.push(id);
        const index = list.findIndex((item) => item.petData.id === id);

        if (index !== -1) list.splice(index, 1);
    },
    SendMessageComposer: vi.fn(),
    UnseenItemCategory: { PET: 3 }
}));
vi.mock('../events', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler) }));
vi.mock('../useSharedVisibility', () => ({ useSharedVisibility: () => ({ isVisible: false, activate: vi.fn(), deactivate: vi.fn() }) }));
vi.mock('./useInventoryUnseenTracker', () => ({ useInventoryUnseenTracker: () => ({ isUnseen: () => false, resetCategory: () => false }) }));

import { PetAddedToInventoryEvent, PetInventoryEvent, PetRemovedFromInventory } from '@octane/renderer';
import { mergePetFragments } from '../../api';
import { useInventoryPets } from './useInventoryPets';

describe('useInventoryPets', () => {
    it('clears the selection when the last pet leaves the inventory', () => {
        const { result } = renderHook(() => useInventoryPets());

        act(() => handlers.get(PetAddedToInventoryEvent)({ getParser: () => ({ pet: { id: 7 } }) }));

        expect(result.current.selectedPet?.petData.id).toBe(7);

        act(() => handlers.get(PetRemovedFromInventory)({ getParser: () => ({ petId: 7 }) }));

        expect(result.current.petItems).toEqual([]);
        expect(result.current.selectedPet).toBeNull();
    });

    it('removes a pet once, so the placement of that pet is cancelled once, also when React runs updaters twice', () => {
        const { result } = renderHook(() => useInventoryPets(), { wrapper: StrictMode });

        act(() => handlers.get(PetAddedToInventoryEvent)({ getParser: () => ({ pet: { id: 9 } }) }));
        removals.length = 0;

        act(() => handlers.get(PetRemovedFromInventory)({ getParser: () => ({ petId: 9 }) }));

        expect(removals).toEqual([9]);
        expect(result.current.petItems).toEqual([]);
    });

    it('reports the list as loaded only once the whole inventory has arrived', () => {
        const { result } = renderHook(() => useInventoryPets());
        const parser = { fragment: new Map(), totalFragments: 2, fragmentNumber: 0 };

        expect(result.current.isLoaded).toBe(false);

        vi.mocked(mergePetFragments).mockReturnValueOnce(null);
        act(() => handlers.get(PetInventoryEvent)({ getParser: () => parser }));

        expect(result.current.isLoaded).toBe(false);

        vi.mocked(mergePetFragments).mockReturnValueOnce(new Map());
        act(() => handlers.get(PetInventoryEvent)({ getParser: () => ({ ...parser, fragmentNumber: 1 }) }));

        expect(result.current.isLoaded).toBe(true);
    });
});
