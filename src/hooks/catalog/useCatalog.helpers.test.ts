/* @vitest-environment jsdom */

import type { NodeData } from '@octane/renderer';
import { describe, expect, it, vi } from 'vitest';
import { BuilderFurniPlaceableStatus } from '../../api/catalog/BuilderFurniPlaceableStatus';
import { CatalogType } from '../../api/catalog/CatalogType';
import type { ICatalogNode } from '../../api/catalog/ICatalogNode';
import type { IPurchasableOffer } from '../../api/catalog/IPurchasableOffer';
import {
    buildCatalogNodeTree,
    findFirstNodeByName,
    findNodeById,
    findNodeByName,
    getNodesByOfferIdFromMap,
    normalizeCatalogType,
    resolveBuilderFurniPlaceableStatus,
    resolveOfferPageId,
    restoreCatalogActivePath
} from './useCatalog.helpers';

type PathNode = { pageId: number; pageName: string; parent?: PathNode; children: PathNode[]; activate?: () => void; open?: () => void };

describe('restoreCatalogActivePath', () => {
    it('rebinds the active path to nodes from a refreshed catalog tree', () => {
        const root: PathNode = { pageId: -1, pageName: 'root', children: [] };
        const parent: PathNode = { pageId: 10, pageName: 'parent', parent: root, children: [], activate: vi.fn(), open: vi.fn() };
        const child: PathNode = { pageId: 11, pageName: 'child', parent, children: [], activate: vi.fn(), open: vi.fn() };
        root.children = [parent];
        parent.children = [child];

        const restored = restoreCatalogActivePath(root as unknown as ICatalogNode, 11);

        expect(restored).toEqual([parent, child]);
        expect(parent.activate).toHaveBeenCalledOnce();
        expect(child.activate).toHaveBeenCalledOnce();
        expect(parent.open).toHaveBeenCalledOnce();
    });
});

// ---------------------------------------------------------------------------
// normalizeCatalogType
// ---------------------------------------------------------------------------

describe('normalizeCatalogType', () => {
    it('returns BUILDER when explicitly asked for BUILDER', () => {
        expect(normalizeCatalogType(CatalogType.BUILDER)).toBe(CatalogType.BUILDER);
    });

    it('returns NORMAL for the explicit NORMAL value', () => {
        expect(normalizeCatalogType(CatalogType.NORMAL)).toBe(CatalogType.NORMAL);
    });

    it('returns NORMAL when type is omitted', () => {
        expect(normalizeCatalogType()).toBe(CatalogType.NORMAL);
    });

    it('returns NORMAL for any unknown string', () => {
        expect(normalizeCatalogType('something_else')).toBe(CatalogType.NORMAL);
        expect(normalizeCatalogType('')).toBe(CatalogType.NORMAL);
    });
});

// ---------------------------------------------------------------------------
// findNodeById / findNodeByName
// ---------------------------------------------------------------------------

const makeNode = (overrides: { pageId?: number; pageName?: string; children?: ICatalogNode[] } = {}) =>
    ({
        pageId: overrides.pageId ?? -1,
        pageName: overrides.pageName ?? 'unnamed',
        isVisible: true,
        children: overrides.children ?? []
    }) as unknown as ICatalogNode;

describe('findNodeById', () => {
    it('returns null when the input node is null', () => {
        expect(findNodeById(7, null, null)).toBeNull();
    });

    it('skips the root node even when its pageId matches', () => {
        const root = makeNode({ pageId: 7, pageName: 'root' });

        expect(findNodeById(7, root, root)).toBeNull();
    });

    it('finds an immediate child by pageId', () => {
        const child = makeNode({ pageId: 7, pageName: 'shop' });
        const root = makeNode({ pageId: 0, pageName: 'root', children: [child] });

        expect(findNodeById(7, root, root)).toBe(child);
    });

    it('descends into grandchildren', () => {
        const grandchild = makeNode({ pageId: 42, pageName: 'sale' });
        const child = makeNode({ pageId: 7, pageName: 'shop', children: [grandchild] });
        const root = makeNode({ pageId: 0, pageName: 'root', children: [child] });

        expect(findNodeById(42, root, root)).toBe(grandchild);
    });

    it('returns null when no node has that pageId', () => {
        const child = makeNode({ pageId: 7, pageName: 'shop' });
        const root = makeNode({ pageId: 0, pageName: 'root', children: [child] });

        expect(findNodeById(99, root, root)).toBeNull();
    });
});

describe('findFirstNodeByName', () => {
    it('opens the club page under either of its two known names', () => {
        const named = (pageName: string) => {
            const page = { pageName, children: [] } as unknown as ICatalogNode;

            return { page, root: { pageName: 'root', children: [page] } as unknown as ICatalogNode };
        };
        const membership = named('hc_membership');
        const club = named('habbo_club');

        expect(findFirstNodeByName('habbo_club', membership.root)).toBe(membership.page);
        expect(findFirstNodeByName('hc_membership|habbo_club', membership.root)).toBe(membership.page);
        expect(findFirstNodeByName('hc_membership|habbo_club', club.root)).toBe(club.page);
    });

    it('takes the first of the names the catalogue has', () => {
        const effects = makeNode({ pageName: 'temp_effects' });
        const root = makeNode({ pageName: 'root', children: [effects] });

        expect(findFirstNodeByName('costumes|temp_effects|temporary_effects', root)).toBe(effects);
        expect(findFirstNodeByName('temp_effects', root)).toBe(effects);
        expect(findFirstNodeByName('costumes', root)).toBeNull();
    });
});

describe('findNodeByName', () => {
    it('finds a node by pageName ignoring the root', () => {
        const child = makeNode({ pageName: 'frontpage' });
        const root = makeNode({ pageName: 'root', children: [child] });

        expect(findNodeByName('frontpage', root, root)).toBe(child);
        expect(findNodeByName('root', root, root)).toBeNull();
    });

    it('returns null when nothing matches', () => {
        const root = makeNode({ pageName: 'root', children: [makeNode({ pageName: 'a' })] });

        expect(findNodeByName('b', root, root)).toBeNull();
    });

    it('follows a page path when a name is used twice', () => {
        const wiredEffects = makeNode({ pageName: 'effects' });
        const clothingEffects = makeNode({ pageName: 'effects' });
        const furni = makeNode({ pageName: 'furni', children: [makeNode({ pageName: 'wired', children: [wiredEffects] })] });
        const clothing = makeNode({ pageName: 'clothing', children: [clothingEffects] });
        const root = makeNode({ pageName: 'root', children: [furni, clothing] });

        expect(findNodeByName('effects', root, root)).toBe(wiredEffects);
        expect(findNodeByName('clothing/effects', root, root)).toBe(clothingEffects);
        expect(findNodeByName('clothing/hats', root, root)).toBeNull();
        expect(findNodeByName('clothing/clothing', root, root)).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// getNodesByOfferIdFromMap
// ---------------------------------------------------------------------------

describe('getNodesByOfferIdFromMap', () => {
    const visibleNode = (id: number) => ({ pageId: id, isVisible: true }) as unknown as ICatalogNode;
    const hiddenNode = (id: number) => ({ pageId: id, isVisible: false }) as unknown as ICatalogNode;

    it('returns null when the map is missing or empty', () => {
        expect(getNodesByOfferIdFromMap(1, null)).toBeNull();
        expect(getNodesByOfferIdFromMap(1, undefined)).toBeNull();
        expect(getNodesByOfferIdFromMap(1, new Map())).toBeNull();
    });

    it('returns the raw bucket when onlyVisible is false', () => {
        const bucket = [visibleNode(1), hiddenNode(2)];
        const map = new Map([[9, bucket]]);

        expect(getNodesByOfferIdFromMap(9, map)).toBe(bucket);
    });

    it('filters out hidden nodes when onlyVisible is true', () => {
        const visible = visibleNode(1);
        const map = new Map([[9, [visible, hiddenNode(2)]]]);

        expect(getNodesByOfferIdFromMap(9, map, true)).toEqual([visible]);
    });

    it('falls back to the raw bucket when no visible nodes remain', () => {
        const bucket = [hiddenNode(1), hiddenNode(2)];
        const map = new Map([[9, bucket]]);

        expect(getNodesByOfferIdFromMap(9, map, true)).toBe(bucket);
    });

    it('returns null for an offerId not in the map', () => {
        const map = new Map([[1, [visibleNode(1)]]]);

        expect(getNodesByOfferIdFromMap(99, map)).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// buildCatalogNodeTree
// ---------------------------------------------------------------------------

describe('buildCatalogNodeTree', () => {
    // CatalogNode in the real codebase reads `node.pageId`, `node.pageName`,
    // `node.offerIds`, `node.children`. Anything else is irrelevant to the
    // build step.
    const makeNodeData = (overrides: Partial<NodeData> = {}) =>
        ({
            pageId: -1,
            pageName: 'unnamed',
            localization: '',
            iconId: -1,
            offerIds: [] as number[],
            children: [] as NodeData[],
            visible: true,
            ...overrides
        }) as unknown as NodeData;

    it('returns a CatalogNode root with the depth=0', () => {
        const rootData = makeNodeData({ pageId: 0, pageName: 'root' });
        const { rootNode, offersToNodes } = buildCatalogNodeTree(rootData);

        expect(rootNode.pageId).toBe(0);
        expect(rootNode.depth).toBe(0);
        expect(offersToNodes.size).toBe(0);
    });

    it('walks children depth-first and tracks offerId mappings', () => {
        const leaf = makeNodeData({ pageId: 5, pageName: 'sale', offerIds: [100, 200] });
        const branch = makeNodeData({ pageId: 3, pageName: 'shop', offerIds: [100], children: [leaf] });
        const rootData = makeNodeData({ pageId: 0, pageName: 'root', children: [branch] });

        const { rootNode, offersToNodes } = buildCatalogNodeTree(rootData);

        // tree shape
        expect(rootNode.children).toHaveLength(1);
        expect(rootNode.children[0].pageId).toBe(3);
        expect(rootNode.children[0].children[0].pageId).toBe(5);

        // depth incremented
        expect(rootNode.depth).toBe(0);
        expect(rootNode.children[0].depth).toBe(1);
        expect(rootNode.children[0].children[0].depth).toBe(2);

        // offerId index records both nodes for offer 100, only the leaf for 200
        expect(offersToNodes.get(100)).toHaveLength(2);
        expect(offersToNodes.get(100)?.map((n) => n.pageId)).toEqual([3, 5]);
        expect(offersToNodes.get(200)?.map((n) => n.pageId)).toEqual([5]);
    });

    it('preserves child-parent relationships', () => {
        const leaf = makeNodeData({ pageId: 5, pageName: 'sale' });
        const rootData = makeNodeData({ pageId: 0, pageName: 'root', children: [leaf] });

        const { rootNode } = buildCatalogNodeTree(rootData);

        expect(rootNode.children[0].parent).toBe(rootNode);
    });
});

// ---------------------------------------------------------------------------
// resolveBuilderFurniPlaceableStatus
// ---------------------------------------------------------------------------

describe('resolveBuilderFurniPlaceableStatus', () => {
    const offer = { offerId: 1 } as unknown as IPurchasableOffer;

    const baseInput = {
        offer,
        roomSession: { isGuildRoom: false, isRoomOwner: true, controllerLevel: 0 },
        secondsLeft: 60,
        furniCount: 0,
        furniLimit: 10,
        builderPlacementAllowedInCurrentRoom: false,
        builderPlacementBlockedByVisitors: false,
        visitorCount: 0
    };

    it('returns MISSING_OFFER when offer is null', () => {
        expect(resolveBuilderFurniPlaceableStatus({ ...baseInput, offer: null })).toBe(BuilderFurniPlaceableStatus.MISSING_OFFER);
    });

    it('returns NOT_ROOM_OWNER for the room owner in playtest (the hotel rule beyond AIR)', () => {
        expect(resolveBuilderFurniPlaceableStatus({ ...baseInput, playTestRestricted: true })).toBe(BuilderFurniPlaceableStatus.NOT_ROOM_OWNER);
        expect(resolveBuilderFurniPlaceableStatus({ ...baseInput, playTestRestricted: false })).toBe(BuilderFurniPlaceableStatus.OKAY);
    });

    it('returns NOT_IN_ROOM when roomSession is null', () => {
        expect(resolveBuilderFurniPlaceableStatus({ ...baseInput, roomSession: null })).toBe(BuilderFurniPlaceableStatus.NOT_IN_ROOM);
    });

    it('returns OKAY for the room owner with time on the clock', () => {
        expect(resolveBuilderFurniPlaceableStatus(baseInput)).toBe(BuilderFurniPlaceableStatus.OKAY);
    });

    it('returns NOT_GROUP_ADMIN for a non-owner without group fallback or shared pool', () => {
        const input = {
            ...baseInput,
            roomSession: { isGuildRoom: false, isRoomOwner: false, controllerLevel: 0 }
        };

        expect(resolveBuilderFurniPlaceableStatus(input)).toBe(BuilderFurniPlaceableStatus.NOT_GROUP_ADMIN);
    });

    it('returns OKAY for guild admin with subscription time remaining', () => {
        const input = {
            ...baseInput,
            roomSession: { isGuildRoom: true, isRoomOwner: false, controllerLevel: 4 /* GUILD_ADMIN */ },
            secondsLeft: 60
        };

        expect(resolveBuilderFurniPlaceableStatus(input)).toBe(BuilderFurniPlaceableStatus.OKAY);
    });

    it('returns FURNI_LIMIT_REACHED when count meets the limit and no shared pool applies', () => {
        const input = { ...baseInput, furniCount: 10, furniLimit: 10 };

        expect(resolveBuilderFurniPlaceableStatus(input)).toBe(BuilderFurniPlaceableStatus.FURNI_LIMIT_REACHED);
    });

    it('skips the furni limit when builderPlacementAllowedInCurrentRoom for a non-owner', () => {
        const input = {
            ...baseInput,
            roomSession: { isGuildRoom: false, isRoomOwner: false, controllerLevel: 0 },
            furniCount: 99,
            furniLimit: 10,
            builderPlacementAllowedInCurrentRoom: true
        };

        expect(resolveBuilderFurniPlaceableStatus(input)).toBe(BuilderFurniPlaceableStatus.OKAY);
    });

    it('returns VISITORS_IN_ROOM when the subscription has expired and the flag is set', () => {
        const input = {
            ...baseInput,
            secondsLeft: 0,
            builderPlacementBlockedByVisitors: true
        };

        expect(resolveBuilderFurniPlaceableStatus(input)).toBe(BuilderFurniPlaceableStatus.VISITORS_IN_ROOM);
    });

    it('returns VISITORS_IN_ROOM when the subscription has expired and there are visitors counted', () => {
        const input = { ...baseInput, secondsLeft: 0, visitorCount: 3 };

        expect(resolveBuilderFurniPlaceableStatus(input)).toBe(BuilderFurniPlaceableStatus.VISITORS_IN_ROOM);
    });

    it('returns OKAY when the subscription has expired but the room is empty', () => {
        const input = { ...baseInput, secondsLeft: 0, visitorCount: 0 };

        expect(resolveBuilderFurniPlaceableStatus(input)).toBe(BuilderFurniPlaceableStatus.OKAY);
    });
});

describe('resolveOfferPageId', () => {
    const offersToNodes = new Map<number, ICatalogNode[]>([
        [
            42,
            [
                { pageId: 7, isVisible: false },
                { pageId: 9, isVisible: true }
            ] as unknown as ICatalogNode[]
        ]
    ]);

    it("names the offer's own page, not the page on screen", () => {
        expect(resolveOfferPageId({ offerId: 42, page: { pageId: 3 } } as unknown as IPurchasableOffer, offersToNodes)).toBe(3);
    });

    it('finds the page that holds an offer opened from a search or a link', () => {
        expect(resolveOfferPageId({ offerId: 42, page: { pageId: -12345678 } } as unknown as IPurchasableOffer, offersToNodes)).toBe(9);
        expect(resolveOfferPageId({ offerId: 42, page: { pageId: -1 } } as unknown as IPurchasableOffer, offersToNodes)).toBe(9);
    });

    it('answers -1 when no page holds the offer', () => {
        expect(resolveOfferPageId({ offerId: 5, page: null } as unknown as IPurchasableOffer, offersToNodes)).toBe(-1);
    });
});

describe('findDeepLinkedOffer', () => {
    const offer = (offerId: number, purchaseOfferId = -1, rentOfferId = -1) =>
        ({ offerId, products: [{ furnitureData: { purchaseOfferId, rentOfferId } }] }) as unknown as IPurchasableOffer;

    it('takes the offer with that id', async () => {
        const { findDeepLinkedOffer } = await import('./useCatalog.helpers');
        const offers = [offer(10, 500), offer(500, 900)];

        expect(findDeepLinkedOffer(offers, 500)).toBe(offers[1]);
    });

    it('falls back to the offer whose furni has that offer id, to buy or to rent', async () => {
        const { findDeepLinkedOffer } = await import('./useCatalog.helpers');
        const offers = [offer(10, 500), offer(11, 600), offer(12, -1, 700)];

        expect(findDeepLinkedOffer(offers, 600)).toBe(offers[1]);
        expect(findDeepLinkedOffer(offers, 700)).toBe(offers[2]);
    });

    it('answers null for an unknown or missing id, and for an offer without products', async () => {
        const { findDeepLinkedOffer } = await import('./useCatalog.helpers');

        expect(findDeepLinkedOffer([offer(10, 500)], 999)).toBeNull();
        expect(findDeepLinkedOffer([offer(10, 500)], -1)).toBeNull();
        expect(findDeepLinkedOffer([{ offerId: 3 } as unknown as IPurchasableOffer], 5)).toBeNull();
        expect(findDeepLinkedOffer(null, 5)).toBeNull();
    });
});
