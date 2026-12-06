import type { FurniRoomData } from '@octane/renderer';
import { FurniRoomPickedUpEvent, FurniRoomsEvent, GetFurniRoomsComposer, PickUpFurniFromRoomComposer } from '@octane/renderer';
import { useCallback, useEffect, useState } from 'react';
import { GetConfigurationValue, localizeWithFallback, SendMessageComposer } from '../../api';
import { useMessageEvent } from '../events';

/** Whether the inventory has its "Rooms" tab: where the player's furni stands (needs the server's support). */
export const isFurniByRoomEnabled = (): boolean => GetConfigurationValue<boolean>('inventory.furni_by_room.enabled', false);

/** The text for a refused pick up (FurniRoomPickedUpParser codes); empty for one that went through. */
export const furniRoomPickUpErrorText = (result: number): string => {
    switch (result) {
        case 0:
            return '';
        case 1:
            return localizeWithFallback('inventory.furni_by_room.error.disabled', 'Picking up furni from a room is not possible right now.');
        case 2:
            return localizeWithFallback('inventory.furni_by_room.error.nothing', 'None of your furni is in that room any more.');
        default:
            return localizeWithFallback('inventory.furni_by_room.error.failed', 'Your furni could not be picked up from that room.');
    }
};

/** The rooms whose name or owner holds the search text (case-insensitive); all of them for an empty search. */
export const filterFurniRooms = (rooms: FurniRoomData[], search: string): FurniRoomData[] => {
    const text = search.trim().toLowerCase();

    if (!text) return rooms;

    return rooms.filter((room) => room.roomName.toLowerCase().includes(text) || room.ownerName.toLowerCase().includes(text));
};

/** The rooms that hold the player's furni, asked for while the tab is open, and taking all of it back from one. */
export const useInventoryFurniByRoom = (onPickUpFailed: (text: string) => void) => {
    const [rooms, setRooms] = useState<FurniRoomData[]>(null);
    const [pendingRoomId, setPendingRoomId] = useState(-1);

    const refresh = useCallback(() => SendMessageComposer(new GetFurniRoomsComposer()), []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    useMessageEvent<FurniRoomsEvent>(FurniRoomsEvent, (event) => {
        setRooms([...(event.getParser()?.rooms ?? [])]);
    });

    useMessageEvent<FurniRoomPickedUpEvent>(FurniRoomPickedUpEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.roomId !== pendingRoomId) return;

        setPendingRoomId(-1);

        const text = furniRoomPickUpErrorText(parser.result);

        if (text) onPickUpFailed(text);

        refresh();
    });

    const pickUp = useCallback((roomId: number) => {
        setPendingRoomId(roomId);
        SendMessageComposer(new PickUpFurniFromRoomComposer(roomId));
    }, []);

    return { rooms, pendingRoomId, pickUp, refresh };
};
