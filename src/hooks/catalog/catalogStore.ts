import { type FrontPageItem, GetRoomEngine, GetSessionDataManager, RoomObjectPlacementSource, RoomObjectVariable, type RoomPreviewer } from '@octane/renderer';
import {
    BuilderFurniPlaceableStatus,
    CatalogPage,
    CatalogType,
    GetClubMemberLevel,
    GetRoomSession,
    type ICatalogNode,
    type ICatalogPage,
    type IPurchasableOffer,
    type IPurchaseOptions,
    IsPlayTestRestricted,
    Offer,
    type PlacedObjectPurchaseData,
    ProductTypeEnum,
    SearchResult
} from '../../api';
import { createOctaneStore } from '../../state/createOctaneStore';
import { recolorableObjectData, recolorablePlacementColor } from './recolorableColorStore';
import {
    findDeepLinkedOffer,
    findFirstNodeByName,
    findNodeById,
    findNodeByName,
    getNodesByOfferIdFromMap,
    normalizeCatalogType,
    openFrontPage,
    RoomControllerLevel,
    RoomObjectCategory,
    RoomObjectType,
    replaceCatalogPageOffers,
    resolveBuilderFurniPlaceableStatus
} from './useCatalog.helpers';
import { invalidateCatalogIndex, invalidateCatalogPage, readCatalogIndex, refetchCatalogPage } from './useCatalogQueries';

export const DUMMY_PAGE_ID_FOR_OFFER_SEARCH = -12345678;
const DRAG_AND_DROP_ENABLED = true;

export type CatalogPendingRequest = { kind: 'id'; id: number } | { kind: 'name'; name: string } | { kind: 'offer'; offerId: number };

const DEFAULT_PURCHASE_OPTIONS: IPurchaseOptions = { quantity: 1, extraData: null, extraParamRequired: false, previewStuffData: null };

export interface CatalogUiState {
    isVisible: boolean;
    currentType: string;
    pageId: number;
    previousPageId: number;
    activeNodes: ICatalogNode[];
    pendingRequest: CatalogPendingRequest | null;
    pendingOfferId: number;
    /** The offer a deep link selected and the grid still has to scroll to; the nonce tells two requests apart. */
    revealOffer: { offerId: number; nonce: number } | null;
    pageOverride: ICatalogPage | null;
    currentOffer: IPurchasableOffer | null;
    searchResult: SearchResult | null;
    frontPageItems: FrontPageItem[];
    /** The page last open in each catalogue type, gone back to when that type opens again. */
    lastPageIds: Record<string, number>;
    /** The page to go back to once club membership is bought; -1 when there is none. */
    pageBeforeClub: number;
    /** What is left of a limited offer according to the server's latest answer, by offer id. */
    limitedItemsLeft: Record<number, number>;
    navigationHidden: boolean;
    purchaseOptions: IPurchaseOptions;
    giftReceiver: string | null;
    catalogPlaceMultipleObjects: boolean;
    catalogLocalizationVersion: number;
    roomPreviewer: RoomPreviewer | null;
    objectMoverRequested: boolean;
    purchasableOffer: IPurchasableOffer | null;
    placedObjectPurchaseData: PlacedObjectPurchaseData | null;
    /** A shop furni dropped in the room whose purchase still has to be asked for (CatalogPlacementPurchaseView). */
    placementToBuy: PlacedObjectPurchaseData | null;
    furniCount: number;
    furniLimit: number;
    maxFurniLimit: number;
    secondsLeft: number;
    updateTime: number;
    secondsLeftWithGrace: number;
    builderPlacementBlockedByVisitors: boolean;
    builderPlacementAllowedInCurrentRoom: boolean;
}

export interface CatalogActions {
    setIsVisible: (visible: boolean | ((previous: boolean) => boolean)) => void;
    openCatalogByType: (type?: string) => void;
    toggleCatalogByType: (type?: string) => void;
    activateNode: (node: ICatalogNode, offerId?: number) => void;
    openPageById: (id: number) => void;
    openPageByName: (name: string) => void;
    openPageByOfferId: (offerId: number) => void;
    resolvePendingRequest: () => void;
    getNodeById: (id: number, node: ICatalogNode) => ICatalogNode | null;
    getNodeByName: (name: string, node: ICatalogNode) => ICatalogNode | null;
    getNodesByOfferId: (offerId: number, onlyVisible?: boolean) => ICatalogNode[] | null;
    setCurrentPage: (page: ICatalogPage | null) => void;
    setCurrentOffer: (offer: IPurchasableOffer | null) => void;
    selectCatalogOffer: (offer: IPurchasableOffer) => void;
    consumePendingOffer: (page: ICatalogPage) => void;
    setSearchResult: (result: SearchResult | null) => void;
    /** HabboCatalog.performSearch: shows the results page and the filtered navigator, with no node active or open. */
    beginCatalogSearch: (result: SearchResult, page: ICatalogPage) => void;
    /** The server's offer for a search result (ProductOfferEvent) takes the result's place, so its tile shows it too. */
    replaceSearchResultOffer: (offer: IPurchasableOffer, searchedOfferId?: number) => void;
    /** HabboCatalog.onClearSearch: drops the search; restorePage goes back to the page open before it. */
    endCatalogSearch: (restorePage?: boolean) => void;
    setFrontPageItems: (items: FrontPageItem[]) => void;
    setNavigationHidden: (hidden: boolean) => void;
    setPurchaseOptions: (options: IPurchaseOptions | ((previous: IPurchaseOptions) => IPurchaseOptions)) => void;
    setGiftReceiver: (receiver: string | null) => void;
    setCatalogPlaceMultipleObjects: (flag: boolean) => void;
    bumpLocalizationVersion: () => void;
    setRoomPreviewer: (previewer: RoomPreviewer | null) => void;
    setBuildersClubFurniCount: (furniCount: number) => void;
    setBuildersClubSubscription: (status: {
        furniLimit: number;
        maxFurniLimit: number;
        secondsLeft: number;
        updateTime: number;
        secondsLeftWithGrace: number;
        placementBlockedByVisitors: boolean;
        placementAllowedInCurrentRoom: boolean;
    }) => void;
    getBuilderFurniPlaceableStatus: (offer: IPurchasableOffer) => BuilderFurniPlaceableStatus;
    isDraggable: (offer: IPurchasableOffer) => boolean;
    requestOfferToMover: (offer: IPurchasableOffer) => void;
    cancelObjectMover: () => void;
    resetObjectMover: (flag?: boolean) => void;
    setPlacedObjectPurchaseData: (data: PlacedObjectPurchaseData | null) => void;
    resetPlacedOfferData: (flag?: boolean) => void;
    resetRoomPaint: (planeType: string, type: string) => void;
    refreshIndex: () => void;
    refreshCurrentPage: () => void;
    retryCurrentPage: () => void;
    resetVisibleCatalogState: (type?: string) => void;
    /** AIR rememberPageDuringVipPurchase: the page the player left to buy club membership. */
    rememberPageBeforeClub: () => void;
    setLimitedItemsLeft: (offerId: number, left: number) => void;
    clearLimitedItemsLeft: () => void;
}

export type CatalogStoreState = CatalogUiState & CatalogActions;

export const INITIAL_CATALOG_UI_STATE: CatalogUiState = {
    isVisible: false,
    currentType: CatalogType.NORMAL,
    pageId: -1,
    previousPageId: -1,
    activeNodes: [],
    pendingRequest: null,
    pendingOfferId: -1,
    revealOffer: null,
    pageOverride: null,
    currentOffer: null,
    searchResult: null,
    frontPageItems: [],
    lastPageIds: {},
    pageBeforeClub: -1,
    limitedItemsLeft: {},
    navigationHidden: false,
    purchaseOptions: DEFAULT_PURCHASE_OPTIONS,
    giftReceiver: null,
    catalogPlaceMultipleObjects: false,
    catalogLocalizationVersion: 0,
    roomPreviewer: null,
    objectMoverRequested: false,
    purchasableOffer: null,
    placedObjectPurchaseData: null,
    placementToBuy: null,
    furniCount: 0,
    furniLimit: 0,
    maxFurniLimit: 0,
    secondsLeft: 0,
    updateTime: 0,
    secondsLeftWithGrace: 0,
    builderPlacementBlockedByVisitors: false,
    builderPlacementAllowedInCurrentRoom: false
};

const pathToRoot = (target: ICatalogNode): ICatalogNode[] => {
    const nodes: ICatalogNode[] = [];
    let node: ICatalogNode | null = target;

    while (node && node.pageName !== 'root') {
        nodes.push(node);
        node = node.parent;
    }

    return nodes.reverse();
};

export const useCatalogStore = createOctaneStore<CatalogStoreState>((set, get) => ({
    ...INITIAL_CATALOG_UI_STATE,

    setIsVisible: (visible) => set((state) => ({ isVisible: typeof visible === 'function' ? visible(state.isVisible) : visible })),

    resetVisibleCatalogState: (type) => {
        const { currentType, pageId, lastPageIds } = get();
        const nextType = normalizeCatalogType(type);
        const lastPageId = lastPageIds[nextType] ?? -1;

        set({
            pageId: -1,
            previousPageId: -1,
            activeNodes: [],
            pendingRequest: nextType !== currentType && lastPageId > -1 ? { kind: 'id', id: lastPageId } : null,
            pendingOfferId: -1,
            pageOverride: null,
            currentOffer: null,
            searchResult: null,
            frontPageItems: [],
            navigationHidden: false,
            currentType: nextType,
            lastPageIds: { ...lastPageIds, [currentType]: pageId }
        });
    },

    rememberPageBeforeClub: () => {
        const { currentType, pageId } = get();

        if (currentType === CatalogType.NORMAL && pageId > -1) set({ pageBeforeClub: pageId });
    },

    setLimitedItemsLeft: (offerId, left) => set((state) => ({ limitedItemsLeft: { ...state.limitedItemsLeft, [offerId]: left } })),

    clearLimitedItemsLeft: () => {
        if (Object.keys(get().limitedItemsLeft).length) set({ limitedItemsLeft: {} });
    },

    openCatalogByType: (type) => {
        const catalogType = normalizeCatalogType(type);

        if (get().currentType !== catalogType) get().resetVisibleCatalogState(catalogType);

        set({ isVisible: true });
    },

    toggleCatalogByType: (type) => {
        const catalogType = normalizeCatalogType(type);
        const { isVisible, currentType } = get();

        if (isVisible && currentType === catalogType) {
            set({ isVisible: false });

            return;
        }

        if (currentType !== catalogType) get().resetVisibleCatalogState(catalogType);

        set({ isVisible: true });
    },

    activateNode: (targetNode, offerId = -1) => {
        get().cancelObjectMover();

        if (targetNode.parent && targetNode.parent.pageName === 'root' && targetNode.children.length) {
            const firstVisibleChild = (node: ICatalogNode) => node.children.find((child) => child.isVisible) ?? null;

            // A tab opens its first page. A heading (a node without a page id) has no page of its own: the path goes
            // through it, which opens it, to its first page.
            let next = firstVisibleChild(targetNode);

            while (next && next.pageId < 0 && firstVisibleChild(next)) next = firstVisibleChild(next);

            if (next) targetNode = next;
        }

        const nodes = pathToRoot(targetNode);
        const previous = get().activeNodes;
        const wasActive = previous.indexOf(targetNode) >= 0;
        const wasOpen = targetNode.isOpen;

        for (const existing of previous) {
            existing.deactivate();

            if (nodes.indexOf(existing) === -1) existing.close();
        }

        for (const node of nodes) {
            node.activate();

            if (node.parent) node.open();

            if (node === targetNode.parent && node.children.length) node.open();
        }

        if (wasActive && wasOpen) targetNode.close();
        else targetNode.open();

        const pageId = targetNode.pageId;

        set((state) => ({
            activeNodes: nodes,
            pageId: pageId > -1 ? pageId : state.pageId,
            previousPageId: pageId > -1 ? pageId : state.previousPageId,
            pendingOfferId: offerId,
            pageOverride: null,
            currentOffer: null,
            navigationHidden: false
        }));
    },

    getNodeById: (id, node) => findNodeById(id, node, readCatalogIndex(get().currentType)?.rootNode ?? null),

    getNodeByName: (name, node) => findNodeByName(name, node, readCatalogIndex(get().currentType)?.rootNode ?? null),

    getNodesByOfferId: (offerId, onlyVisible = false) => getNodesByOfferIdFromMap(offerId, readCatalogIndex(get().currentType)?.offersToNodes, onlyVisible),

    openPageById: (id) => {
        if (id !== -1) set({ searchResult: null });

        const index = readCatalogIndex(get().currentType);

        if (!get().isVisible || !index) {
            set({ pendingRequest: { kind: 'id', id }, isVisible: true });

            return;
        }

        const node = findNodeById(id, index.rootNode, index.rootNode);

        if (node) get().activateNode(node);
    },

    openPageByName: (name) => {
        set({ searchResult: null });

        const index = readCatalogIndex(get().currentType);

        if (!get().isVisible || !index) {
            set({ pendingRequest: { kind: 'name', name }, isVisible: true });

            return;
        }

        const node = findFirstNodeByName(name, index.rootNode);

        if (node) get().activateNode(node);
        else openFrontPage(index.rootNode, get().activateNode);
    },

    openPageByOfferId: (offerId) => {
        set({ searchResult: null });

        const index = readCatalogIndex(get().currentType);

        if (!get().isVisible || !index) {
            set({ pendingRequest: { kind: 'offer', offerId }, isVisible: true });

            return;
        }

        const nodes = getNodesByOfferIdFromMap(offerId, index.offersToNodes);

        if (!nodes?.length) return;

        get().activateNode(nodes[0], offerId);
    },

    resolvePendingRequest: () => {
        const { isVisible, pendingRequest, pageId, pageOverride, currentType } = get();
        const index = readCatalogIndex(currentType);

        if (!isVisible || !index) return;

        if (pendingRequest) {
            set({ pendingRequest: null });

            switch (pendingRequest.kind) {
                case 'id':
                    get().openPageById(pendingRequest.id);
                    return;
                case 'name':
                    get().openPageByName(pendingRequest.name);
                    return;
                case 'offer':
                    get().openPageByOfferId(pendingRequest.offerId);
                    return;
            }
        }

        if (pageId > -1 || pageOverride) return;

        openFrontPage(index.rootNode, get().activateNode);
    },

    // A page override (the search results) is a new page: AIR CatalogViewer.showSearchResults builds a fresh product view,
    // so the offer selected on the page before it does not stay selected.
    setCurrentPage: (page) => set({ pageOverride: page, currentOffer: null }),

    setCurrentOffer: (offer) => set({ currentOffer: offer, purchaseOptions: offer ? { ...DEFAULT_PURCHASE_OPTIONS } : get().purchaseOptions }),

    selectCatalogOffer: (offer) => {
        if (!offer) return;

        // Matches the old hook's effective behaviour: it used to set
        // purchaseOptions.extraData from the WALL product's extraParam here,
        // but the reset effect that ran right after always overwrote it back
        // to the defaults before the purchase payload was ever read - so the
        // wire-visible value was always null. Keep that outcome explicitly
        // rather than reintroducing the now-dead assignment.
        const purchaseOptions: IPurchaseOptions = { ...DEFAULT_PURCHASE_OPTIONS };

        set({ currentOffer: offer, purchaseOptions });

        if (offer.isLazy && offer.offerId > -1) offer.activate();
    },

    consumePendingOffer: (page) => {
        const { pendingOfferId } = get();

        if (pendingOfferId <= -1) return;

        set({ pendingOfferId: -1 });

        const offer = findDeepLinkedOffer(page.offers, pendingOfferId);

        if (!offer) return;

        get().selectCatalogOffer(offer);
        // The grid brings the chosen offer into view: a long page would otherwise open on its first rows.
        set((state) => ({ revealOffer: { offerId: offer.offerId, nonce: (state.revealOffer?.nonce ?? 0) + 1 } }));
    },

    setSearchResult: (result) => {
        const { pageOverride, previousPageId } = get();

        set({ searchResult: result });

        if (!result && pageOverride && pageOverride.pageId === -1) {
            set({ pageOverride: null });
            get().openPageById(previousPageId);
        }
    },

    beginCatalogSearch: (result, page) => {
        // CatalogNavigator.filter: the search list starts with no row selected or expanded.
        for (const node of get().activeNodes) {
            node.deactivate();
            node.close();
        }

        set({ activeNodes: [], searchResult: result, pageOverride: page, currentOffer: null });
    },

    replaceSearchResultOffer: (offer, searchedOfferId = offer.offerId) => {
        const { searchResult, pageOverride, currentType } = get();

        if (!searchResult || !pageOverride || pageOverride.pageId !== -1) return;

        const index = searchResult.offers.findIndex((entry) => entry.offerId === searchedOfferId);

        if (index === -1) return;

        const offers = [...searchResult.offers];
        const page = offer.page;

        offers[index] = offer;

        const resultsPage = new CatalogPage(
            -1,
            pageOverride.layoutCode,
            pageOverride.localization,
            offers,
            pageOverride.acceptSeasonCurrencyAsCredits,
            pageOverride.mode,
            currentType
        );

        // The results page takes every offer over; the server's offer keeps the page that sells it, for the purchase.
        if (page) offer.page = page;

        set({ searchResult: new SearchResult(searchResult.searchValue, offers, searchResult.filteredNodes), pageOverride: resultsPage });
    },

    endCatalogSearch: (restorePage = true) => {
        const { searchResult, pageOverride, previousPageId, activeNodes, isVisible } = get();
        const showingSearchPage = !!pageOverride && pageOverride.pageId === -1;

        if (!searchResult && !showingSearchPage) return;

        set(showingSearchPage ? { searchResult: null, pageOverride: null, currentOffer: null } : { searchResult: null });

        // A page opened from the results stays open; otherwise the page open before the search comes back.
        if (!restorePage || (!showingSearchPage && activeNodes.length)) return;

        if (previousPageId > 0) {
            if (isVisible) get().openPageById(previousPageId);
            else set({ pendingRequest: { kind: 'id', id: previousPageId } });

            return;
        }

        if (isVisible) get().resolvePendingRequest();
    },

    setFrontPageItems: (items) => set({ frontPageItems: items }),
    setNavigationHidden: (navigationHidden) => set({ navigationHidden }),
    setPurchaseOptions: (options) => set((state) => ({ purchaseOptions: typeof options === 'function' ? options(state.purchaseOptions) : options })),
    setGiftReceiver: (giftReceiver) => set({ giftReceiver }),
    setCatalogPlaceMultipleObjects: (catalogPlaceMultipleObjects) => set({ catalogPlaceMultipleObjects }),
    bumpLocalizationVersion: () =>
        set((state) => ({
            catalogLocalizationVersion: state.catalogLocalizationVersion + 1,
            currentOffer: state.currentOffer?.clone ? state.currentOffer.clone() : state.currentOffer,
            pageOverride: state.pageOverride
                ? replaceCatalogPageOffers(
                      state.pageOverride,
                      state.pageOverride.offers.map((offer) => (offer?.clone ? offer.clone() : offer))
                  )
                : state.pageOverride
        })),
    setRoomPreviewer: (roomPreviewer) => set({ roomPreviewer }),

    setBuildersClubFurniCount: (furniCount) => set({ furniCount }),
    setBuildersClubSubscription: (status) =>
        set({
            furniLimit: status.furniLimit,
            maxFurniLimit: status.maxFurniLimit,
            secondsLeft: status.secondsLeft,
            updateTime: status.updateTime,
            secondsLeftWithGrace: status.secondsLeftWithGrace,
            builderPlacementBlockedByVisitors: status.placementBlockedByVisitors,
            builderPlacementAllowedInCurrentRoom: status.placementAllowedInCurrentRoom
        }),

    getBuilderFurniPlaceableStatus: (offer) => {
        const { secondsLeft, furniCount, furniLimit, builderPlacementAllowedInCurrentRoom, builderPlacementBlockedByVisitors } = get();
        const roomSession = GetRoomSession();

        let visitorCount = 0;

        if (roomSession && secondsLeft <= 0 && !builderPlacementBlockedByVisitors) {
            const roomEngine = GetRoomEngine();
            const userDataManager = roomSession.userDataManager;
            const sessionDataManager = GetSessionDataManager();

            if (roomEngine && userDataManager && sessionDataManager) {
                const roomObjects = roomEngine.getRoomObjects(roomSession.roomId, RoomObjectCategory.UNIT);

                if (roomObjects?.length) {
                    for (const roomObject of roomObjects) {
                        if (!roomObject) continue;

                        const userData = userDataManager.getUserDataByIndex(roomObject.id);

                        if (!userData || userData.type !== RoomObjectType.USER) continue;
                        if (userData.webID === sessionDataManager.userId) continue;
                        if (userData.isModerator) continue;

                        visitorCount++;
                        break;
                    }
                }
            }
        }

        return resolveBuilderFurniPlaceableStatus({
            offer,
            roomSession: roomSession
                ? { isGuildRoom: roomSession.isGuildRoom, isRoomOwner: roomSession.isRoomOwner, controllerLevel: roomSession.controllerLevel }
                : null,
            secondsLeft,
            furniCount,
            furniLimit,
            builderPlacementAllowedInCurrentRoom,
            builderPlacementBlockedByVisitors,
            visitorCount,
            playTestRestricted: IsPlayTestRestricted(roomSession)
        });
    },

    isDraggable: (offer) => {
        const roomSession = GetRoomSession();
        const { currentType } = get();

        return (
            ((DRAG_AND_DROP_ENABLED &&
                roomSession &&
                offer.page &&
                offer.page.layoutCode !== 'sold_ltd_items' &&
                currentType === CatalogType.NORMAL &&
                !IsPlayTestRestricted(roomSession) &&
                GetClubMemberLevel() >= offer.clubLevel &&
                (roomSession.isRoomOwner || (roomSession.isGuildRoom && roomSession.controllerLevel >= RoomControllerLevel.GUILD_MEMBER))) ||
                (currentType === CatalogType.BUILDER && get().getBuilderFurniPlaceableStatus(offer) === BuilderFurniPlaceableStatus.OKAY)) &&
            offer.pricingModel !== Offer.PRICING_MODEL_BUNDLE &&
            offer.pricingModel !== Offer.PRICING_MODEL_MULTI &&
            offer.product.productType !== ProductTypeEnum.EFFECT &&
            offer.product.productType !== ProductTypeEnum.HABBO_CLUB &&
            offer.product.productType !== ProductTypeEnum.CHAT_STYLE
        );
    },

    requestOfferToMover: (offer) => {
        if (!get().isDraggable(offer)) return;

        const product = offer.product;

        if (!product) return;

        let category = 0;

        switch (product.productType) {
            case ProductTypeEnum.FLOOR:
                category = RoomObjectCategory.FLOOR;
                break;
            case ProductTypeEnum.WALL:
                category = RoomObjectCategory.WALL;
                break;
        }

        // A recolourable furni follows the cursor in the colour it will be placed in.
        const recolor = recolorablePlacementColor(product.furnitureData?.className);

        if (
            GetRoomEngine().processRoomObjectPlacement(
                RoomObjectPlacementSource.CATALOG,
                -offer.offerId,
                category,
                product.productClassId,
                product.extraParam,
                recolorableObjectData(recolor)
            )
        ) {
            set({ purchasableOffer: offer, objectMoverRequested: true, isVisible: false });
        }
    },

    cancelObjectMover: () => {
        if (!get().purchasableOffer) return;

        GetRoomEngine().cancelRoomObjectInsert();

        set({ objectMoverRequested: false, purchasableOffer: null });
    },

    resetObjectMover: (flag = true) => {
        set(get().objectMoverRequested && flag ? { objectMoverRequested: false, isVisible: true } : { objectMoverRequested: false });
    },

    setPlacedObjectPurchaseData: (placedObjectPurchaseData) => set({ placedObjectPurchaseData }),

    resetRoomPaint: (planeType, type) => {
        const roomEngine = GetRoomEngine();

        let wallType = roomEngine.getRoomInstanceVariable<string>(roomEngine.activeRoomId, RoomObjectVariable.ROOM_WALL_TYPE);
        let floorType = roomEngine.getRoomInstanceVariable<string>(roomEngine.activeRoomId, RoomObjectVariable.ROOM_FLOOR_TYPE);
        let landscapeType = roomEngine.getRoomInstanceVariable<string>(roomEngine.activeRoomId, RoomObjectVariable.ROOM_LANDSCAPE_TYPE);

        wallType = wallType?.length ? wallType : '101';
        floorType = floorType?.length ? floorType : '101';
        landscapeType = landscapeType?.length ? landscapeType : '1.1';

        switch (planeType) {
            case 'floor':
                roomEngine.updateRoomInstancePlaneType(roomEngine.activeRoomId, type, wallType, landscapeType, true);
                return;
            case 'wallpaper':
                roomEngine.updateRoomInstancePlaneType(roomEngine.activeRoomId, floorType, type, landscapeType, true);
                return;
            case 'landscape':
                roomEngine.updateRoomInstancePlaneType(roomEngine.activeRoomId, floorType, wallType, type, true);
                return;
            default:
                roomEngine.updateRoomInstancePlaneType(roomEngine.activeRoomId, floorType, wallType, landscapeType, true);
                return;
        }
    },

    resetPlacedOfferData: (flag = false) => {
        if (!flag) get().resetObjectMover();

        const previous = get().placedObjectPurchaseData;

        if (previous) {
            switch (previous.category) {
                case RoomObjectCategory.FLOOR:
                    GetRoomEngine().removeRoomObjectFloor(previous.roomId, previous.objectId);
                    break;
                case RoomObjectCategory.WALL:
                    switch (previous.furniData.className) {
                        case 'floor':
                        case 'wallpaper':
                        case 'landscape':
                            get().resetRoomPaint('reset', '');
                            break;
                        default:
                            GetRoomEngine().removeRoomObjectWall(previous.roomId, previous.objectId);
                            break;
                    }
                    break;
                default:
                    GetRoomEngine().deleteRoomObject(previous.objectId, previous.category);
                    break;
            }
        }

        set({ placedObjectPurchaseData: null });
    },

    refreshIndex: () => invalidateCatalogIndex(get().currentType),

    refreshCurrentPage: () => {
        const { currentType, pageId } = get();

        if (pageId > -1) invalidateCatalogPage(currentType, pageId);
    },

    retryCurrentPage: () => {
        const { currentType, pageId } = get();

        if (pageId > -1) refetchCatalogPage(currentType, pageId);
    }
}));
