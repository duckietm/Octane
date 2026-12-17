/* @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { getDeletableAmount, INVENTORY_DELETE_MAX_AMOUNT } from './InventoryUtilities';

describe('getDeletableAmount', () => {
    it('never offers more than the emulator deletes in one request', () => {
        expect(INVENTORY_DELETE_MAX_AMOUNT).toBe(1000);
        expect(getDeletableAmount(2500)).toBe(1000);
        expect(getDeletableAmount(12)).toBe(12);
        expect(getDeletableAmount(0)).toBe(1);
    });
});
