/* @vitest-environment jsdom */
import {
    BuildersClubFurniCountMessageEvent,
    CatalogPublishedMessageEvent,
    GetSessionDataManager,
    type IRoomUserData,
    LimitedEditionSoldOutEvent,
    type NodeData,
    ProductOfferEvent,
    PurchaseNotAllowedMessageEvent,
    PurchaseOKMessageEvent,
    RoomEngineObjectEvent,
    RoomEngineObjectPlacedEvent,
    RoomEngineObjectPlacedOnUserEvent,
    RoomObjectType,
    RoomSessionEvent,
    UserSubscriptionEvent
} from '@octane/renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogNode, CatalogPage, CatalogType, DispatchUiEvent, type ICatalogNode, type IPurchasableOffer, PageLocalization, SearchResult } from '../../api';
import { CatalogInitGiftEvent } from '../../events';
import { mockEventDispatcher } from '../../octane-renderer.mock';
import { useBuildersClubPlaceMoreStore } from './buildersClubPlaceMore';
import { INITIAL_CATALOG_UI_STATE, useCatalogStore } from './catalogStore';
import { useCatalogEffects } from './useCatalogEffects';
import { catalogIndexKey, catalogPageKey } from './useCatalogQueries';

type DroppedOnUser = Pick<IRoomUserData, 'type' | 'webID' | 'name'>;

const session = vi.hoisted(() => ({ room: null as { userDataManager: { getUserDataByIndex: () => DroppedOnUser | null } } | null }));

vi.mock('../events', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../events')>();

    return {
        ...actual,
        useConnectionState: () => ({
            phase: 'connected',
            reconnectAttempt: 0,
            maxReconnectAttempts: 7,
            authenticated: true,
            closeCode: null,
            closeReason: ''
        })
    };
});
vi.mock('../notification', () => ({ useNotificationActions: () => ({ simpleAlert: vi.fn(), showConfirm: vi.fn() }) }));
vi.mock('./useCatalogPlaceMultipleItems', () => ({ useCatalogPlaceMultipleItems: () => [false, vi.fn()] }));
vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();

    return {
        ...actual,
        DispatchUiEvent: vi.fn(),
        GetRoomSession: () => session.room,
        GetProductDataForLocalization: () => ({ id: 1 }),
        GetFurnitureData: () => ({ className: 'chair', id: 10 })
    };
});

type ParsedEvent = { type: string; getParser: () => unknown };

const makeEvent = (klass: new (...args: never[]) => unknown, parser: unknown) => {
    const event = new (klass as unknown as new () => ParsedEvent)();
    event.getParser = () => parser;

    return event;
};

const node = (pageId: number, pageName: string, parent: ICatalogNode | null, offerIds: number[] = []) => {
    const created = new CatalogNode(
        { visible: true, icon: 0, pageId, parentId: parent?.pageId ?? -1, pageName, localization: pageName, children: [], offerIds } as unknown as NodeData,
        parent ? parent.depth + 1 : 0,
        parent
    );

    if (parent) parent.addChild(created);

    return created;
};

let client: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    useCatalogStore.setState({ ...INITIAL_CATALOG_UI_STATE });
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const productOfferParser = (offerId: number) => ({
    offer: {
        offerId,
        localizationId: 'chair',
        rent: false,
        priceCredits: 1,
        priceActivityPoints: 0,
        priceActivityPointsType: 0,
        giftable: false,
        clubLevel: 0,
        products: [
            {
                productType: 's',
                furniClassId: 10,
                extraParam: '',
                productCount: 1,
                uniqueLimitedItem: false,
                uniqueLimitedSeriesSize: 0,
                uniqueLimitedItemsLeft: 0
            }
        ],
        bundlePurchaseAllowed: false,
        itemIds: '',
        haveOffer: false
    }
});

describe('useCatalogEffects', () => {
    it('keeps what is left of a limited offer live without touching the page', () => {
        const parser = productOfferParser(5);

        Object.assign(parser.offer.products[0], { uniqueLimitedItem: true, uniqueLimitedSeriesSize: 100, uniqueLimitedItemsLeft: 42 });
        useCatalogStore.setState({ currentOffer: { offerId: 5, isLazy: false } as unknown as IPurchasableOffer, pageId: 2 });
        renderHook(() => useCatalogEffects(), { wrapper });

        const before = useCatalogStore.getState().currentOffer;

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(ProductOfferEvent, parser)));

        expect(useCatalogStore.getState().limitedItemsLeft).toEqual({ 5: 42 });
        expect(useCatalogStore.getState().currentOffer).toBe(before);
    });

    it('reads the shop anew when club membership is bought and goes back to the page left for it', () => {
        const root = node(-1, 'root', null);

        node(2, 'chairs', root);
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        client.setQueryData(catalogPageKey(CatalogType.NORMAL, 9), { page: null, frontPageItems: [], offerId: -1 });
        useCatalogStore.setState({ isVisible: true, pageId: 9, pageBeforeClub: 2 });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(UserSubscriptionEvent, { responseType: 0 })));
        expect(useCatalogStore.getState().pageId).toBe(9);

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(UserSubscriptionEvent, { responseType: 2 })));

        expect(client.getQueryState(catalogPageKey(CatalogType.NORMAL, 9)).isInvalidated).toBe(true);
        expect(useCatalogStore.getState().pageId).toBe(2);
        expect(useCatalogStore.getState().pageBeforeClub).toBe(-1);
    });

    describe('a shop furni dropped on a player', () => {
        const drop = (userData: DroppedOnUser | null, giftable = true, droppedObjectId = -5) => {
            vi.mocked(GetSessionDataManager).mockReturnValue({ userId: 1 } as never);
            session.room = { userDataManager: { getUserDataByIndex: () => userData } };
            useCatalogStore.setState({
                objectMoverRequested: true,
                purchasableOffer: { offerId: 5, giftable, page: { pageId: 2 }, product: {} } as unknown as IPurchasableOffer,
                isVisible: false
            });
            renderHook(() => useCatalogEffects(), { wrapper });

            const event = new RoomEngineObjectPlacedOnUserEvent(RoomEngineObjectEvent.PLACED_ON_USER, 9, 3, 100, droppedObjectId, 10);

            act(() => mockEventDispatcher.dispatchEvent(event));
        };

        const gifts = () =>
            vi
                .mocked(DispatchUiEvent)
                .mock.calls.map(([event]) => event)
                .filter((event) => event instanceof CatalogInitGiftEvent);

        it('opens the gift wrapping for that player', () => {
            drop({ type: RoomObjectType.USER, webID: 2, name: 'Test 1' });

            expect(gifts()).toHaveLength(1);
            expect(gifts()[0]).toMatchObject({ pageId: 2, offerId: 5, receiverName: 'Test 1' });
            expect(useCatalogStore.getState()).toMatchObject({ objectMoverRequested: false, isVisible: true });
        });

        it.each([
            ['the player themselves', { type: RoomObjectType.USER, webID: 1, name: 'Test 1' }, true],
            ['a pet', { type: RoomObjectType.PET, webID: 2, name: 'Test 1' }, true],
            ['a player, but it cannot be a gift', { type: RoomObjectType.USER, webID: 2, name: 'Test 1' }, false]
        ])('only brings the shop back for %s', (_who, userData, giftable) => {
            drop(userData, giftable);

            expect(gifts()).toHaveLength(0);
            expect(useCatalogStore.getState()).toMatchObject({ objectMoverRequested: false, isVisible: true });
        });

        it('leaves another placement alone', () => {
            drop({ type: RoomObjectType.USER, webID: 2, name: 'Test 1' }, true, 77);

            expect(gifts()).toHaveLength(0);
            expect(useCatalogStore.getState().objectMoverRequested).toBe(true);
        });
    });

    it('binds the query client and creates one room previewer', () => {
        const { unmount } = renderHook(() => useCatalogEffects(), { wrapper });

        expect(useCatalogStore.getState().roomPreviewer).not.toBeNull();

        unmount();

        expect(useCatalogStore.getState().roomPreviewer).toBeNull();
    });

    it('a catalog publish invalidates the index and the pages', () => {
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: {} as ICatalogNode, offersToNodes: new Map() });
        client.setQueryData(catalogPageKey(CatalogType.NORMAL, 2), { page: null, frontPageItems: [], offerId: -1 });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(CatalogPublishedMessageEvent, {})));

        expect(client.getQueryState(catalogIndexKey(CatalogType.NORMAL)).isInvalidated).toBe(true);
        expect(client.getQueryState(catalogPageKey(CatalogType.NORMAL, 2)).isInvalidated).toBe(true);
    });

    it('a purchase or a sold-out invalidates the current page', () => {
        client.setQueryData(catalogPageKey(CatalogType.NORMAL, 2), { page: null, frontPageItems: [], offerId: -1 });
        useCatalogStore.setState({ pageId: 2 });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(PurchaseOKMessageEvent, { offer: {} })));
        expect(client.getQueryState(catalogPageKey(CatalogType.NORMAL, 2)).isInvalidated).toBe(true);

        client.setQueryData(catalogPageKey(CatalogType.NORMAL, 2), { page: null, frontPageItems: [], offerId: -1 });
        act(() => mockEventDispatcher.dispatchEvent(makeEvent(LimitedEditionSoldOutEvent, {})));
        expect(client.getQueryState(catalogPageKey(CatalogType.NORMAL, 2)).isInvalidated).toBe(true);
    });

    it('a drop of another placement is no purchase of the offer the catalogue dragged before', () => {
        const resetPlacedOfferData = vi.fn();
        useCatalogStore.setState({ objectMoverRequested: true, purchasableOffer: { offerId: 40 } as never, resetPlacedOfferData });
        renderHook(() => useCatalogEffects(), { wrapper });

        // An inventory furni (a positive id) took the cursor after the catalogue's -40.
        act(() => mockEventDispatcher.dispatchEvent({ type: RoomEngineObjectPlacedEvent.PLACED, objectId: 9, placedInRoom: true } as never));

        expect(resetPlacedOfferData).not.toHaveBeenCalled();
        expect(useCatalogStore.getState().objectMoverRequested).toBe(false);
        expect(useCatalogStore.getState().purchasableOffer).toBeNull();
    });

    it('asks to buy a shop furni dropped in the room', () => {
        useCatalogStore.setState({
            objectMoverRequested: true,
            currentType: CatalogType.NORMAL,
            purchasableOffer: { offerId: 40, product: { productClassId: 7, extraParam: 'x', furnitureData: { className: 'chair' } } } as never,
            resetPlacedOfferData: vi.fn()
        });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() =>
            mockEventDispatcher.dispatchEvent({
                type: RoomEngineObjectPlacedEvent.PLACED,
                category: 99,
                objectId: -40,
                roomId: 5,
                x: 2,
                y: 3,
                placedInRoom: true
            } as never)
        );

        expect(useCatalogStore.getState().placementToBuy).toMatchObject({ roomId: 5, objectId: -40, x: 2, y: 3, extraParam: 'x' });
    });

    it.each([
        ['one copy', false, false],
        ['more copies', true, true]
    ])('Builders Club, placing %s: the warehouse comes back once nothing is left to place', (_name, many, moverAgain) => {
        const requestOfferToMover = vi.fn();
        useCatalogStore.setState({
            objectMoverRequested: true,
            isVisible: false,
            currentType: CatalogType.BUILDER,
            furniCount: 1,
            furniLimit: 50,
            purchasableOffer: {
                offerId: 40,
                page: { pageId: 3 },
                product: { productClassId: 7, extraParam: '', furnitureData: { className: 'chair' } }
            } as never,
            resetPlacedOfferData: vi.fn(),
            requestOfferToMover
        });
        renderHook(() => useCatalogEffects(), { wrapper });
        act(() => useCatalogStore.setState({ catalogPlaceMultipleObjects: many }));

        act(() => mockEventDispatcher.dispatchEvent({ type: RoomEngineObjectPlacedEvent.PLACED, category: 10, objectId: -40, placedInRoom: true } as never));

        expect(requestOfferToMover).toHaveBeenCalledTimes(moverAgain ? 1 : 0);
        expect(useCatalogStore.getState().isVisible).toBe(!moverAgain);
        if (!moverAgain) {
            expect(useCatalogStore.getState().objectMoverRequested).toBe(false);
            expect(useCatalogStore.getState().purchasableOffer).toBeNull();
        }
    });

    it('leaving the room drops a catalogue drag and a pending place more', () => {
        useCatalogStore.setState({ objectMoverRequested: true, purchasableOffer: { offerId: 40 } as never });
        useBuildersClubPlaceMoreStore.getState().setPending({ offerId: 12, classId: 1, wall: false, extraParam: '' });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => mockEventDispatcher.dispatchEvent({ type: RoomSessionEvent.ENDED } as never));

        expect(useCatalogStore.getState().objectMoverRequested).toBe(false);
        expect(useCatalogStore.getState().placementToBuy).toBeNull();
        expect(useBuildersClubPlaceMoreStore.getState().pending).toBeNull();
    });

    it('a refused purchase takes back the furni a placement purchase put in the room', () => {
        const resetPlacedOfferData = vi.fn();
        useCatalogStore.setState({ resetPlacedOfferData });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(PurchaseNotAllowedMessageEvent, { code: 1 })));

        expect(resetPlacedOfferData).toHaveBeenCalledWith(true);
    });

    it('a lazy product offer becomes the current offer with a page attached', () => {
        const root = node(-1, 'root', null);
        const chairs = node(2, 'chairs', root, [100]);
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map([[100, [chairs]]]) });
        // The search result whose offer was asked for is still the selected one.
        useCatalogStore.setState({ currentOffer: { offerId: 100, isLazy: true } as never });
        renderHook(() => useCatalogEffects(), { wrapper });

        const parser = productOfferParser(100);

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(ProductOfferEvent, parser)));

        const { currentOffer } = useCatalogStore.getState();
        expect(currentOffer.offerId).toBe(100);
        expect(currentOffer.page.pageId).toBe(2);
    });

    it('a search result is buyable once the server answers with the catalogue item id of that furni', () => {
        const root = node(-1, 'root', null);
        const chairs = node(2, 'chairs', root, [900]);
        const other = node(3, 'other', root, [100]);
        const lazy = (offerId: number, productClassId: number) => ({ offerId, isLazy: true, activate: vi.fn(), product: { productType: 's', productClassId } });
        const wanted = lazy(900, 10);

        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), {
            rootNode: root,
            offersToNodes: new Map([
                [900, [chairs]],
                [100, [other]]
            ])
        });

        const offers = [lazy(901, 11), wanted] as unknown as IPurchasableOffer[];
        const results = new CatalogPage(-1, 'default_3x3', new PageLocalization([], []), offers, false, 1);

        useCatalogStore.setState({ currentOffer: wanted as never, searchResult: new SearchResult('chair', offers, []), pageOverride: results });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(ProductOfferEvent, productOfferParser(100))));

        const state = useCatalogStore.getState();

        expect(state.currentOffer.isLazy).toBe(false);
        expect(state.currentOffer.offerId).toBe(100);
        expect(state.currentOffer.page.pageId).toBe(2);
        expect(state.searchResult.offers.map((offer) => offer.offerId)).toEqual([901, 100]);
    });

    it('a late product offer does not replace what the player opened meanwhile', () => {
        const root = node(-1, 'root', null);
        const chairs = node(2, 'chairs', root, [100]);
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map([[100, [chairs]]]) });
        // Another page was opened: no search result waits for this reply any more.
        useCatalogStore.setState({ currentOffer: null });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(ProductOfferEvent, productOfferParser(100))));

        expect(useCatalogStore.getState().currentOffer).toBeNull();

        useCatalogStore.setState({ currentOffer: { offerId: 200, isLazy: true, product: { productType: 's', productClassId: 11 } } as never });
        act(() => mockEventDispatcher.dispatchEvent(makeEvent(ProductOfferEvent, productOfferParser(100))));

        expect(useCatalogStore.getState().currentOffer.offerId).toBe(200);
    });

    it('builders club counters land in the store', () => {
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => mockEventDispatcher.dispatchEvent(makeEvent(BuildersClubFurniCountMessageEvent, { furniCount: 7 })));

        expect(useCatalogStore.getState().furniCount).toBe(7);
    });

    it('a pending request resolves once the index is in cache', async () => {
        const root = node(-1, 'root', null);
        const tables = node(3, 'tables', root);
        useCatalogStore.setState({ isVisible: true, pendingRequest: { kind: 'id', id: 3 } });
        renderHook(() => useCatalogEffects(), { wrapper });

        await act(async () => {
            client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        });

        await waitFor(() => expect(useCatalogStore.getState().pendingRequest).toBeNull());
        expect(useCatalogStore.getState().activeNodes.at(-1)).toBe(tables);
    });

    it('a deep link to an offer whose page is already open still selects the offer', async () => {
        const root = node(-1, 'root', null);
        const chairs = node(2, 'chairs', root, [100]);
        const offer = {
            offerId: 100,
            isLazy: false,
            product: { productType: 'floor' }
        };
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map([[100, [chairs]]]) });
        client.setQueryData(catalogPageKey(CatalogType.NORMAL, 2), { page: { pageId: 2, offers: [offer] }, frontPageItems: [], offerId: -1 });
        useCatalogStore.setState({ isVisible: true, pageId: 2 });
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => {
            useCatalogStore.getState().openPageByOfferId(100);
        });

        await waitFor(() => expect(useCatalogStore.getState().currentOffer?.offerId).toBe(100));
    });

    it('a localization update bumps the version', () => {
        renderHook(() => useCatalogEffects(), { wrapper });

        act(() => window.dispatchEvent(new CustomEvent('octane-localization-updated')));

        expect(useCatalogStore.getState().catalogLocalizationVersion).toBe(1);
    });
});
