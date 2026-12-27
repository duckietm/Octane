import { describe, expect, it } from 'vitest';
import { clampUpgradeQuantity } from './chestUpgradeQuantity';

describe('clampUpgradeQuantity', () => {
    it('keeps a pick that still fits', () => {
        expect(clampUpgradeQuantity(3, 8)).toBe(3);
    });

    it('lowers a pick to the upgrades left after a purchase', () => {
        expect(clampUpgradeQuantity(5, 2)).toBe(2);
    });

    it('offers every level that is left, and never less than one', () => {
        expect(clampUpgradeQuantity(12, 19)).toBe(12);
        expect(clampUpgradeQuantity(4, 0)).toBe(1);
    });
});
