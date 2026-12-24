import { AdvancedMap, GetSessionDataManager, type ItemDataStructure } from '@octane/renderer';
import { FurnitureItem } from './FurnitureItem';
import { createGroupItem, getTradeItemKey } from './FurnitureUtilities';
import type { GroupItem } from './GroupItem';

const isExternalImage = (item: FurnitureItem) => (item.isWallItem && GetSessionDataManager().getWallItemData(item.type)?.isExternalImage) || false;

export const parseTradeItems = (items: ItemDataStructure[]) => {
    const existingItems = new AdvancedMap<string, GroupItem>();

    for (const data of items) {
        const item = new FurnitureItem(data);
        const key = getTradeItemKey(item, isExternalImage(item));
        let groupItem = existingItems.getValue(key);

        if (!groupItem) {
            groupItem = createGroupItem(item.type, item.category, item.stuffData, item.extra);

            existingItems.add(key, groupItem);
        }

        groupItem.push(item);
    }

    return existingItems;
};
