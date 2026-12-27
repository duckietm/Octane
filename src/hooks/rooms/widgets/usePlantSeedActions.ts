import { type IPetBreedingResultData, RoomObjectCategory } from '@octane/renderer';
import { useCallback, useEffect, useState } from 'react';
import { attemptItemPlacement, LocalizeText, type RoomWidgetUpdateRoomObjectEvent } from '../../../api';
import { useInventoryFurni } from '../../inventory';
import { useUserDataSnapshot } from '../../session';
import { useFurniAddedEvent, useFurniRemovedEvent } from '../engine';
import { useFurniPickupGuard } from './useFurniPickupGuard';

export interface PlantSeedAction {
    label: string;
    isDisabled: boolean;
    run: () => void;
}

/**
 * AIR BreedPetsResultView.updateButtons: the owner of a seed puts it in the room from the result window, or picks it
 * up again while it lies there. The window closes once the seed hangs on the mouse. `isOpen` keeps the furni list
 * loaded while the window is shown.
 */
export const usePlantSeedActions = (isOpen: boolean, onPlacing: () => void) => {
    const { groupItems = [], setListNeeded } = useInventoryFurni('groupItems', 'setListNeeded');
    const { pickupRoomObject } = useFurniPickupGuard();
    const { userId } = useUserDataSnapshot();
    const [placedIds, setPlacedIds] = useState<number[]>([]);

    useEffect(() => {
        if (!isOpen) return;

        setListNeeded(true);

        return () => {
            setListNeeded(false);
            setPlacedIds([]);
        };
    }, [isOpen, setListNeeded]);

    const onFurniAdded = useCallback((event: RoomWidgetUpdateRoomObjectEvent) => {
        if (event.category === RoomObjectCategory.FLOOR) setPlacedIds((ids) => (ids.includes(event.id) ? ids : [...ids, event.id]));
    }, []);

    const onFurniRemoved = useCallback((event: RoomWidgetUpdateRoomObjectEvent) => {
        if (event.category === RoomObjectCategory.FLOOR) setPlacedIds((ids) => (ids.includes(event.id) ? ids.filter((id) => id !== event.id) : ids));
    }, []);

    useFurniAddedEvent(isOpen, onFurniAdded);
    useFurniRemovedEvent(isOpen, onFurniRemoved);

    /** The button of the seed in slot 1 or 2, or null for the other player's seed. */
    return (seed: IPetBreedingResultData, slot: number): PlantSeedAction | null => {
        if (!userId || seed.userId !== userId) return null;

        if (placedIds.includes(seed.stuffId)) {
            return {
                label: LocalizeText(`breedpetsresult.widget.seed${slot}.pick`),
                isDisabled: false,
                run: () => pickupRoomObject(seed.stuffId, RoomObjectCategory.FLOOR)
            };
        }

        /* Furni that arrived in this session can be listed under the negated id, as after opening a gift. */
        const isSeed = (id: number) => Math.abs(id) === seed.stuffId;
        const groupItem = groupItems.find((group) => group.items.some((item) => !item.isWallItem && isSeed(item.id)));

        return {
            label: LocalizeText(`breedpetsresult.widget.seed${slot}.use`),
            isDisabled: !groupItem,
            run: () => {
                if (
                    groupItem &&
                    attemptItemPlacement(
                        groupItem,
                        false,
                        groupItem.items.find((item) => isSeed(item.id))
                    )
                )
                    onPlacing();
            }
        };
    };
};
