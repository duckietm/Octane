import { describe, expect, it, vi } from 'vitest';

vi.mock('../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: vi.fn()
}));

import { petLocationFigure, petRetirementErrorText } from './useInventoryPetExtras';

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
