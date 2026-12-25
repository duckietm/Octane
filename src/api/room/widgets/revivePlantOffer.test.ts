import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ links: [] as string[], items: [] as unknown[] }));

vi.mock('@octane/renderer', () => ({
    CreateLinkEvent: (link: string) => mocks.links.push(link),
    GetSessionDataManager: () => ({ getAllFurnitureData: () => mocks.items })
}));

import { openReviveOffer } from './revivePlantOffer';

const item = (specialType: number, customParams: string, purchaseOfferId: number) => ({ specialType, customParams, purchaseOfferId });

describe('openReviveOffer', () => {
    beforeEach(() => {
        mocks.links.length = 0;
    });

    it('opens the shop at the revive product that is for sale', () => {
        mocks.items = [item(20, '16', -1), item(20, '15 1', 5), item(1, '16', 6), item(20, '16', 6477)];
        openReviveOffer();
        expect(mocks.links).toEqual(['catalog/open/offerId/6477']);
    });

    it('does nothing in a hotel that does not sell it', () => {
        mocks.items = [item(20, '16', -1)];
        openReviveOffer();
        expect(mocks.links).toEqual([]);
    });
});
