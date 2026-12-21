import { describe, expect, it } from 'vitest';
import { PURCHASABLE_CLOTHING_WEAR_TIMEOUT_MS, resolvePendingClothingWear } from './PurchasableClothingWear';

const pending = { furniName: 'clothing_nfttophat', figure: 'hd-180-1.ha-4972-62', gender: 'M', requestedAt: 1000 };

describe('resolvePendingClothingWear', () => {
    it('wears the look once the server lists the furni as bound', () => {
        expect(resolvePendingClothingWear(pending, ['clothing_gatsby', 'clothing_nfttophat'], 1500)).toBe('wear');
    });

    it('keeps waiting for a list that does not name the furni yet', () => {
        expect(resolvePendingClothingWear(pending, ['clothing_gatsby'], 1500)).toBe('wait');
        expect(resolvePendingClothingWear(pending, null, 1500)).toBe('wait');
    });

    it('drops a request that is too old or has nothing to wear', () => {
        expect(resolvePendingClothingWear(pending, ['clothing_nfttophat'], 1000 + PURCHASABLE_CLOTHING_WEAR_TIMEOUT_MS + 1)).toBe('drop');
        expect(resolvePendingClothingWear(null, ['clothing_nfttophat'], 1500)).toBe('drop');
        expect(resolvePendingClothingWear({ ...pending, figure: '' }, ['clothing_nfttophat'], 1500)).toBe('drop');
    });
});
