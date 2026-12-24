/* @vitest-environment jsdom */

import { CreateLinkEvent, GetSessionDataManager, type MarketplaceConfigurationMessageParser } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    privateEnabled: false as boolean,
    send: vi.fn(),
    showConfirm: vi.fn(),
    simpleAlert: vi.fn(),
    handlers: new Map<unknown, (event: unknown) => void>(),
    configuration: null as Partial<MarketplaceConfigurationMessageParser> | null
}));

vi.mock('@octane/renderer', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@octane/renderer')>();
    const composer = (name: string) =>
        class {
            public readonly name = name;
            public readonly args: unknown[];
            constructor(...args: unknown[]) {
                this.args = args;
            }
        };
    const event = (name: string) =>
        class {
            public static readonly eventName = name;
        };

    return {
        ...actual,
        BuyMarketplaceOfferMessageComposer: composer('buy'),
        BuyNftMarketplaceOfferComposer: composer('buyNft'),
        GetMarketplaceOffersMessageComposer: composer('getOffers'),
        GetMarketplaceOwnOffersMessageComposer: composer('getOwnOffers'),
        CancelMarketplaceOfferMessageComposer: composer('cancel'),
        CancelAllMarketplaceOffersMessageComposer: composer('cancelAll'),
        ClearOwnMarketplaceHistoryMessageComposer: composer('clearHistory'),
        RedeemMarketplaceOfferCreditsMessageComposer: composer('redeem'),
        MarketPlaceOffersEvent: event('offers'),
        MarketplaceBuyOfferResultEvent: event('buyResult'),
        NftMarketplaceBuyResultEvent: event('nftBuyResult'),
        MarketplaceOwnOffersEvent: event('ownOffers'),
        MarketplaceCancelOfferResultEvent: event('cancelResult'),
        MarketplaceCancelAllOffersResultEvent: event('cancelAllResult'),
        MarketplaceClearOwnHistoryResultEvent: event('clearHistoryResult')
    };
});

vi.mock('../../../../../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../../../../../api')>();

    return {
        ...actual,
        GetImageIconUrlForProduct: (_type: string, id: number) => `icon://${id}`,
        SendMessageComposer: mocks.send
    };
});

vi.mock('../../../../../../hooks', () => ({
    isPrivateMarketplaceEnabled: () => mocks.privateEnabled === true,
    useMarketplaceConfiguration: () => ({ data: mocks.configuration ?? { displayTime: 7 } }),
    useMarketplaceItemStats: () => null,
    useNftMarketplaceItemStats: () => null,
    useMessageEvent: (type: { eventName: string }, handler: (event: unknown) => void) => {
        mocks.handlers.set(type.eventName, handler);
    },
    useNotificationActions: () => ({ showConfirm: mocks.showConfirm, simpleAlert: mocks.simpleAlert }),
    usePurse: () => ({ getCurrencyAmount: () => 1000 })
}));

import { CatalogLayoutMarketplaceOwnItemsView } from './CatalogLayoutMarketplaceOwnItemsView';
import { CatalogLayoutMarketplacePublicItemsView } from './CatalogLayoutMarketplacePublicItemsView';

const emit = (name: string, parser: object) => act(() => mocks.handlers.get(name)({ getParser: () => parser }));

const offer = (offerId: number, furniId: number, extra: object = {}) => ({
    offerId,
    furniId,
    furniType: 1,
    extraData: '',
    stuffData: null,
    price: 25,
    status: 1,
    averagePrice: 20,
    offerCount: 3,
    timeLeftMinutes: 125,
    ...extra
});

const sent = (name: string) => mocks.send.mock.calls.map((call) => call[0]).filter((composer) => composer.name === name);

const confirmation = () => document.querySelector<HTMLElement>('.octane-catalog-purchase-confirm');
const confirmPurchase = () => fireEvent.click(document.querySelector('.octane-catalog-purchase-confirm-button.is-buy'));

describe('marketplace catalog pages', () => {
    it('asks again with the new price when somebody else bought the cheapest one first', () => {
        render(<CatalogLayoutMarketplacePublicItemsView page={null} hideNavigation={null} />);
        emit('offers', { offers: [offer(1, 2270)], totalItemsFound: 1 });

        fireEvent.click(screen.getByRole('button', { name: 'Buy' }));
        confirmPurchase();
        emit('buyResult', { result: 3, offerId: 9, newPrice: 40, requestedOfferId: 1 });

        expect(within(confirmation()).getByText('Price: 40 Credits')).toBeTruthy();
        expect(sent('buy')).toHaveLength(1);

        confirmPurchase();
        expect(sent('buy').at(-1).args).toEqual([9]);
    });

    it('buys nothing when the confirmation is cancelled', () => {
        render(<CatalogLayoutMarketplacePublicItemsView page={null} hideNavigation={null} />);
        emit('offers', { offers: [offer(1, 2270)], totalItemsFound: 1 });

        fireEvent.click(screen.getByRole('button', { name: 'Buy' }));
        fireEvent.click(document.querySelector('.octane-catalog-purchase-confirm-button.is-cancel'));

        expect(confirmation()).toBeNull();
        expect(sent('buy')).toHaveLength(0);
    });

    it('says when an own offer was sold', () => {
        const soldAt = Date.UTC(2026, 11, 20, 12, 0);

        render(<CatalogLayoutMarketplaceOwnItemsView page={null} hideNavigation={null} />);
        fireEvent.click(screen.getAllByRole('combobox')[0]);
        fireEvent.click(screen.getByRole('option', { name: 'SOLD' }));
        emit('ownOffers', { creditsWaiting: 0, offers: [offer(1, 2270, { status: 2, statusTime: soldAt })] });

        expect(screen.getByTestId('marketplace-own-row').textContent).toContain(`Sold: ${new Date(soldAt).toLocaleString()}`);
    });

    beforeEach(() => {
        mocks.send.mockClear();
        mocks.showConfirm.mockClear();
        mocks.simpleAlert.mockClear();
        mocks.handlers.clear();
        mocks.configuration = null;
        mocks.privateEnabled = false;
        vi.mocked(GetSessionDataManager).mockReturnValue({
            getFloorItemData: (id: number) => (id === 2270 ? { name: 'Troon', className: 'throne', description: 'Voor belangrijke Habbis' } : null),
            getWallItemData: () => null
        } as unknown as ReturnType<typeof GetSessionDataManager>);
    });

    afterEach(() => {
        vi.useRealTimers();
        cleanup();
        vi.mocked(GetSessionDataManager).mockReset();
    });

    it('searches by activity on open and lists rows with the furnidata name, icon and AIR texts', () => {
        render(<CatalogLayoutMarketplacePublicItemsView page={null} hideNavigation={null} />);

        expect(sent('getOffers')[0].args).toEqual([-1, -1, '', 3, true, 0]);
        expect(screen.getByTestId('marketplace-status').textContent).toBe('Searching...');

        emit('offers', { offers: [offer(1, 2270), offer(2, 2270, { averagePrice: 0 })], totalItemsFound: 2 });

        const rows = screen.getAllByTestId('marketplace-public-row');

        expect(rows).toHaveLength(2);
        expect(within(rows[0]).getByText('Troon')).toBeTruthy();
        expect(rows[0].textContent).not.toContain('roomItem.name');
        expect(rows[0].querySelector('img').getAttribute('src')).toBe('icon://2270');
        expect(within(rows[0]).getByText('Price: 25 Credits (Average: 20)')).toBeTruthy();
        expect(rows[1].querySelector('.marketplace-row-price').textContent).toBe('Price: 25 Credits (Average:  - )');
        expect(within(rows[0]).getByText('Offers: 3')).toBeTruthy();
        expect(screen.getByTestId('marketplace-status').textContent).toBe('2 furni found');
    });

    it('switches tabs with their sort types and searches the advanced form only on its button', () => {
        render(<CatalogLayoutMarketplacePublicItemsView page={null} hideNavigation={null} />);

        fireEvent.click(screen.getByRole('tab', { name: 'By value' }));
        expect(sent('getOffers').at(-1).args).toEqual([-1, -1, '', 1, true, 0]);

        fireEvent.click(screen.getByRole('tab', { name: 'Advanced' }));
        expect(sent('getOffers')).toHaveLength(2);

        fireEvent.change(screen.getByLabelText('Search furni...'), { target: { value: 'troon' } });
        fireEvent.change(document.querySelector('.marketplace-search-input.is-min input'), { target: { value: '1a0' } });
        fireEvent.click(screen.getByRole('checkbox'));
        expect(sent('getOffers').at(-1).args).toEqual([10, -1, 'troon', 1, false, 0]);

        fireEvent.click(screen.getByRole('button', { name: 'Search' }));
        expect(sent('getOffers').at(-1).args).toEqual([10, -1, 'troon', 1, false, 0]);
        expect(sent('getOffers')).toHaveLength(4);
    });

    it('keeps the furni layout without the Type menu while the Collectibles marketplace is off', () => {
        render(<CatalogLayoutMarketplacePublicItemsView page={null} hideNavigation={null} />);

        expect(screen.queryByRole('combobox', { name: 'Type' })).toBeNull();
        expect(document.querySelector('.octane-marketplace-search-container.has-offer-source')).toBeNull();
    });

    it("filters by AIR's Type menu and buys a collectible by its product code for emeralds", () => {
        mocks.configuration = { displayTime: 7, nftEnabled: true };
        render(<CatalogLayoutMarketplacePublicItemsView page={null} hideNavigation={null} />);

        expect(document.querySelector('.octane-marketplace-search-container.has-offer-source')).not.toBeNull();

        fireEvent.click(screen.getByRole('combobox', { name: 'Type' }));
        fireEvent.click(screen.getByRole('option', { name: 'Collectibles' }));
        expect(sent('getOffers').at(-1).args).toEqual([-1, -1, '', 3, true, 1]);

        emit('offers', {
            offers: [offer(41, 2270, { furniType: 5, productCode: 'nft_throne', nftFurniType: 1, price: 100, averagePrice: 90 })],
            totalItemsFound: 1
        });

        const row = screen.getByTestId('marketplace-public-row');
        expect(within(row).getByText('Troon')).toBeTruthy();
        expect(within(row).getByText('Price: 100 Emeralds (Average: 90)')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Buy' }));
        expect(within(confirmation()).getByText('Price: 100 Emeralds')).toBeTruthy();

        confirmPurchase();
        expect(sent('buyNft')[0].args).toEqual(['nft_throne', 100]);
        expect(sent('buy')).toHaveLength(0);

        emit('nftBuyResult', { result: 'NOT_ENOUGH_EMERALDS', offerId: 41, price: 100 });
        expect(mocks.simpleAlert.mock.calls.at(-1)[4]).toBe('Not enough Emeralds');

        emit('nftBuyResult', { result: 'OWN_OFFER', offerId: 0, price: 0 });
        expect(mocks.simpleAlert.mock.calls.at(-1)[0]).toBe('This is your own offer. You cannot buy your own Collectible.');

        // A success searches again with the same filter.
        fireEvent.click(screen.getByRole('button', { name: 'Buy' }));
        confirmPurchase();
        emit('nftBuyResult', { result: 'SUCCESS', offerId: 41, price: 100 });
        expect(sent('getOffers').at(-1).args).toEqual([-1, -1, '', 3, true, 1]);
    });

    it('opens the details panel from "Furni info" and buys through the confirmation', () => {
        render(<CatalogLayoutMarketplacePublicItemsView page={null} hideNavigation={null} />);
        emit('offers', { offers: [offer(1, 2270)], totalItemsFound: 1 });

        fireEvent.click(screen.getByRole('button', { name: 'Furni info' }));
        expect(document.querySelector('.octane-marketplace-offer-details').textContent).toContain('Troon');

        fireEvent.click(screen.getByRole('button', { name: 'Back to the Marketplace' }));
        fireEvent.click(screen.getByRole('button', { name: 'Buy' }));
        expect(within(confirmation()).getByText('Troon')).toBeTruthy();
        expect(within(confirmation()).getByText('Average price in last 7 days: 20 Credits')).toBeTruthy();
        expect(within(confirmation()).getByText('Offers: 3')).toBeTruthy();
        expect(sent('buy')).toHaveLength(0);

        confirmPurchase();
        expect(sent('buy')[0].args).toEqual([1]);

        emit('buyResult', { result: 1 });
        expect(sent('getOffers').at(-1).args).toEqual([-1, -1, '', 3, true, 0]);
    });

    it("ignores a purchase result it did not ask for (the private marketplace's buy)", () => {
        render(<CatalogLayoutMarketplacePublicItemsView page={null} hideNavigation={null} />);
        emit('offers', { offers: [offer(1, 2270)], totalItemsFound: 1 });

        const searches = sent('getOffers').length;

        emit('buyResult', { result: 2, offerId: 0, newPrice: 0, requestedOfferId: 1 });
        emit('buyResult', { result: 1 });

        expect(mocks.simpleAlert).not.toHaveBeenCalled();
        expect(sent('getOffers')).toHaveLength(searches);
        expect(screen.getByRole('button', { name: 'Buy' })).toBeTruthy();
    });

    it('shows the own offers per category with their state texts, cancel and the bottom actions', () => {
        vi.useFakeTimers();
        render(<CatalogLayoutMarketplaceOwnItemsView page={null} hideNavigation={null} />);

        expect(sent('getOwnOffers')).toHaveLength(1);

        emit('ownOffers', {
            creditsWaiting: 40,
            offers: [offer(1, 2270), offer(2, 2270, { status: 2 }), offer(3, 2270, { status: 3 })]
        });

        expect(screen.getByTestId('marketplace-own-info').textContent).toContain('Credits earned: 40');

        let rows = screen.getAllByTestId('marketplace-own-row');

        expect(rows).toHaveLength(1);
        expect(within(rows[0]).getByText('Troon')).toBeTruthy();
        expect(within(rows[0]).getByText('Voor belangrijke Habbis')).toBeTruthy();
        expect(within(rows[0]).getByText('Time left: 2 hours 5 minutes')).toBeTruthy();

        fireEvent.click(within(rows[0]).getByRole('button', { name: 'Cancel' }));
        expect(sent('cancel')[0].args).toEqual([1]);

        fireEvent.click(screen.getByRole('button', { name: 'Recall all' }));
        act(() => mocks.showConfirm.mock.calls[0][1]());
        expect(sent('cancelAll')).toHaveLength(1);

        fireEvent.click(screen.getByRole('combobox'));
        fireEvent.click(screen.getByRole('option', { name: 'SOLD' }));
        expect(sent('getOwnOffers')).toHaveLength(2);

        emit('ownOffers', { creditsWaiting: 40, offers: [offer(1, 2270), offer(2, 2270, { status: 2 })] });
        rows = screen.getAllByTestId('marketplace-own-row');
        expect(rows).toHaveLength(1);
        expect(within(rows[0]).getByText('This furni has been sold!')).toBeTruthy();
        expect(within(rows[0]).queryByRole('button')).toBeNull();

        act(() => vi.advanceTimersByTime(2100));
        fireEvent.click(screen.getByRole('button', { name: 'Mark as seen' }));
        act(() => mocks.showConfirm.mock.calls.at(-1)[1]());
        expect(sent('clearHistory')[0].args).toEqual([2]);

        const listsBefore = sent('getOwnOffers').length;
        fireEvent.click(screen.getByRole('button', { name: 'Collect credits' }));
        expect(sent('redeem')).toHaveLength(1);
        // The server's own list follows, so a refused redeem does not leave the credits shown as collected.
        expect(sent('getOwnOffers')).toHaveLength(listsBefore + 1);
    });

    it('filters the own offers by the search field', () => {
        vi.mocked(GetSessionDataManager).mockReturnValue({
            getFloorItemData: (id: number) => ({ 1: { name: 'Troon', className: 'throne' }, 2: { name: 'Bank', className: 'sofa' } })[id] ?? null,
            getWallItemData: () => null
        } as unknown as ReturnType<typeof GetSessionDataManager>);

        render(<CatalogLayoutMarketplaceOwnItemsView page={null} hideNavigation={null} />);
        emit('ownOffers', { creditsWaiting: 0, offers: [offer(1, 1), offer(2, 2)] });

        fireEvent.change(screen.getByLabelText('Search...'), { target: { value: 'BANK' } });
        expect(screen.getAllByTestId('marketplace-own-row')).toHaveLength(2);

        fireEvent.keyDown(screen.getByLabelText('Search...'), { key: 'Enter' });
        expect(screen.getAllByTestId('marketplace-own-row')).toHaveLength(1);
        expect(screen.getByTestId('marketplace-status').textContent).toBe('1 furni found');

        fireEvent.click(screen.getByRole('button', { name: 'clear' }));
        expect(screen.getAllByTestId('marketplace-own-row')).toHaveLength(2);
    });

    it('opens the private offers from the own offers page while they are on', () => {
        render(<CatalogLayoutMarketplaceOwnItemsView page={null} hideNavigation={null} />);
        expect(screen.queryByRole('button', { name: 'Private offers' })).toBeNull();
        cleanup();

        mocks.privateEnabled = true;
        render(<CatalogLayoutMarketplaceOwnItemsView page={null} hideNavigation={null} />);
        fireEvent.click(screen.getByRole('button', { name: 'Private offers' }));

        expect(CreateLinkEvent).toHaveBeenCalledWith('marketplace-private/show');
    });
});
