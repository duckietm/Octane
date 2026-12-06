import { describe, expect, it, vi } from 'vitest';

vi.mock('../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: vi.fn()
}));
vi.mock('../events', () => ({ useMessageEvent: vi.fn() }));

import {
    isPrivateMarketplaceEnabled,
    privateBuyErrorText,
    privateOfferErrorText,
    privateOfferFriendNames,
    privateOfferItems,
    privateOfferTimeText,
    visiblePrivateOffers
} from './usePrivateMarketplace';

const group = (name: string, sellable: boolean, id = 1) => ({ name, isSellable: sellable, getLastItem: () => ({ id }) }) as never;

describe('private marketplace helpers', () => {
    it('is off by default', () => {
        expect(isPrivateMarketplaceEnabled()).toBe(false);
    });

    it('names every refusal of an offer', () => {
        expect(privateOfferErrorText(0)).toBe('');
        expect(privateOfferErrorText(2)).toBe('There is no player with that name.');
        expect(privateOfferErrorText(3)).toBe('You can only make a private offer to one of your friends.');
        expect(privateOfferErrorText(99)).toBe('The offer could not be made. Please try again.');
    });

    it('names a refused purchase', () => {
        expect(privateBuyErrorText(1)).toBe('');
        expect(privateBuyErrorText(4)).toBe('You do not have enough credits to buy this.');
        expect(privateBuyErrorText(2)).toBe('This offer is no longer available.');
    });

    it('says how long an offer stands', () => {
        expect(privateOfferTimeText(90)).toBe('2 h left');
        expect(privateOfferTimeText(5)).toBe('5 min left');
    });

    it('offers only sellable furni, by name', () => {
        const items = privateOfferItems([group('Zebra', true), group('Lamp', false), group('Apple', true)]);

        expect(items.map((item: { name: string }) => item.name)).toEqual(['Apple', 'Zebra']);
        expect(privateOfferItems(null)).toEqual([]);
    });
});

describe('private offers search and sort', () => {
    const offer = (offerId: number, price: number, minutesLeft: number, sellerName: string, spriteId: number) => ({
        offerId,
        price,
        furniType: 1,
        spriteId,
        sellerName,
        minutesLeft
    });
    const offers = [offer(1, 50, 300, 'Anna', 10), offer(2, 20, 30, 'Bob', 11), offer(3, 50, 90, 'Cleo', 12)];
    const names: Record<number, string> = { 10: 'Throne', 11: 'Dragon Lamp', 12: 'Club Sofa' };
    const nameOf = (o: { spriteId: number }) => names[o.spriteId];
    const ids = (list: { offerId: number }[]) => list.map((o) => o.offerId);

    it('keeps the server order for newest and sorts by price or time left', () => {
        expect(ids(visiblePrivateOffers(offers, '', 'newest', nameOf))).toEqual([1, 2, 3]);
        expect(ids(visiblePrivateOffers(offers, '', 'price_low', nameOf))).toEqual([2, 1, 3]);
        expect(ids(visiblePrivateOffers(offers, '', 'price_high', nameOf))).toEqual([1, 3, 2]);
        expect(ids(visiblePrivateOffers(offers, '', 'ending', nameOf))).toEqual([2, 3, 1]);
    });

    it('searches the furni name and the seller', () => {
        expect(ids(visiblePrivateOffers(offers, 'lamp', 'newest', nameOf))).toEqual([2]);
        expect(ids(visiblePrivateOffers(offers, ' cle ', 'newest', nameOf))).toEqual([3]);
        expect(visiblePrivateOffers(offers, 'nothing', 'newest', nameOf)).toEqual([]);
        expect(offers.map((o) => o.offerId)).toEqual([1, 2, 3]);
    });

    it('suggests at most six friends, an exact match first', () => {
        const friends = ['Bobby', 'Rob', 'bob', 'Bobo', 'Ann', 'Bob2', 'Bob3', 'Bob4', 'Bob5'];

        expect(privateOfferFriendNames(friends, 'Bob')).toEqual(['bob', 'Bob2', 'Bob3', 'Bob4', 'Bob5', 'Bobby']);
        expect(privateOfferFriendNames(friends, 'ob')).toEqual(['bob', 'Bob2', 'Bob3', 'Bob4', 'Bob5', 'Bobby']);
        expect(privateOfferFriendNames(['Ann', 'Zed'], '')).toEqual(['Ann', 'Zed']);
        expect(privateOfferFriendNames(['Ann'], 'x')).toEqual([]);
    });
});
