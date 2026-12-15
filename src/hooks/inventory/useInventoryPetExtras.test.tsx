import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const handlers = new Map<unknown, (event: unknown) => void>();
const sent: unknown[] = [];

vi.mock('../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: (composer: unknown) => sent.push(composer)
}));
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler)
}));

import { PetRetirementResultEvent, RetirePetComposer } from '@octane/renderer';
import { PET_RETIREMENT_TIMEOUT_MS, petLocationFigure, petRetirementErrorText, useInventoryPetExtras } from './useInventoryPetExtras';

describe('pet extras helpers', () => {
    it('builds the figure a placed pet is drawn from', () => {
        expect(petLocationFigure({ typeId: 3, paletteId: 5, color: 'FFAA00' })).toBe('3 5 FFAA00');
    });

    it('explains a refused retirement and says nothing for one that went through', () => {
        expect(petRetirementErrorText(0)).toBe('');
        expect(petRetirementErrorText(3)).toContain('credits');
        expect(petRetirementErrorText(9)).toContain('could not be retired');
    });
});

describe('useInventoryPetExtras retire', () => {
    const retirements = () => sent.filter((composer) => composer instanceof RetirePetComposer) as RetirePetComposer[];

    it('sends one retirement at a time and frees the button on the answer or after a while', () => {
        vi.useFakeTimers();
        sent.length = 0;
        const failed = vi.fn();
        const { result } = renderHook(() => useInventoryPetExtras(false, failed));

        act(() => result.current.retire(7));
        act(() => result.current.retire(7));

        expect(retirements()).toHaveLength(1);

        act(() => handlers.get(PetRetirementResultEvent)?.({ getParser: () => ({ petId: 7, result: 9 }) }));

        expect(result.current.retiringPetId).toBe(-1);
        expect(failed).toHaveBeenCalledWith('The pet could not be retired. Please try again.');

        act(() => result.current.retire(8));
        act(() => {
            vi.advanceTimersByTime(PET_RETIREMENT_TIMEOUT_MS);
        });

        expect(result.current.retiringPetId).toBe(-1);
        vi.useRealTimers();
    });
});
