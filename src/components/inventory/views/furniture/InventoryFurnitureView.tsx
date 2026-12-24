import { InfiniteGrid } from '@layout/InfiniteGrid';
import {
    CreateLinkEvent,
    GetRoomEngine,
    GetSessionDataManager,
    type IRoomSession,
    RoomEngineUseProductEvent,
    type RoomPreviewer,
    Vector3d
} from '@octane/renderer';
import { type FC, useEffect, useMemo, useState } from 'react';
import { FaTrashAlt } from 'react-icons/fa';
import {
    attemptItemPlacement,
    DispatchMainEvent,
    DispatchUiEvent,
    FurniCategory,
    type FurnitureItem,
    type GroupItem,
    getGroupItemKey,
    inventoryPageOfSelection,
    isCollectiblesMarketplaceEnabled,
    isMarketplaceCollectibleItem,
    LocalizeText,
    localizeWithFallback
} from '../../../../api';
import { isPhotoItem } from '../../../../api/inventory/InventoryPhoto';
import { isAccountSafetyLocked } from '../../../../api/user/accountSafetyLock';
import { LayoutLimitedEditionCompactPlateView, LayoutRarityLevelView, LayoutRoomPreviewerView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { CatalogPostMarketplaceOfferEvent, DeleteItemConfirmEvent } from '../../../../events';
import { useInventoryFurni, useMarketplaceConfiguration, usePlayTestRestricted } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useFurniInfo } from '../../../../hooks/inventory/useFurniInfo';
import { isInventoryPetProduct } from '../../../../hooks/rooms/widgets/avatarInfo.products';
import { OctaneButton } from '../../../../layout';
import { type HandheldInventoryAction, HandheldInventorySelectionView } from '../HandheldInventorySelectionView';
import { InventoryCategoryEmptyView } from '../InventoryCategoryEmptyView';
import { InventoryCategoryLoadingView } from '../InventoryCategoryLoadingView';
import { InventoryFurnitureItemView } from './InventoryFurnitureItemView';
import { InventoryPhotoView } from './InventoryPhotoView';

const attemptPlaceMarketplaceOffer = (groupItem: GroupItem, collectible = false) => {
    const item = groupItem.getLastUnlockedItem();
    if (!item) return false;
    // A collectible goes to the Collectibles marketplace, one at a time, whether or not it is sellable for credits.
    if (collectible) {
        if (item.locked) return false;
        DispatchUiEvent(new CatalogPostMarketplaceOfferEvent(item, [item]));
        return true;
    }
    if (!item.sellable) return false;
    // Locked items (in a trade, the recycler or wired trading) are not for sale; with none left there is no offer.
    const sellable = groupItem.items.filter((value) => value.sellable && !value.locked);
    if (!sellable.length) return false;
    DispatchUiEvent(new CatalogPostMarketplaceOfferEvent(sellable[sellable.length - 1], sellable));
};

const attemptDeleteItem = (groupItem: GroupItem) => {
    const item = groupItem.getLastItem();
    if (!item) return;
    DispatchUiEvent(new DeleteItemConfirmEvent(item, groupItem.getTotalCount()));
};

export const InventoryFurnitureView: FC<{
    roomSession: IRoomSession;
    roomPreviewer: RoomPreviewer;
    filteredGroupItems: GroupItem[];
    /** Every item of the open tab, before the search and filters; empty shows AIR's empty_container. */
    sectionGroupItems?: GroupItem[];
}> = (props) => {
    const { roomSession = null, roomPreviewer = null, filteredGroupItems = [], sectionGroupItems = null } = props;
    const [isVisible, setIsVisible] = useState(false);
    const {
        groupItems = [],
        isLoaded = false,
        selectedItem = null,
        setSelectedItem = null,
        activate = null,
        deactivate = null
    } = useInventoryFurni('groupItems', 'isLoaded', 'selectedItem', 'setSelectedItem', 'activate', 'deactivate');
    const tabItems = sectionGroupItems ?? groupItems;
    // Phone layout: a finger on the preview looks at the furni (and may scroll past it); it does not pick it up as a
    // mouse press does. The place button is the way into the room there.
    const isHandheld = useIsHandheld();
    const playTestRestricted = usePlayTestRestricted();
    const { data: marketplaceConfiguration = null } = useMarketplaceConfiguration();
    const selectedCollectible = !!selectedItem && isCollectiblesMarketplaceEnabled(marketplaceConfiguration) && isMarketplaceCollectibleItem(selectedItem);

    const isPrivateRoom = !!roomSession?.isPrivateRoom;
    const canPlace = isPrivateRoom && !!selectedItem?.getUnlockedCount() && !playTestRestricted;

    /** AIR FurniView nextItemButton: which photo of the stack is looked at, counted back from the last. */
    const [photo, setPhoto] = useState({ key: '', index: 0 });
    const [viewedPhoto, setViewedPhoto] = useState<FurnitureItem | null>(null);
    const isPhoto = isPhotoItem(selectedItem?.getLastItem() ?? null);
    const photoKey = isPhoto && selectedItem ? getGroupItemKey(selectedItem) : '';
    const photoCount = isPhoto ? selectedItem.items.length : 0;
    const shownPhoto = photoCount ? selectedItem.items[photoCount - 1 - ((photo.key === photoKey ? photo.index : 0) % photoCount)] : null;
    const shownItem = shownPhoto ?? selectedItem?.getLastItem() ?? null;
    const info = useFurniInfo(selectedItem, shownItem);
    const furniData = shownItem
        ? shownItem.isWallItem
            ? GetSessionDataManager()?.getWallItemData?.(shownItem.type)
            : GetSessionDataManager()?.getFloorItemData?.(shownItem.type)
        : null;
    const isRentedHere = !!shownItem?.rentable && shownItem.flatId <= -1;
    const canExtend = isRentedHere && !!furniData?.rentCouldBeUsedForBuyout;
    const canBuyRented = isRentedHere && !!furniData?.purchaseCouldBeUsedForBuyout;
    /** AIR FurniView.updateActionButtons: no sale while the marketplace is off or the account is safety locked, and never of a photo. */
    const canSell =
        !!selectedItem &&
        !isPhoto &&
        !isAccountSafetyLocked() &&
        (selectedCollectible || (selectedItem.isSellable && marketplaceConfiguration?.enabled !== false));

    const placeShown = () => attemptItemPlacement(selectedItem, false, shownPhoto);
    const showNextPhoto = () => setPhoto({ key: photoKey, index: photo.key === photoKey ? photo.index + 1 : 1 });
    const openRent = (mode: 'extend' | 'buyout') =>
        CreateLinkEvent(`rent-furni/${mode}/${shownItem.ref}/${shownItem.isWallItem ? 'I' : 'S'}/${shownItem.type}`);

    const [page, setPage] = useState(0);
    const pageCount = Math.floor(filteredGroupItems.length / 200) + 1;
    const currentPage = Math.min(page, pageCount - 1);
    const pageNumbers = Array.from({ length: pageCount }, (_, index) => index);

    // The grid shows the page of the selected item: a search or another tab selects the first shown (page 1), while
    // an inventory change (a furni placed, one bought) keeps the page the player was on.
    useEffect(() => {
        setPage(inventoryPageOfSelection(filteredGroupItems, selectedItem, getGroupItemKey, 200));
    }, [filteredGroupItems, selectedItem]);

    // The selection follows the tab: an item of another tab (or one filtered away) gives way to the first shown.
    useEffect(() => {
        if (!setSelectedItem) return;
        if (selectedItem && filteredGroupItems.some((item) => item === selectedItem || getGroupItemKey(item) === getGroupItemKey(selectedItem))) return;

        setSelectedItem(filteredGroupItems[0] ?? null);
    }, [filteredGroupItems, selectedItem, setSelectedItem]);

    const tradeableCount = useMemo(() => {
        if (!selectedItem) return 0;
        return selectedItem.items.filter((item) => item.isTradable && !item.locked).length;
    }, [selectedItem]);

    const recyclableCount = useMemo(() => {
        if (!selectedItem) return 0;
        return selectedItem.items.filter((item) => item.recyclable && !item.locked).length;
    }, [selectedItem]);

    useEffect(() => {
        if (!selectedItem || !roomPreviewer) return;
        const furnitureItem = shownPhoto ?? selectedItem.getLastItem();
        if (!furnitureItem) return;

        roomPreviewer.reset(false);

        const isRoomDecoration =
            furnitureItem.category === FurniCategory.WALL_PAPER ||
            furnitureItem.category === FurniCategory.FLOOR ||
            furnitureItem.category === FurniCategory.LANDSCAPE;

        const engine = GetRoomEngine();
        let floorType = engine.getRoomInstanceVariable<string>(engine.activeRoomId, 'room_floor_type') || '101';
        let wallType = engine.getRoomInstanceVariable<string>(engine.activeRoomId, 'room_wall_type') || '101';
        let landscapeType = engine.getRoomInstanceVariable<string>(engine.activeRoomId, 'room_landscape_type') || '1.1';

        if (isRoomDecoration) {
            floorType = furnitureItem.category === FurniCategory.FLOOR ? selectedItem.stuffData.getLegacyString() : floorType;
            wallType = furnitureItem.category === FurniCategory.WALL_PAPER ? selectedItem.stuffData.getLegacyString() : wallType;
            landscapeType = furnitureItem.category === FurniCategory.LANDSCAPE ? selectedItem.stuffData.getLegacyString() : landscapeType;
            roomPreviewer.updateRoomWallsAndFloorVisibility(true, true);
            roomPreviewer.updateObjectRoom(floorType, wallType, landscapeType);
            if (furnitureItem.category === FurniCategory.LANDSCAPE) {
                const data = GetSessionDataManager().getWallItemDataByName('window_double_default');
                if (data) roomPreviewer.addWallItemIntoRoom(data.id, new Vector3d(90, 0, 0), data.customParams);
            }
            return;
        }

        roomPreviewer.updateObjectRoom(floorType, wallType, landscapeType);
        roomPreviewer.updateRoomWallsAndFloorVisibility(selectedItem.isWallItem, true);
        if (selectedItem.isWallItem) {
            roomPreviewer.addWallItemIntoRoom(selectedItem.type, new Vector3d(90), furnitureItem.stuffData.getLegacyString());
        } else {
            roomPreviewer.addFurnitureIntoRoom(selectedItem.type, new Vector3d(90), selectedItem.stuffData, furnitureItem.extra.toString());
        }
    }, [roomPreviewer, selectedItem, shownPhoto]);

    useEffect(() => {
        if (!isVisible) return;
        const id = activate();
        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    useEffect(() => {
        setIsVisible(true);
        return () => setIsVisible(false);
    }, []);

    if (!tabItems?.length) {
        if (!isLoaded) return <InventoryCategoryLoadingView />;

        return <InventoryCategoryEmptyView desc={LocalizeText('inventory.empty.desc')} title={LocalizeText('inventory.empty.title')} />;
    }

    const applySelectedProduct = () => {
        const item = selectedItem?.getLastItem();

        if (!item || !roomSession) return;

        DispatchMainEvent(new RoomEngineUseProductEvent(RoomEngineUseProductEvent.USE_PRODUCT_FROM_INVENTORY, roomSession.roomId, -1, -1, item.ref, item.type));
    };

    const nextLabel = localizeWithFallback('inventory.furni.next', 'Next');
    const viewLabel = localizeWithFallback('inventory.furni.view', 'View');
    const extendLabel = localizeWithFallback('inventory.furni.extendrent', 'Extend');
    const buyoutLabel = localizeWithFallback('inventory.furni.buyrenteditem', 'Buy for good');
    const photoWindow = viewedPhoto && <InventoryPhotoView item={viewedPhoto} name={info.name} onClose={() => setViewedPhoto(null)} />;

    // Phone layout: the grid, and under it (beside it on a phone held on its side) the chosen furni as a bar with
    // "place in room"; its preview and the other actions (use, sell, delete) open from the bar.
    if (isHandheld) {
        const pageItems = filteredGroupItems.slice(currentPage * 200, (currentPage + 1) * 200);
        const actions: HandheldInventoryAction[] = [];

        if (selectedItem) {
            if (roomSession?.isPrivateRoom && isInventoryPetProduct(selectedItem.category)) {
                actions.push({
                    key: 'use',
                    label: LocalizeText('inventory.furni.use'),
                    disabled: !selectedItem.getUnlockedCount() || playTestRestricted,
                    onClick: applySelectedProduct
                });
            }

            if (isPhoto) {
                if (photoCount > 1) actions.push({ key: 'next', label: nextLabel, onClick: showNextPhoto });
                actions.push({ key: 'view', label: viewLabel, onClick: () => setViewedPhoto(shownPhoto) });
            }

            if (canExtend) actions.push({ key: 'extend', label: extendLabel, onClick: () => openRent('extend') });
            if (canBuyRented) actions.push({ key: 'buyout', label: buyoutLabel, onClick: () => openRent('buyout') });

            if (canSell) {
                actions.push({
                    key: 'sell',
                    label: LocalizeText('inventory.marketplace.sell'),
                    onClick: () => attemptPlaceMarketplaceOffer(selectedItem, selectedCollectible)
                });
            }

            actions.push({ key: 'delete', label: LocalizeText('generic.delete'), danger: true, onClick: () => attemptDeleteItem(selectedItem) });
        }

        return (
            <NativeTextTree>
                <div className="octane-handheld-inv__pane is-furni">
                    <div className="octane-handheld-inv__gridbox">
                        <InfiniteGrid<GroupItem>
                            squareItems
                            columnCount={6}
                            columnGap={6}
                            itemKey={getGroupItemKey}
                            itemRender={(item) => <InventoryFurnitureItemView groupItem={item} isActive={item === selectedItem} onSelect={setSelectedItem} />}
                            items={pageItems}
                        />
                        {pageCount > 1 && (
                            <div className="octane-handheld-inv__pages">
                                {pageNumbers.map((page) => (
                                    <BaseButton key={page} aria-current={page === currentPage ? 'page' : undefined} onClick={() => setPage(page)}>
                                        {page + 1}
                                    </BaseButton>
                                ))}
                            </div>
                        )}
                    </div>
                    {selectedItem && (
                        <HandheldInventorySelectionView
                            actions={actions}
                            meta={`${
                                tradeableCount > 0
                                    ? localizeWithFallback('octane.handheld.inventory.tradable', '%count% tradable', ['count'], [String(tradeableCount)])
                                    : localizeWithFallback('octane.handheld.inventory.not_tradable', 'Not tradable')
                            } · ${
                                recyclableCount > 0
                                    ? localizeWithFallback('octane.handheld.inventory.recyclable', '%count% recyclable', ['count'], [String(recyclableCount)])
                                    : localizeWithFallback('octane.handheld.inventory.not_recyclable', 'Not recyclable')
                            }`}
                            name={info.name}
                            preview={
                                <>
                                    <LayoutRoomPreviewerView fitParent roomPreviewer={roomPreviewer} />
                                    {(info.description || info.extra) && (
                                        <div className="octane-handheld-inv__info">
                                            {info.description && <p>{info.description}</p>}
                                            {info.extra && <p>{info.extra}</p>}
                                        </div>
                                    )}
                                    <div className="octane-handheld-inv__preview-tools">
                                        <BaseButton onClick={() => roomPreviewer?.changeRoomObjectDirection()}>
                                            {localizeWithFallback('widget.furniture.button.rotate', 'Rotate')}
                                        </BaseButton>
                                        <BaseButton onClick={() => roomPreviewer?.changeRoomObjectState()}>
                                            {localizeWithFallback('widget.furniture.button.use', 'Use')}
                                        </BaseButton>
                                    </div>
                                    {selectedItem.stuffData.isUnique && (
                                        <LayoutLimitedEditionCompactPlateView
                                            className="octane-handheld-inv__plate"
                                            position="absolute"
                                            uniqueNumber={selectedItem.stuffData.uniqueNumber}
                                            uniqueSeries={selectedItem.stuffData.uniqueSeries}
                                        />
                                    )}
                                    {selectedItem.stuffData.rarityLevel > -1 && (
                                        <LayoutRarityLevelView
                                            className="octane-handheld-inv__plate"
                                            level={selectedItem.stuffData.rarityLevel}
                                            position="absolute"
                                        />
                                    )}
                                </>
                            }
                            primary={{
                                key: 'place',
                                label: LocalizeText('inventory.furni.placetoroom'),
                                disabled: !canPlace,
                                onClick: placeShown
                            }}
                            thumb={selectedItem.iconUrl ? <img alt="" draggable={false} src={selectedItem.iconUrl} /> : null}
                        />
                    )}
                    {photoWindow}
                </div>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-inventory-furni">
                <div className="octane-inventory-furni-grid">
                    <InfiniteGrid<GroupItem>
                        squareItems
                        classicScrollbar
                        columnCount={6}
                        columnGap={2}
                        rowGap={2}
                        itemKey={getGroupItemKey}
                        itemRender={(item) => <InventoryFurnitureItemView groupItem={item} isActive={item === selectedItem} onSelect={setSelectedItem} />}
                        items={filteredGroupItems.slice(currentPage * 200, (currentPage + 1) * 200)}
                    />
                    {pageCount > 1 && (
                        <div className="octane-inventory-pages">
                            {pageNumbers.map((page) => (
                                <BaseButton key={page} type="button" aria-current={page === currentPage ? 'page' : undefined} onClick={() => setPage(page)}>
                                    {page + 1}
                                </BaseButton>
                            ))}
                        </div>
                    )}
                </div>
                <div className="octane-inventory-furni-preview">
                    <div
                        className="octane-inventory-furni-preview-stage"
                        onPointerDown={(event) => {
                            if (isHandheld || event.button !== 0 || !isPrivateRoom || !selectedItem) return;
                            // AIR tradeable_info_region / recyclable_info_region: they only carry a tooltip, so a press on them
                            // does not pick the furni up as a press on the preview does.
                            if ((event.target as HTMLElement).closest('.octane-inventory-furni-status')) return;
                            if ([FurniCategory.FLOOR, FurniCategory.WALL_PAPER, FurniCategory.LANDSCAPE].includes(selectedItem.category)) return;
                            placeShown();
                        }}
                    >
                        <LayoutRoomPreviewerView
                            fitParent
                            roomPreviewer={roomPreviewer}
                            onPreviewClick={() => {
                                if (isPrivateRoom && !isHandheld) placeShown();
                            }}
                        />
                        {selectedItem && (
                            <div className="octane-inventory-furni-status">
                                <div
                                    className={`octane-inventory-furni-status-icon ${tradeableCount > 0 ? 'is-trade' : 'is-no-trade'}`}
                                    title={
                                        // AIR FurniView: the tooltips of tradeable_info_region.
                                        LocalizeText(tradeableCount > 0 ? 'inventory.furni.preview.tradeable_amount' : 'inventory.furni.preview.not_tradeable')
                                    }
                                >
                                    {tradeableCount > 0 && <span className="octane-inventory-furni-status-count is-trade-count">{tradeableCount}</span>}
                                </div>
                                <div
                                    className={`octane-inventory-furni-status-icon ${recyclableCount > 0 ? 'is-recycle' : 'is-no-recycle'}`}
                                    title={LocalizeText(
                                        recyclableCount > 0 ? 'inventory.furni.preview.recyclable_amount' : 'inventory.furni.preview.not_recyclable'
                                    )}
                                >
                                    {recyclableCount > 0 && <span className="octane-inventory-furni-status-count is-recycle-count">{recyclableCount}</span>}
                                </div>
                            </div>
                        )}
                        {selectedItem && (
                            <Hint content={LocalizeText('generic.delete')}>
                                <BaseButton
                                    type="button"
                                    className="octane-inventory-preview-delete"
                                    aria-label={LocalizeText('generic.delete')}
                                    onPointerDown={(event) => event.stopPropagation()}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        attemptDeleteItem(selectedItem);
                                    }}
                                >
                                    <FaTrashAlt aria-hidden="true" />
                                </BaseButton>
                            </Hint>
                        )}
                        {selectedItem?.stuffData.isUnique && (
                            <LayoutLimitedEditionCompactPlateView
                                className="top-2 inset-e-2"
                                position="absolute"
                                uniqueNumber={selectedItem.stuffData.uniqueNumber}
                                uniqueSeries={selectedItem.stuffData.uniqueSeries}
                            />
                        )}
                        {selectedItem && selectedItem.stuffData.rarityLevel > -1 && (
                            <LayoutRarityLevelView className="top-2 inset-e-2" level={selectedItem.stuffData.rarityLevel} position="absolute" />
                        )}
                    </div>
                    {selectedItem && (
                        <div className="octane-inventory-furni-details">
                            <div className="octane-inventory-furni-name">{info.name}</div>
                            {info.description && <div className="octane-inventory-furni-desc">{info.description}</div>}
                            {info.extra && <div className="octane-inventory-furni-extra">{info.extra}</div>}
                            <div className="octane-inventory-furni-actions">
                                <OctaneButton disabled={!canPlace} className="octane-inventory-btn-place" onClick={placeShown}>
                                    {LocalizeText('inventory.furni.placetoroom')}
                                </OctaneButton>
                                {/* AIR FurniView use_btn: a pet product is used on a pet straight from the inventory, in a private room. */}
                                {!!roomSession?.isPrivateRoom && isInventoryPetProduct(selectedItem.category) && (
                                    <OctaneButton
                                        disabled={!selectedItem.getUnlockedCount() || playTestRestricted}
                                        className="octane-inventory-btn-use"
                                        onClick={() => {
                                            const item = selectedItem.getLastItem();

                                            if (!item) return;

                                            DispatchMainEvent(
                                                new RoomEngineUseProductEvent(
                                                    RoomEngineUseProductEvent.USE_PRODUCT_FROM_INVENTORY,
                                                    roomSession.roomId,
                                                    -1,
                                                    -1,
                                                    item.ref,
                                                    item.type
                                                )
                                            );
                                        }}
                                    >
                                        {LocalizeText('inventory.furni.use')}
                                    </OctaneButton>
                                )}
                                <div className="octane-inventory-preview-controls">
                                    <BaseButton type="button" onClick={() => roomPreviewer?.changeRoomObjectDirection()}>
                                        {localizeWithFallback('widget.furniture.button.rotate', 'Rotate')}
                                    </BaseButton>
                                    <BaseButton type="button" onClick={() => roomPreviewer?.changeRoomObjectState()}>
                                        {localizeWithFallback('widget.furniture.button.use', 'Use')}
                                    </BaseButton>
                                </div>
                                {isPhoto && photoCount > 1 && <OctaneButton onClick={showNextPhoto}>{nextLabel}</OctaneButton>}
                                {isPhoto && <OctaneButton onClick={() => setViewedPhoto(shownPhoto)}>{viewLabel}</OctaneButton>}
                                {canExtend && <OctaneButton onClick={() => openRent('extend')}>{extendLabel}</OctaneButton>}
                                {canBuyRented && <OctaneButton onClick={() => openRent('buyout')}>{buyoutLabel}</OctaneButton>}
                                {canSell && (
                                    <OctaneButton
                                        className="octane-inventory-btn-sell"
                                        onClick={() => attemptPlaceMarketplaceOffer(selectedItem, selectedCollectible)}
                                    >
                                        {LocalizeText('inventory.marketplace.sell')}
                                    </OctaneButton>
                                )}
                            </div>
                        </div>
                    )}
                </div>
                {photoWindow}
            </div>
        </NativeTextTree>
    );
};
