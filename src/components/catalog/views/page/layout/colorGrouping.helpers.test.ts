import { describe, expect, it } from 'vitest';
import type { IPurchasableOffer } from '../../../../../api';
import { groupColorOffers } from './colorGrouping.helpers';

const offer = (offerId: number, className: string | null, colorIndex = 0): IPurchasableOffer =>
    ({
        offerId,
        product: {
            furnitureData: className ? { className, colorIndex, hasIndexedColor: colorIndex > 0, colors: [0xffffff, 0x100000 + colorIndex] } : null
        }
    }) as unknown as IPurchasableOffer;

const ids = (offers: IPurchasableOffer[]) => offers.map((entry) => entry.offerId);

describe('groupColorOffers', () => {
    it('keeps the order of the page and shows a coloured furni by its lowest colour', () => {
        const page = [offer(1, 'zebra', 3), offer(2, 'apple'), offer(3, 'zebra', 1), offer(4, 'middle', 2)];
        const groups = groupColorOffers(page);

        expect(ids(groups.offers)).toEqual([3, 2, 4]);
        expect(ids(page)).toEqual([1, 2, 3, 4]);
        expect(groups.colorableItems.get('zebra')[1]).toBe(0x100001);
        expect(groups.colorableItems.get('zebra')[3]).toBe(0x100003);
        expect(groups.colorableItems.has('apple')).toBe(false);
    });

    it('shows an offer whose furni is not in the furnidata instead of failing', () => {
        expect(ids(groupColorOffers([offer(1, null), offer(2, 'zebra', 1), { offerId: 3, product: null } as unknown as IPurchasableOffer]).offers)).toEqual([
            1, 2
        ]);
    });
});
