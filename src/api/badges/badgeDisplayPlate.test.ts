import { describe, expect, it, vi } from 'vitest';

vi.mock('../utils/LocalizeText', () => ({ LocalizeText: (key: string) => key }));

import { getBadgeDisplayPlate, getBadgeDisplayRarityLine } from './badgeDisplayPlate';

describe('badge display plate (AIR FurnitureBadgeDisplayWidgetHandler)', () => {
    it('is gold for a unique badge and silver without a tint for a common one', () => {
        expect(getBadgeDisplayPlate(6, false)).toEqual({ color: '1', tint: null });
        expect(getBadgeDisplayPlate(0, false)).toEqual({ color: '2', tint: null });
    });

    it('tints silver by rarity, uncommon only when the hotel counts it', () => {
        expect(getBadgeDisplayPlate(1, false).tint).toBeNull();
        expect(getBadgeDisplayPlate(1, true).tint).toMatch(/^#[0-9a-f]{6}$/);
        expect(getBadgeDisplayPlate(2, false).tint).toBe('#a9faa5');
    });

    it('names the rarity and how many own it', () => {
        expect(getBadgeDisplayRarityLine(2, 12, false)).toBe('Rare Badge - Owned by 12 players');
        expect(getBadgeDisplayRarityLine(0, 5000, false)).toBe('Common Badge');
    });
});
