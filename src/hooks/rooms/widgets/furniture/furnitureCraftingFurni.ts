import { GetRoomContentLoader, GetRoomEngine, GetSessionDataManager } from '@octane/renderer';
import type { GroupItem } from '../../../../api/inventory/GroupItem';
import { LocalizeText } from '../../../../api/utils/LocalizeText';

/** The furni behind a class name of a crafting table: a floor furni, or a wall furni when no floor furni has the name. */
export interface CraftingFurni {
    typeId: number;
    isWallItem: boolean;
}

/** AIR `CraftingWidget.showCraftingCategories`: the floor furni first, then the wall furni. */
export const resolveCraftingFurni = (className: string): CraftingFurni => {
    const floorTypeId = GetRoomContentLoader().getFurnitureFloorTypeIdForName(className) ?? -1;

    if (floorTypeId !== -1) return { typeId: floorTypeId, isWallItem: false };

    const wallTypeId = GetSessionDataManager().getWallItemDataByName(className)?.id ?? -1;

    return { typeId: wallTypeId, isWallItem: wallTypeId !== -1 };
};

export const craftingFurniIconUrl = ({ typeId, isWallItem }: CraftingFurni): string =>
    (isWallItem ? GetRoomEngine().getFurnitureWallIconUrl(typeId) : GetRoomEngine().getFurnitureFloorIconUrl(typeId)) ?? '';

export const craftingFurniName = ({ typeId, isWallItem }: CraftingFurni): string => LocalizeText(`${isWallItem ? 'wallItem' : 'roomItem'}.name.${typeId}`);

/**
 * The player's own furni of this kind (AIR `getNonRentedInventoryIds`). Floor and wall furni have type numbers of their
 * own, so the kind is compared too; a rented furni is on loan and the server refuses it.
 */
export const craftingInventoryIds = (groupItems: readonly GroupItem[] | null | undefined, { typeId, isWallItem }: CraftingFurni): number[] => {
    const ids: number[] = [];

    if (typeId === -1) return ids;

    for (const group of groupItems ?? []) {
        if (group.type !== typeId || group.isWallItem !== isWallItem) continue;

        for (const item of group.items) {
            if (!item.rentable) ids.push(item.id);
        }
    }

    return ids;
};
