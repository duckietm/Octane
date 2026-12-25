/* @vitest-environment jsdom */

import type { NodeData } from '@octane/renderer';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    CatalogNode,
    CatalogPage,
    CatalogType,
    type ICatalogNode,
    type IPurchasableOffer,
    Offer,
    PageLocalization,
    Product,
    ProductTypeEnum,
    SearchResult
} from '../../api';
import { INITIAL_CATALOG_UI_STATE, useCatalogStore } from './catalogStore';
import { bindCatalogQueryClient, catalogIndexKey, catalogPageKey } from './useCatalogQueries';

const node = (pageId: number, pageName: string, parent: ICatalogNode | null, offerIds: number[] = [], visible = true) => {
    const created = new CatalogNode(
        { visible, icon: 0, pageId, parentId: parent?.pageId ?? -1, pageName, localization: pageName, children: [], offerIds } as unknown as NodeData,
        parent ? parent.depth + 1 : 0,
        parent
    );

    if (parent) parent.addChild(created);

    return created;
};

const buildIndex = () => {
    const root = node(-1, 'root', null);
    const furni = node(1, 'furni', root);
    const chairs = node(2, 'chairs', furni, [100, 101]);
    const tables = node(3, 'tables', furni, [102]);
    const hidden = node(4, 'hidden', root, [], false);
    const offersToNodes = new Map<number, ICatalogNode[]>([
        [100, [chairs]],
        [101, [chairs]],
        [102, [tables]]
    ]);

    return { root, furni, chairs, tables, hidden, offersToNodes };
};

let client: QueryClient;

beforeEach(() => {
    client = new QueryClient();
    bindCatalogQueryClient(client);
    useCatalogStore.setState({ ...INITIAL_CATALOG_UI_STATE });
});

afterEach(() => {
    bindCatalogQueryClient(null);
    vi.restoreAllMocks();
});

describe('catalogStore navigation', () => {
    it('activateNode sets the active path, opens the ancestors and sets the page id', () => {
        const { root, furni, chairs } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });

        useCatalogStore.getState().activateNode(chairs, 101);

        const state = useCatalogStore.getState();
        expect(state.activeNodes).toEqual([furni, chairs]);
        expect(state.pageId).toBe(2);
        expect(state.pendingOfferId).toBe(101);
        expect(furni.isOpen).toBe(true);
        expect(chairs.isActive).toBe(true);
        expect(state.pageOverride).toBeNull();
        expect(state.currentOffer).toBeNull();
    });

    it('activateNode on a root child descends to its first visible child', () => {
        const { root, furni, chairs } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });

        useCatalogStore.getState().activateNode(furni);

        expect(useCatalogStore.getState().activeNodes).toEqual([furni, chairs]);
        expect(useCatalogStore.getState().pageId).toBe(2);
    });

    it('activateNode on a tab goes through a heading to its first page and opens the heading', () => {
        const root = node(-1, 'root', null);
        const furni = node(1, 'furni', root);
        const heading = node(-1, 'heading', furni);
        const ducket = node(5, 'ducket', heading);
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });

        useCatalogStore.getState().activateNode(furni);

        expect(useCatalogStore.getState().activeNodes).toEqual([furni, heading, ducket]);
        expect(useCatalogStore.getState().pageId).toBe(5);
        expect(heading.isOpen).toBe(true);
    });

    it('activating a heading only opens it and keeps the page', () => {
        const { root, chairs } = buildIndex();
        const heading = node(-1, 'heading', chairs.parent);
        node(6, 'inside', heading);
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });

        useCatalogStore.getState().activateNode(chairs);
        useCatalogStore.getState().activateNode(heading);

        expect(heading.isOpen).toBe(true);
        expect(useCatalogStore.getState().pageId).toBe(2);
    });

    it('activating the active open node closes it', () => {
        const { root, chairs } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });

        useCatalogStore.getState().activateNode(chairs);
        expect(chairs.isOpen).toBe(true);
        useCatalogStore.getState().activateNode(chairs);
        expect(chairs.isOpen).toBe(false);
    });

    it('openPageById with the index in cache activates the node', () => {
        const { root, tables } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        useCatalogStore.setState({ isVisible: true });

        useCatalogStore.getState().openPageById(3);

        expect(useCatalogStore.getState().activeNodes.at(-1)).toBe(tables);
        expect(useCatalogStore.getState().pageId).toBe(3);
    });

    it('openPageById while hidden stores a pending request and shows the catalog', () => {
        useCatalogStore.getState().openPageById(3);

        const state = useCatalogStore.getState();
        expect(state.isVisible).toBe(true);
        expect(state.pendingRequest).toEqual({ kind: 'id', id: 3 });
        expect(state.pageId).toBe(-1);
    });

    it('openPageByName and openPageByOfferId resolve through the index', () => {
        const { root, chairs, tables, offersToNodes } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes });
        useCatalogStore.setState({ isVisible: true });

        useCatalogStore.getState().openPageByName('tables');
        expect(useCatalogStore.getState().activeNodes.at(-1)).toBe(tables);

        useCatalogStore.getState().openPageByOfferId(100);
        expect(useCatalogStore.getState().activeNodes.at(-1)).toBe(chairs);
        expect(useCatalogStore.getState().pendingOfferId).toBe(100);
    });

    it('resolvePendingRequest applies the stored request once the index exists', () => {
        const { root, tables } = buildIndex();
        useCatalogStore.getState().openPageById(3);
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });

        useCatalogStore.getState().resolvePendingRequest();

        expect(useCatalogStore.getState().pendingRequest).toBeNull();
        expect(useCatalogStore.getState().activeNodes.at(-1)).toBe(tables);
    });

    it('resolvePendingRequest with no request and no page opens the first visible root child', () => {
        const { root, chairs } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        useCatalogStore.setState({ isVisible: true });

        useCatalogStore.getState().resolvePendingRequest();

        expect(useCatalogStore.getState().pageId).toBe(chairs.pageId);
    });
});

describe('catalogStore visibility and type', () => {
    it('toggleCatalogByType hides an open catalog of the same type', () => {
        useCatalogStore.setState({ isVisible: true, currentType: CatalogType.NORMAL });
        useCatalogStore.getState().toggleCatalogByType(CatalogType.NORMAL);
        expect(useCatalogStore.getState().isVisible).toBe(false);
    });

    it('switching type resets the visible state', () => {
        useCatalogStore.setState({ isVisible: true, currentType: CatalogType.NORMAL, pageId: 2, activeNodes: [{} as ICatalogNode] });
        useCatalogStore.getState().openCatalogByType(CatalogType.BUILDER);

        const state = useCatalogStore.getState();
        expect(state.currentType).toBe(CatalogType.BUILDER);
        expect(state.pageId).toBe(-1);
        expect(state.activeNodes).toEqual([]);
        expect(state.isVisible).toBe(true);
    });

    it('an unknown type normalises to NORMAL', () => {
        useCatalogStore.getState().openCatalogByType('nonsense');
        expect(useCatalogStore.getState().currentType).toBe(CatalogType.NORMAL);
    });

    it('setIsVisible accepts an updater function', () => {
        useCatalogStore.setState({ isVisible: false });
        useCatalogStore.getState().setIsVisible((prev) => !prev);
        expect(useCatalogStore.getState().isVisible).toBe(true);
        useCatalogStore.getState().setIsVisible((prev) => !prev);
        expect(useCatalogStore.getState().isVisible).toBe(false);
    });
});

describe('catalogStore page override and search', () => {
    const syntheticPage = () => new CatalogPage(-1, 'default_3x3', new PageLocalization([], []), [], false, 1);

    it('setCurrentPage stores an override and activateNode clears it', () => {
        const { root, chairs } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        const page = syntheticPage();

        useCatalogStore.getState().setCurrentPage(page);
        expect(useCatalogStore.getState().pageOverride).toBe(page);

        useCatalogStore.getState().activateNode(chairs);
        expect(useCatalogStore.getState().pageOverride).toBeNull();
    });

    it('clearing the search result while a search page is shown reopens the previous page', () => {
        const { root, tables } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        useCatalogStore.setState({ isVisible: true, previousPageId: 3, pageOverride: syntheticPage(), searchResult: new SearchResult('x', [], []) });

        useCatalogStore.getState().setSearchResult(null);

        expect(useCatalogStore.getState().pageOverride).toBeNull();
        expect(useCatalogStore.getState().activeNodes.at(-1)).toBe(tables);
    });

    it('setCurrentPage drops the offer selected on the page before it', () => {
        useCatalogStore.setState({ currentOffer: { offerId: 9 } as unknown as IPurchasableOffer });

        useCatalogStore.getState().setCurrentPage(syntheticPage());

        expect(useCatalogStore.getState().currentOffer).toBeNull();
    });

    it('beginCatalogSearch shows the results with no node active or open', () => {
        const { root, furni, chairs } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        useCatalogStore.setState({ isVisible: true });
        useCatalogStore.getState().activateNode(chairs);

        const page = syntheticPage();
        const result = new SearchResult('cha', [], [{ node: chairs, depth: 3 }]);

        useCatalogStore.getState().beginCatalogSearch(result, page);

        const state = useCatalogStore.getState();
        expect(state.activeNodes).toEqual([]);
        expect(state.searchResult).toBe(result);
        expect(state.pageOverride).toBe(page);
        expect(state.previousPageId).toBe(2);
        expect([furni.isActive, furni.isOpen, chairs.isActive, chairs.isOpen]).toEqual([false, false, false, false]);
    });

    it('replaceSearchResultOffer puts the server offer on the results tile and keeps its own page', () => {
        const plain = new Offer(7, 'window', false, 25, 0, 0, true, 0, [new Product('i', 3001, '', 1, null, null)], false);
        const other = new Offer(8, 'other', false, 5, 0, 0, true, 0, [new Product('i', 3002, '', 1, null, null)], false);
        const page = new CatalogPage(-1, 'default_3x3', new PageLocalization([], []), [plain, other], false, 1);

        useCatalogStore.getState().beginCatalogSearch(new SearchResult('win', [plain, other], []), page);

        const server = new Offer(7, 'window', false, 25, 0, 0, true, 0, [new Product('i', 3001, '', 1, null, null, true, 50, 12)], false);
        const sellingPage = new CatalogPage(12, 'default_3x3', new PageLocalization([], []), [server], false, 1);

        useCatalogStore.getState().replaceSearchResultOffer(server);

        const state = useCatalogStore.getState();
        expect(state.searchResult.offers).toEqual([server, other]);
        expect(state.pageOverride.offers.map((offer) => offer.offerId)).toEqual([7, 8]);
        expect(state.pageOverride.offers[0].product.uniqueLimitedItemSeriesSize).toBe(50);
        expect(server.page).toBe(sellingPage);
    });

    it('replaceSearchResultOffer leaves a normal page alone', () => {
        const page = new CatalogPage(5, 'default_3x3', new PageLocalization([], []), [], false, 1);

        useCatalogStore.setState({ searchResult: null, pageOverride: page });
        useCatalogStore
            .getState()
            .replaceSearchResultOffer(new Offer(7, 'window', false, 25, 0, 0, true, 0, [new Product('i', 3001, '', 1, null, null)], false));

        expect(useCatalogStore.getState().pageOverride).toBe(page);
    });

    it('endCatalogSearch goes back to the page open before the search', () => {
        const { root, chairs } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        useCatalogStore.setState({ isVisible: true });
        useCatalogStore.getState().activateNode(chairs);
        useCatalogStore.getState().beginCatalogSearch(new SearchResult('x', [], []), syntheticPage());

        useCatalogStore.getState().endCatalogSearch();

        const state = useCatalogStore.getState();
        expect(state.searchResult).toBeNull();
        expect(state.pageOverride).toBeNull();
        expect(state.activeNodes.at(-1)).toBe(chairs);
        expect(chairs.isActive).toBe(true);
    });

    it('endCatalogSearch keeps a page opened from the results open, without toggling it', () => {
        const { root, furni, chairs, tables } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        useCatalogStore.setState({ isVisible: true });
        useCatalogStore.getState().activateNode(chairs);
        useCatalogStore.getState().beginCatalogSearch(new SearchResult('x', [], []), syntheticPage());
        useCatalogStore.getState().activateNode(tables);

        useCatalogStore.getState().endCatalogSearch();

        expect(useCatalogStore.getState().activeNodes).toEqual([furni, tables]);
        expect(useCatalogStore.getState().pageId).toBe(3);
        expect(tables.isOpen).toBe(true);
    });

    it('endCatalogSearch while the catalog is closed queues the previous page instead of reopening the window', () => {
        useCatalogStore.setState({ isVisible: false, previousPageId: 3, pageOverride: syntheticPage(), searchResult: new SearchResult('x', [], []) });

        useCatalogStore.getState().endCatalogSearch();

        expect(useCatalogStore.getState().isVisible).toBe(false);
        expect(useCatalogStore.getState().pendingRequest).toEqual({ kind: 'id', id: 3 });
    });

    it('endCatalogSearch(false) only drops the search, for a tab that opens itself', () => {
        useCatalogStore.setState({ isVisible: true, previousPageId: 3, pageOverride: syntheticPage(), searchResult: new SearchResult('x', [], []) });

        useCatalogStore.getState().endCatalogSearch(false);

        expect(useCatalogStore.getState().searchResult).toBeNull();
        expect(useCatalogStore.getState().pageOverride).toBeNull();
        expect(useCatalogStore.getState().activeNodes).toEqual([]);
    });

    it('setCurrentOffer resets the purchase options', () => {
        useCatalogStore.setState({ purchaseOptions: { quantity: 4, extraData: 'x', extraParamRequired: true, previewStuffData: null } });
        useCatalogStore.getState().setCurrentOffer({ offerId: 1, product: null } as unknown as IPurchasableOffer);
        expect(useCatalogStore.getState().purchaseOptions).toEqual({ quantity: 1, extraData: null, extraParamRequired: false, previewStuffData: null });
    });

    it('selectCatalogOffer resets purchaseOptions.extraData to null for a WALL offer, matching the old reset-effect outcome', () => {
        useCatalogStore.setState({ purchaseOptions: { quantity: 4, extraData: 'stale', extraParamRequired: true, previewStuffData: null } });

        const wallOffer = {
            offerId: 5,
            isLazy: false,
            product: { productType: ProductTypeEnum.WALL, extraParam: 'some_param' }
        } as unknown as IPurchasableOffer;

        useCatalogStore.getState().selectCatalogOffer(wallOffer);

        expect(useCatalogStore.getState().purchaseOptions).toEqual({ quantity: 1, extraData: null, extraParamRequired: false, previewStuffData: null });
        expect(useCatalogStore.getState().currentOffer).toBe(wallOffer);
    });
});

describe('catalogStore localization refresh', () => {
    it('bumpLocalizationVersion clones the offers on a pageOverride, not just currentOffer', () => {
        const clonedOffer = { offerId: 1 };
        const clone = vi.fn(() => clonedOffer);
        const offer = { offerId: 1, clone };
        const page = new CatalogPage(-1, 'default_3x3', new PageLocalization([], []), [offer as unknown as IPurchasableOffer], false, 1);

        useCatalogStore.setState({ pageOverride: page });
        useCatalogStore.getState().bumpLocalizationVersion();

        expect(clone).toHaveBeenCalledOnce();
        expect(useCatalogStore.getState().pageOverride).not.toBe(page);
        expect(useCatalogStore.getState().catalogLocalizationVersion).toBe(1);
    });

    it('bumpLocalizationVersion leaves a null pageOverride untouched', () => {
        useCatalogStore.setState({ pageOverride: null });
        useCatalogStore.getState().bumpLocalizationVersion();

        expect(useCatalogStore.getState().pageOverride).toBeNull();
    });
});

describe('catalogStore refresh actions', () => {
    it('refreshIndex and refreshCurrentPage invalidate the matching queries', () => {
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: {} as ICatalogNode, offersToNodes: new Map() });
        client.setQueryData(catalogPageKey(CatalogType.NORMAL, 2), { page: null, frontPageItems: [], offerId: -1 });
        useCatalogStore.setState({ pageId: 2 });

        useCatalogStore.getState().refreshIndex();
        useCatalogStore.getState().refreshCurrentPage();

        expect(client.getQueryState(catalogIndexKey(CatalogType.NORMAL)).isInvalidated).toBe(true);
        expect(client.getQueryState(catalogPageKey(CatalogType.NORMAL, 2)).isInvalidated).toBe(true);
    });

    it('the shop and the warehouse each open on the page they were left on', () => {
        useCatalogStore.setState({ ...INITIAL_CATALOG_UI_STATE, currentType: CatalogType.NORMAL, pageId: 4 });

        useCatalogStore.getState().openCatalogByType(CatalogType.BUILDER);
        expect(useCatalogStore.getState()).toMatchObject({ currentType: CatalogType.BUILDER, pageId: -1, pendingRequest: null });

        useCatalogStore.setState({ pageId: 8 });
        useCatalogStore.getState().openCatalogByType(CatalogType.NORMAL);
        expect(useCatalogStore.getState().pendingRequest).toEqual({ kind: 'id', id: 4 });

        useCatalogStore.setState({ pageId: 4, pendingRequest: null });
        useCatalogStore.getState().toggleCatalogByType(CatalogType.BUILDER);
        expect(useCatalogStore.getState().pendingRequest).toEqual({ kind: 'id', id: 8 });
    });

    it('openPageByName with a name no page has opens the front page', () => {
        const { root, chairs, tables } = buildIndex();
        client.setQueryData(catalogIndexKey(CatalogType.NORMAL), { rootNode: root, offersToNodes: new Map() });
        useCatalogStore.setState({ isVisible: true });
        useCatalogStore.getState().openPageById(tables.pageId);

        useCatalogStore.getState().openPageByName('no_such_page');

        expect(useCatalogStore.getState().pageId).toBe(chairs.pageId);
    });
});
