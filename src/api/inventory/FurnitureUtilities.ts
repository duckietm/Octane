import { type FurnitureListItemParser, GetRoomEngine, type IObjectData, StringDataType } from '@octane/renderer';
import { FurniCategory } from './FurniCategory';
import type { FurnitureItem } from './FurnitureItem';
import { GroupItem } from './GroupItem';

export const createGroupItem = (type: number, category: number, stuffData: IObjectData, extra: number = NaN) =>
    new GroupItem(type, category, GetRoomEngine(), stuffData, extra);

export const getGuildFurniType = (spriteId: number, stuffData: IObjectData) => {
    let type = spriteId.toString();

    if (!(stuffData instanceof StringDataType)) return type;

    let i = 1;

    while (i < 5) {
        type = `${type},${stuffData.getValue(i)}`;

        i++;
    }

    return type;
};

const isChestCategory = (category: number): boolean => category === FurniCategory.FURNI_CHEST || category === FurniCategory.COINS_CHEST;

const isPlainChest = (stuffData: IObjectData): boolean => !(stuffData?.contentsCount > 0) && !stuffData?.chestName;

type StackedFurni = Pick<FurnitureItem, 'type' | 'isWallItem' | 'category' | 'stuffData' | 'isGroupable'>;

/**
 * Whether a furni goes on an existing stack (AIR FurniModel.addOrUpdateGroupableItem): the same furni, and the same
 * poster, the same group, a seed of the same rarity, and of the chests only the empty ones without a name.
 */
export const stacksWithGroup = (group: StackedFurni, item: StackedFurni): boolean => {
    if (group.type !== item.type || group.isWallItem !== item.isWallItem) return false;

    if (item.category === FurniCategory.MONSTERPLANT_SEED) return group.stuffData?.rarityLevel === item.stuffData?.rarityLevel;

    if (isChestCategory(item.category)) return isPlainChest(group.stuffData) && isPlainChest(item.stuffData);

    if (!group.isGroupable || !item.isGroupable) return false;

    if (item.category === FurniCategory.POSTER) return group.stuffData.getLegacyString() === item.stuffData.getLegacyString();

    if (item.category === FurniCategory.GUILD_FURNI) return item.stuffData.compare(group.stuffData);

    return true;
};

export const getGroupItemKey = (group: GroupItem): string => {
    let key = `${group.type}:${group.isWallItem ? 1 : 0}:${group.stuffData?.getLegacyString?.() ?? ''}`;

    if (group.category === FurniCategory.GUILD_FURNI && group.stuffData) {
        key = `${key}:${getGuildFurniType(group.type, group.stuffData)}`;
    }

    if (group.category === FurniCategory.MONSTERPLANT_SEED) key = `${key}:rarity${group.stuffData?.rarityLevel}`;

    if (!group.isGroupable || (isChestCategory(group.category) && !isPlainChest(group.stuffData))) {
        const itemId = group.getLastItem?.()?.id;

        if (itemId != null) key = `${key}:${itemId}`;
    }

    return key;
};

const addSingleFurnitureItem = (set: GroupItem[], item: FurnitureItem, unseen: boolean) => {
    const groupItems: GroupItem[] = [];

    for (const groupItem of set) {
        if (groupItem.type === item.type) groupItems.push(groupItem);
    }

    for (const groupItem of groupItems) {
        if (groupItem.getItemById(item.id)) return groupItem;
    }

    const groupItem = createGroupItem(item.type, item.category, item.stuffData, item.extra);

    groupItem.push(item);

    if (unseen) {
        groupItem.hasUnseenItems = true;

        set.unshift(groupItem);
    } else {
        set.push(groupItem);
    }

    return groupItem;
};

const addGroupableFurnitureItem = (set: GroupItem[], item: FurnitureItem, unseen: boolean) => {
    let existingGroup: GroupItem = set.find((groupItem) => stacksWithGroup(groupItem, item)) ?? null;

    if (existingGroup) {
        const index = set.indexOf(existingGroup);

        const clonedGroup = existingGroup.clone();

        clonedGroup.push(item);

        if (unseen) {
            clonedGroup.hasUnseenItems = true;

            if (index >= 0) set.splice(index, 1);

            set.unshift(clonedGroup);
        } else if (index >= 0) {
            set[index] = clonedGroup;
        } else {
            set.push(clonedGroup);
        }

        return clonedGroup;
    }

    existingGroup = createGroupItem(item.type, item.category, item.stuffData, item.extra);

    existingGroup.push(item);

    if (unseen) {
        existingGroup.hasUnseenItems = true;

        set.unshift(existingGroup);
    } else {
        set.push(existingGroup);
    }

    return existingGroup;
};

export const addFurnitureItem = (set: GroupItem[], item: FurnitureItem, unseen: boolean) => {
    if (!item.isGroupable && item.category !== FurniCategory.MONSTERPLANT_SEED && !isChestCategory(item.category)) {
        addSingleFurnitureItem(set, item, unseen);
    } else {
        addGroupableFurnitureItem(set, item, unseen);
    }
};

export const mergeFurniFragments = (
    fragment: Map<number, FurnitureListItemParser>,
    totalFragments: number,
    fragmentNumber: number,
    fragments: Map<number, FurnitureListItemParser>[]
) => {
    if (totalFragments === 1) return fragment;

    fragments[fragmentNumber] = fragment;

    for (const frag of fragments) {
        if (!frag) return null;
    }

    const merged: Map<number, FurnitureListItemParser> = new Map();

    for (const frag of fragments) {
        for (const [key, value] of frag) merged.set(key, value);

        frag.clear();
    }

    fragments = null;

    return merged;
};

export const getAllItemIds = (groupItems: GroupItem[]) => groupItems.flatMap((groupItem) => groupItem.items.map((item) => item.id));

/**
 * The key one stack of a trade is kept under, as AIR's TradingModel builds it: the furni, its poster or its group, a
 * seed's rarity; anything that does not stack (photos too) has a key of its own.
 */
export const getTradeItemKey = (item: StackedFurni & { id: number }, isExternalImage: boolean = false): string => {
    if (item.category === FurniCategory.MONSTERPLANT_SEED) return `S${item.type}rarity${item.stuffData?.rarityLevel}`;
    if (isChestCategory(item.category) && isPlainChest(item.stuffData)) return `S${item.type}`;
    if (!item.isGroupable || isExternalImage || isChestCategory(item.category)) return `itemid${item.id}`;
    if (item.category === FurniCategory.POSTER) return `${item.type}poster${item.stuffData.getLegacyString()}`;
    if (item.category === FurniCategory.GUILD_FURNI) return getGuildFurniType(item.type, item.stuffData);

    return `${item.isWallItem ? 'I' : 'S'}${item.type}`;
};
