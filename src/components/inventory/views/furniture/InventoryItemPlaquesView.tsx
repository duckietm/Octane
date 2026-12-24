import type { FC } from 'react';
import { type GroupItem, getWiredChestOverlayColor } from '../../../../api';
import { LayoutLimitedEditionStyledNumberView } from '../../../../common';

/**
 * What AIR draws over a furni tile (GroupItem.updateItemImageVisual): a unique number wins, then the rarity of a seed,
 * then the contents count of a chest on its gold (coins) or brown (furni) plaque.
 */
export const InventoryItemPlaquesView: FC<{ groupItem: GroupItem }> = ({ groupItem }) => {
    if (groupItem.stuffData?.uniqueNumber > 0) return null;

    const rarityLevel = groupItem.stuffData?.rarityLevel ?? -1;

    if (rarityLevel >= 0) {
        return (
            <div aria-hidden className="octane-inventory-thumb-rarity">
                <div className="octane-inventory-thumb-rarity-count">
                    <LayoutLimitedEditionStyledNumberView value={rarityLevel} />
                </div>
            </div>
        );
    }

    const chestColor = getWiredChestOverlayColor(groupItem.category, groupItem.stuffData);

    if (!chestColor) return null;

    return (
        <div aria-hidden className={`octane-inventory-thumb-chest is-${chestColor}`}>
            <div className="octane-inventory-thumb-chest-count">
                <LayoutLimitedEditionStyledNumberView value={Math.max(0, groupItem.stuffData.contentsCount ?? 0)} />
            </div>
        </div>
    );
};
