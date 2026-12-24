import {
    BuildersClubFurniCountMessageEvent,
    BuildersClubPlacementWarningMessageEvent,
    BuildersClubPlaceRoomItemMessageComposer,
    BuildersClubPlaceWallItemMessageComposer,
    BuildersClubQueryFurniCountMessageComposer,
    BuildersClubSubscriptionStatusMessageEvent,
    CatalogPageMessageEvent,
    CatalogPagesListEvent,
    CatalogPublishedMessageEvent,
    FurniturePlaceComposer,
    FurniturePlacePaintComposer,
    GetRoomEngine,
    GetSessionDataManager,
    GetTickerTime,
    LegacyDataType,
    LimitedEditionSoldOutEvent,
    MarketplaceMakeOfferResult,
    NftMarketplaceMakeOfferResultEvent,
    ProductOfferEvent,
    PurchaseErrorMessageEvent,
    PurchaseNotAllowedMessageEvent,
    PurchaseOKMessageEvent,
    RoomEngineObjectEvent,
    RoomEngineObjectPlacedEvent,
    type RoomEngineObjectPlacedOnUserEvent,
    RoomObjectType,
    RoomObjectVariable,
    RoomPreviewer,
    RoomSessionEvent,
    UserSubscriptionEvent,
    UserSubscriptionParser,
    Vector3d
} from '@octane/renderer';
import { useQueryClient } from '@tanstack/react-query';
import { type FC, useEffect, useRef } from 'react';
import {
    CatalogPage,
    CatalogType,
    DispatchUiEvent,
    FurniCategory,
    formatRecolor,
    GetRoomSession,
    type ICatalogNode,
    LocalizeText,
    localizeWithFallback,
    NO_RECOLOR,
    NotificationAlertType,
    NotificationBubbleType,
    PageLocalization,
    PlacedObjectPurchaseData,
    PlaySound,
    SendMessageComposer,
    SoundNames
} from '../../api';
import {
    CatalogInitGiftEvent,
    CatalogPurchasedEvent,
    CatalogPurchaseFailureEvent,
    CatalogPurchaseNotAllowedEvent,
    CatalogPurchaseSoldOutEvent,
    InventoryFurniAddedEvent
} from '../../events';
import { useConnectionState, useMessageEvent, useOctaneEvent, useUiEvent } from '../events';
import { useNotificationActions } from '../notification';
import { finishPlaceMore, useBuildersClubPlaceMoreStore } from './buildersClubPlaceMore';
import { DUMMY_PAGE_ID_FOR_OFFER_SEARCH, useCatalogStore } from './catalogStore';
import { recolorablePlacementColor } from './recolorableColorStore';
import { getNodesByOfferIdFromMap, isAnswerToSearchResult, RoomObjectCategory, resolveOfferPageId, restoreCatalogActivePath } from './useCatalog.helpers';
import { useCatalogNewAdditions } from './useCatalogNewAdditions';
import { useCatalogPlaceMultipleItems } from './useCatalogPlaceMultipleItems';
import {
    bindCatalogQueryClient,
    buildPurchasableOffer,
    cacheLateCatalogIndex,
    cacheLateCatalogPage,
    cloneCachedCatalogPages,
    dropCatalogCache,
    invalidateAllCatalogIndexes,
    invalidateCatalogPage,
    invalidateCatalogPages,
    isOfferAllowedInCatalogType,
    type ParserPage,
    prefetchCatalogIndex,
    readCatalogIndex,
    useCatalogIndexQuery,
    useCatalogPageQuery
} from './useCatalogQueries';

/** BuildersClubPlacementWarning type of a floor placement; anything else is a wall placement. */
const BUILDERS_CLUB_PLACEMENT_FLOOR = 0;

const scheduleWhenIdle = (run: () => void): void => {
    const idle = (globalThis as { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number }).requestIdleCallback;

    if (typeof idle === 'function') idle(run, { timeout: 5000 });
    else setTimeout(run, 1000);
};

export const useCatalogEffects = (): void => {
    const queryClient = useQueryClient();
    const connectionState = useConnectionState();
    const { simpleAlert = null, showConfirm = null, showSingleBubble = null } = useNotificationActions();
    const [catalogPlaceMultipleObjects, setCatalogPlaceMultipleObjectsPreference] = useCatalogPlaceMultipleItems();
    const wasAuthenticated = useRef(connectionState.authenticated);

    const isVisible = useCatalogStore((state) => state.isVisible);
    const currentType = useCatalogStore((state) => state.currentType);
    const pageId = useCatalogStore((state) => state.pageId);
    const pendingRequest = useCatalogStore((state) => state.pendingRequest);
    const pendingOfferId = useCatalogStore((state) => state.pendingOfferId);

    const indexQuery = useCatalogIndexQuery(currentType, isVisible);
    const pageQuery = useCatalogPageQuery(currentType, pageId, isVisible);

    // Bound in the render phase, not only in the effect below: store actions
    // invoked by child effects that commit in the same pass (e.g. a sibling
    // effect calling activateNode) must find the client before this hook's
    // own effect has had a chance to run. Idempotent - just replaces the
    // module-level reference, safe to call every render.
    bindCatalogQueryClient(queryClient);

    useEffect(() => {
        bindCatalogQueryClient(queryClient);

        return () => bindCatalogQueryClient(null);
    }, [queryClient]);

    // Catalog replies that arrive while no request waits for them are kept too: a one-shot listener that gave up
    // used to drop them, and the window stayed empty or on its placeholder page.
    useMessageEvent<CatalogPagesListEvent>(CatalogPagesListEvent, (event) => cacheLateCatalogIndex(queryClient, event.getParser()));
    useMessageEvent<CatalogPageMessageEvent>(CatalogPageMessageEvent, (event) => {
        useCatalogStore.getState().clearLimitedItemsLeft();
        cacheLateCatalogPage(queryClient, event.getParser() as unknown as ParserPage);
    });

    useEffect(() => {
        useCatalogStore.getState().setRoomPreviewer(new RoomPreviewer(GetRoomEngine(), ++RoomPreviewer.PREVIEW_COUNTER));

        return () => {
            const previewer = useCatalogStore.getState().roomPreviewer;

            previewer?.dispose();
            useCatalogStore.getState().setRoomPreviewer(null);
        };
    }, []);

    useEffect(() => {
        useCatalogStore.getState().setCatalogPlaceMultipleObjects(catalogPlaceMultipleObjects);
    }, [catalogPlaceMultipleObjects]);

    useEffect(
        () =>
            useCatalogStore.subscribe((state, previous) => {
                if (state.catalogPlaceMultipleObjects !== previous.catalogPlaceMultipleObjects)
                    setCatalogPlaceMultipleObjectsPreference(state.catalogPlaceMultipleObjects);
            }),
        [setCatalogPlaceMultipleObjectsPreference]
    );

    // Index prefetch on login, and cache drop on logout.
    //
    // Deviation from the brief: this is a transition, not a level check. The
    // brief's version calls dropCatalogCache() whenever authenticated is
    // false, including on first mount - which would wipe a cache seeded
    // before mount (as this file's own tests do) and any login prefetch
    // whenever the host mounts after authentication already happened.
    // Tracking the previous value lets drop fire only on true -> false, and
    // the idle prefetch fire whenever authenticated is true, mount included.
    useEffect(() => {
        const was = wasAuthenticated.current;

        wasAuthenticated.current = connectionState.authenticated;

        if (connectionState.authenticated) {
            scheduleWhenIdle(() => prefetchCatalogIndex(useCatalogStore.getState().currentType));

            return;
        }

        if (was) dropCatalogCache();
    }, [connectionState.authenticated]);

    // Opening the catalog: the Builders Club counters. New furnidata comes from the server (FurnitureDataReload).
    useEffect(() => {
        if (!isVisible) return;

        SendMessageComposer(new BuildersClubQueryFurniCountMessageComposer());
    }, [isVisible, currentType]);

    // AIR new additions: before the default first page, so the new_additions page can win.
    useCatalogNewAdditions(isVisible, currentType, !!indexQuery.data);

    // Pending deep link and default first page, once the index is in cache.
    useEffect(() => {
        if (!indexQuery.data) return;

        useCatalogStore.getState().resolvePendingRequest();
    }, [indexQuery.data, isVisible, pendingRequest]);

    // Pending request stored while the index was missing: the query above is
    // enabled only while visible, and the store sets isVisible when it stores
    // the request, so the fetch starts on its own.

    // Page data arrival: front page items and the deep-linked offer.
    useEffect(() => {
        const data = pageQuery.data;

        if (!data || pageQuery.isPlaceholderData) return;

        if (data.frontPageItems.length) useCatalogStore.getState().setFrontPageItems(data.frontPageItems);

        useCatalogStore.getState().consumePendingOffer(data.page);
    }, [pageQuery.data, pageQuery.isPlaceholderData, pendingOfferId]);

    // Index refetched (publish, admin): keep the active path on the new tree.
    useEffect(() => {
        const data = indexQuery.data;

        if (!data) return;

        const { activeNodes, pageId: activePageId, searchResult } = useCatalogStore.getState();

        // While searching no node is active on purpose; the search view reruns on the new tree.
        if (searchResult) return;

        if (
            activePageId > -1 &&
            (!activeNodes.length || activeNodes.at(-1).pageId !== activePageId || !isNodeInTree(activeNodes.at(-1) ?? null, data.rootNode))
        ) {
            useCatalogStore.setState({ activeNodes: restoreCatalogActivePath(data.rootNode, activePageId) });
        }
    }, [indexQuery.data]);

    useEffect(() => {
        const refresh = () => {
            useCatalogStore.getState().bumpLocalizationVersion();
            cloneCachedCatalogPages();
        };

        window.addEventListener('octane-localization-updated', refresh);

        return () => window.removeEventListener('octane-localization-updated', refresh);
    }, []);

    useMessageEvent<PurchaseOKMessageEvent>(PurchaseOKMessageEvent, (event) => {
        const { currentType: type, pageId: activePageId } = useCatalogStore.getState();

        DispatchUiEvent(new CatalogPurchasedEvent(event.getParser().offer));

        if (activePageId > -1) invalidateCatalogPage(type, activePageId);
    });

    // A refused purchase takes back the half-transparent furni a placement purchase put in the room: it used to stay
    // there, looking bought, until the room was reloaded. With no placement pending this does nothing.
    const takeBackRefusedPlacement = () => useCatalogStore.getState().resetPlacedOfferData(true);

    useMessageEvent<PurchaseErrorMessageEvent>(PurchaseErrorMessageEvent, (event) => {
        takeBackRefusedPlacement();
        DispatchUiEvent(new CatalogPurchaseFailureEvent(event.getParser().code));
    });

    useMessageEvent<PurchaseNotAllowedMessageEvent>(PurchaseNotAllowedMessageEvent, (event) => {
        takeBackRefusedPlacement();
        DispatchUiEvent(new CatalogPurchaseNotAllowedEvent(event.getParser().code));
    });

    useMessageEvent<LimitedEditionSoldOutEvent>(LimitedEditionSoldOutEvent, () => {
        const { currentType: type, pageId: activePageId } = useCatalogStore.getState();

        takeBackRefusedPlacement();

        DispatchUiEvent(new CatalogPurchaseSoldOutEvent());

        if (activePageId > -1) invalidateCatalogPage(type, activePageId);
    });

    useMessageEvent<ProductOfferEvent>(ProductOfferEvent, (event) => {
        const offerData = event.getParser().offer;

        if (!offerData?.products.length) return;

        const offer = buildPurchasableOffer(offerData);

        if (!offer) return;

        const state = useCatalogStore.getState();

        if (offer.product?.isUniqueLimitedItem) state.setLimitedItemsLeft(offer.offerId, offer.product.uniqueLimitedItemsLeft);

        if (!isOfferAllowedInCatalogType(offer, state.currentType)) return;

        const isSelected = isAnswerToSearchResult(state.currentOffer, offer);
        const waiting = isSelected ? state.currentOffer : state.searchResult?.offers.find((entry) => isAnswerToSearchResult(entry, offer));
        const searchedOfferId = waiting?.offerId ?? offer.offerId;
        const index = readCatalogIndex(state.currentType);
        const matchingNodes =
            getNodesByOfferIdFromMap(searchedOfferId, index?.offersToNodes, true) || getNodesByOfferIdFromMap(searchedOfferId, index?.offersToNodes);
        const referencePage = state.pageOverride ?? pageQuery.data?.page ?? null;

        if (matchingNodes?.length) {
            offer.page = new CatalogPage(
                matchingNodes[0].pageId,
                referencePage?.layoutCode || 'default_3x3',
                referencePage?.localization || new PageLocalization([], []),
                [],
                referencePage?.acceptSeasonCurrencyAsCredits || false,
                referencePage?.mode ?? CatalogPage.MODE_NORMAL
            );
        } else {
            offer.page = referencePage;
        }

        // Only when that search result is still the one waiting for it: a reply landing after the player opened another
        // page (or closed the catalogue) used to put this offer over that page.
        if (isSelected) state.selectCatalogOffer(offer);
        // A search result tile is built from the furni data; the server's offer brings its limited edition numbers.
        state.replaceSearchResultOffer(offer, searchedOfferId);
    });

    const showMakeOfferResult = (result: number) => {
        if (!simpleAlert) return;

        const title = LocalizeText(result === 1 ? 'inventory.marketplace.result.title.success' : 'inventory.marketplace.result.title.failure');

        simpleAlert(LocalizeText(`inventory.marketplace.result.${result}`), NotificationAlertType.DEFAULT, null, null, title);
    };

    useMessageEvent<MarketplaceMakeOfferResult>(MarketplaceMakeOfferResult, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        showMakeOfferResult(parser.result);
    });

    // AIR MarketplaceModel.endOfferMaking: a collectible's offer answers with the same result codes.
    useMessageEvent<NftMarketplaceMakeOfferResultEvent>(NftMarketplaceMakeOfferResultEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        showMakeOfferResult(parser.result);
    });

    useMessageEvent<CatalogPublishedMessageEvent>(CatalogPublishedMessageEvent, () => {
        if (!connectionState.authenticated) return;

        // Every type: a publish while one catalog is open left the other types' indexes stale.
        invalidateAllCatalogIndexes();
        invalidateCatalogPages();

        // Official HabboCatalog: say that the catalogue changed, in an alert while it is open and a bubble otherwise.
        const description = localizeWithFallback('catalog.alert.published.description', 'The catalogue has been updated.');

        if (useCatalogStore.getState().isVisible) {
            simpleAlert?.(description, NotificationAlertType.DEFAULT, null, null, localizeWithFallback('catalog.alert.published.title', 'Catalogue updated'));
        } else {
            showSingleBubble?.(description, NotificationBubbleType.INFO);
        }
    });

    useMessageEvent<UserSubscriptionEvent>(UserSubscriptionEvent, (event) => {
        if (event.getParser()?.responseType !== UserSubscriptionParser.RESPONSE_TYPE_PURCHASE) return;

        const { pageBeforeClub, currentType: type } = useCatalogStore.getState();

        invalidateAllCatalogIndexes();
        invalidateCatalogPages();

        if (pageBeforeClub < 0) return;

        useCatalogStore.setState({ pageBeforeClub: -1 });

        if (type === CatalogType.NORMAL) useCatalogStore.getState().openPageById(pageBeforeClub);
    });

    useMessageEvent<BuildersClubFurniCountMessageEvent>(BuildersClubFurniCountMessageEvent, (event) => {
        useCatalogStore.getState().setBuildersClubFurniCount(event.getParser().furniCount);
    });

    // Habbo asks before a Builders Club placement takes a trial owner's room out of the navigator: the server
    // echoes the placement and only places it once it comes back confirmed.
    useMessageEvent<BuildersClubPlacementWarningMessageEvent>(BuildersClubPlacementWarningMessageEvent, (event) => {
        const parser = event.getParser();

        if (!parser || !showConfirm) return;

        const composer =
            parser.typeCode === BUILDERS_CLUB_PLACEMENT_FLOOR
                ? new BuildersClubPlaceRoomItemMessageComposer(parser.pageId, parser.offerId, parser.extraParam, parser.x, parser.y, parser.direction, true)
                : new BuildersClubPlaceWallItemMessageComposer(parser.pageId, parser.offerId, parser.extraParam, parser.wallLocation, true);

        showConfirm(LocalizeText('room.confirm.hide_room'), () => SendMessageComposer(composer), null, null, null, LocalizeText('generic.alert.title'));
    });

    useMessageEvent<BuildersClubSubscriptionStatusMessageEvent>(BuildersClubSubscriptionStatusMessageEvent, (event) => {
        const parser = event.getParser();

        useCatalogStore.getState().setBuildersClubSubscription({
            furniLimit: parser.furniLimit,
            maxFurniLimit: parser.maxFurniLimit,
            secondsLeft: parser.secondsLeft,
            updateTime: GetTickerTime(),
            secondsLeftWithGrace: parser.secondsLeftWithGrace,
            placementBlockedByVisitors: parser.placementBlockedByVisitors,
            placementAllowedInCurrentRoom: parser.placementAllowedInCurrentRoom
        });
    });

    useUiEvent<CatalogPurchasedEvent>(CatalogPurchasedEvent.PURCHASE_SUCCESS, () => PlaySound(SoundNames.CREDITS));

    // A furni still on the cursor when the room is left is not placed in the next room: a drop there belonged to
    // another placement, yet bought the old offer or placed a Builders Club copy of it.
    useOctaneEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, () => {
        useBuildersClubPlaceMoreStore.getState().setPending(null);
        useCatalogStore.setState({ placementToBuy: null });

        if (useCatalogStore.getState().objectMoverRequested) useCatalogStore.setState({ objectMoverRequested: false, purchasableOffer: null });
    });

    useOctaneEvent<RoomEngineObjectPlacedOnUserEvent>(RoomEngineObjectEvent.PLACED_ON_USER, (event) => {
        const state = useCatalogStore.getState();
        const offer = state.purchasableOffer;

        if (!state.objectMoverRequested || !offer || event.droppedObjectId !== -offer.offerId) return;

        const extraData = state.purchaseOptions.extraData;
        const isNormal = state.currentType === CatalogType.NORMAL;
        const userData = GetRoomSession()?.userDataManager.getUserDataByIndex(event.objectId);

        state.cancelObjectMover();
        useCatalogStore.setState({ isVisible: true });

        const isOtherPlayer = !!userData && userData.type === RoomObjectType.USER && userData.webID !== GetSessionDataManager().userId;

        if (!isNormal || !isOtherPlayer || !offer.giftable) return;

        const pageId = resolveOfferPageId(offer, readCatalogIndex(CatalogType.NORMAL)?.offersToNodes);

        DispatchUiEvent(new CatalogInitGiftEvent(pageId, offer.offerId, extraData, userData.name));
    });

    useOctaneEvent<RoomEngineObjectPlacedEvent>(RoomEngineObjectPlacedEvent.PLACED, (event) => {
        const state = useCatalogStore.getState();

        // The infostand's "place more" put this furni on the cursor, not the catalogue.
        if (!state.objectMoverRequested && finishPlaceMore(event)) return;

        if (!state.objectMoverRequested || event.type !== RoomEngineObjectPlacedEvent.PLACED) return;

        // Another placement (inventory, pet, bot, place more) took the cursor after the catalogue's: its drop is no
        // purchase, and the catalogue's own drag was given up when it was replaced.
        if (state.purchasableOffer && event.objectId !== -state.purchasableOffer.offerId) {
            useCatalogStore.setState({ objectMoverRequested: false, purchasableOffer: null });

            return;
        }

        state.resetPlacedOfferData(true);

        const purchasableOffer = state.purchasableOffer;

        if (!purchasableOffer) {
            state.resetObjectMover();

            return;
        }

        const product = purchasableOffer.product;
        let placed = false;

        if (event.category === RoomObjectCategory.WALL) {
            switch (product.furnitureData.className) {
                case 'floor':
                case 'wallpaper':
                case 'landscape':
                    placed = event.placedOnFloor || event.placedOnWall;
                    break;
                default:
                    placed = event.placedInRoom;
                    break;
            }
        } else {
            placed = event.placedInRoom;
        }

        if (!placed) {
            state.resetObjectMover();

            return;
        }

        // What the page asked the buyer to pick (the group of a group furni) is bought with the dropped furni too.
        const pickedExtraParam = state.purchaseOptions.extraParamRequired && state.purchaseOptions.extraData ? state.purchaseOptions.extraData : null;

        state.setPlacedObjectPurchaseData(
            new PlacedObjectPurchaseData(
                event.roomId,
                event.objectId,
                event.category,
                event.wallLocation,
                event.x,
                event.y,
                event.direction,
                purchasableOffer,
                pickedExtraParam
            )
        );

        switch (state.currentType) {
            case CatalogType.NORMAL: {
                switch (event.category) {
                    case RoomObjectCategory.FLOOR:
                        GetRoomEngine().addFurnitureFloor(
                            event.roomId,
                            event.objectId,
                            product.productClassId,
                            new Vector3d(event.x, event.y, event.z),
                            new Vector3d(event.direction),
                            0,
                            new LegacyDataType()
                        );
                        break;
                    case RoomObjectCategory.WALL: {
                        switch (product.furnitureData.className) {
                            case 'floor':
                            case 'wallpaper':
                            case 'landscape':
                                state.resetRoomPaint(product.furnitureData.className, product.extraParam);
                                break;
                            default:
                                GetRoomEngine().addFurnitureWall(
                                    event.roomId,
                                    event.objectId,
                                    product.productClassId,
                                    new Vector3d(event.x, event.y, event.z),
                                    new Vector3d(event.direction * 45),
                                    0,
                                    event.instanceData,
                                    0
                                );
                                break;
                        }
                    }
                }

                const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

                if (roomObject) roomObject.model.setValue(RoomObjectVariable.FURNITURE_ALPHA_MULTIPLIER, 0.5);

                useCatalogStore.setState((current) => ({ placementToBuy: current.placedObjectPurchaseData }));
                break;
            }
            case CatalogType.BUILDER: {
                const placeBuilderItem = () => {
                    let builderPageId = purchasableOffer.page.pageId;

                    if (builderPageId === DUMMY_PAGE_ID_FOR_OFFER_SEARCH) builderPageId = -1;

                    // A recolourable furni is placed in the colour picked on its page, sent as "R,G,B".
                    const recolor = recolorablePlacementColor(product.furnitureData?.className);
                    const extraParam = recolor === NO_RECOLOR ? product.extraParam : formatRecolor(recolor);

                    switch (event.category) {
                        case RoomObjectCategory.FLOOR:
                            SendMessageComposer(
                                new BuildersClubPlaceRoomItemMessageComposer(
                                    builderPageId,
                                    purchasableOffer.offerId,
                                    extraParam,
                                    event.x,
                                    event.y,
                                    event.direction
                                )
                            );
                            break;
                        case RoomObjectCategory.WALL:
                            SendMessageComposer(
                                new BuildersClubPlaceWallItemMessageComposer(builderPageId, purchasableOffer.offerId, extraParam, event.wallLocation)
                            );
                            break;
                    }

                    const latest = useCatalogStore.getState();

                    if (latest.catalogPlaceMultipleObjects && latest.furniCount + 1 < latest.furniLimit) {
                        latest.requestOfferToMover(purchasableOffer);

                        return;
                    }

                    latest.resetObjectMover();
                    useCatalogStore.setState({ purchasableOffer: null });
                };

                // The server answers a placement that would hide the room with a warning to confirm.
                placeBuilderItem();
                break;
            }
        }
    });

    useUiEvent<InventoryFurniAddedEvent>(InventoryFurniAddedEvent.FURNI_ADDED, (event) => {
        const state = useCatalogStore.getState();
        const placedObjectPurchaseData = state.placedObjectPurchaseData;
        const roomEngine = GetRoomEngine();

        if (
            !placedObjectPurchaseData ||
            placedObjectPurchaseData.productClassId !== event.spriteId ||
            placedObjectPurchaseData.roomId !== roomEngine.activeRoomId
        )
            return;

        switch (event.category) {
            case FurniCategory.FLOOR: {
                const floorType = roomEngine.getRoomInstanceVariable(roomEngine.activeRoomId, RoomObjectVariable.ROOM_FLOOR_TYPE);

                if (placedObjectPurchaseData.extraParam !== floorType) SendMessageComposer(new FurniturePlacePaintComposer(event.id));
                break;
            }
            case FurniCategory.WALL_PAPER: {
                const wallType = roomEngine.getRoomInstanceVariable(roomEngine.activeRoomId, RoomObjectVariable.ROOM_WALL_TYPE);

                if (placedObjectPurchaseData.extraParam !== wallType) SendMessageComposer(new FurniturePlacePaintComposer(event.id));
                break;
            }
            case FurniCategory.LANDSCAPE: {
                const landscapeType = roomEngine.getRoomInstanceVariable(roomEngine.activeRoomId, RoomObjectVariable.ROOM_LANDSCAPE_TYPE);

                if (placedObjectPurchaseData.extraParam !== landscapeType) SendMessageComposer(new FurniturePlacePaintComposer(event.id));
                break;
            }
            default:
                SendMessageComposer(
                    new FurniturePlaceComposer(
                        event.id,
                        placedObjectPurchaseData.category,
                        placedObjectPurchaseData.wallLocation,
                        placedObjectPurchaseData.x,
                        placedObjectPurchaseData.y,
                        placedObjectPurchaseData.direction
                    )
                );
        }

        if (!state.catalogPlaceMultipleObjects) state.resetPlacedOfferData();
    });
};

const isNodeInTree = (node: ICatalogNode | null, root: ICatalogNode): boolean => {
    let current: ICatalogNode | null = node;

    while (current) {
        if (current === root) return true;

        current = current.parent;
    }

    return false;
};

export const CatalogEffectsHost: FC = () => {
    useCatalogEffects();

    return null;
};
