import { useEffect, useState } from 'react';
import { FriendlyTime, type FurnitureItem, type GroupItem, getFurniDescription, localizeWithFallback } from '../../api';
import { getInventoryPhoto, isPhotoItem } from '../../api/inventory/InventoryPhoto';
import { useDiscSong } from './useDiscSong';

export interface FurniInfo {
    name: string;
    description: string;
    /** AIR FurniView furni_extra: the rent left, the rarity of a seed or the name of a chest. */
    extra: string;
}

const getExtra = (item: FurnitureItem | null): string => {
    if (!item) return '';

    if (item.rentable) {
        const time = FriendlyTime.format(Math.round(item.secondsToExpiration));

        return item.hasRentPeriodStarted
            ? localizeWithFallback('inventory.rent.expiration', `Rental time left: ${time}`, ['time', 'TIME'], [time, time])
            : localizeWithFallback('inventory.rent.inactive', `Total rental time: ${time}`, ['time', 'TIME'], [time, time]);
    }

    const rarityLevel = item.stuffData?.rarityLevel ?? -1;

    if (rarityLevel >= 0) return localizeWithFallback('inventory.rarity', `Rarity level ${rarityLevel}`, ['rarity'], [String(rarityLevel)]);

    const chestName = item.stuffData?.chestName;

    return chestName ? localizeWithFallback('inventory.chest_name', `Name: ${chestName}`, ['chest_name'], [chestName]) : '';
};

/** What the inventory says about the chosen furni; `item` is the one of the stack that is shown. */
export const useFurniInfo = (group: GroupItem | null, item: FurnitureItem | null): FurniInfo => {
    const song = useDiscSong(group);
    const [, setTick] = useState(0);
    const isRented = !!item?.rentable;

    useEffect(() => {
        if (!isRented) return;

        const interval = window.setInterval(() => setTick((value) => value + 1), 1000);

        return () => window.clearInterval(interval);
    }, [isRented]);

    if (!group) return { name: '', description: '', extra: '' };

    return {
        name: song?.name || group.name,
        description: song?.creator || (isPhotoItem(item) ? getInventoryPhoto(item).message : getFurniDescription(group)),
        extra: getExtra(item)
    };
};
