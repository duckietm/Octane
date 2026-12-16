import type { FurniRoomData } from '@octane/renderer';
import { FurniRoomPickedUpEvent, FurniRoomsEvent, GetFurniRoomsComposer, PickUpFurniFromRoomComposer } from '@octane/renderer';
import { useCallback, useEffect, useRef, useState } from 'react';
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

/** How long a pick up waits for the server's answer before the buttons work again (a lost answer no longer locks them). */
export const FURNI_ROOM_PICK_UP_TIMEOUT_MS = 4000;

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
    // One pick up at a time: a second click sent a second packet while the first was still running.
    const pendingRef = useRef(-1);
    const timeoutRef = useRef<ReturnType<typeof setTimeout>>(null);

    const clearPending = useCallback(() => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);

        timeoutRef.current = null;
        pendingRef.current = -1;
        setPendingRoomId(-1);
    }, []);

    useEffect(
        () => () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        },
        []
    );

    const refresh = useCallback(() => SendMessageComposer(new GetFurniRoomsComposer()), []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    useMessageEvent<FurniRoomsEvent>(FurniRoomsEvent, (event) => {
        setRooms([...(event.getParser()?.rooms ?? [])]);
    });

    useMessageEvent<FurniRoomPickedUpEvent>(FurniRoomPickedUpEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.roomId !== pendingRef.current) return;

        clearPending();

        const text = furniRoomPickUpErrorText(parser.result);

        if (text) onPickUpFailed(text);

        refresh();
    });

    const pickUp = useCallback(
        (roomId: number) => {
            if (pendingRef.current !== -1) return;

            pendingRef.current = roomId;
            setPendingRoomId(roomId);
            timeoutRef.current = setTimeout(() => {
                clearPending();
                refresh();
            }, FURNI_ROOM_PICK_UP_TIMEOUT_MS);
            SendMessageComposer(new PickUpFurniFromRoomComposer(roomId));
        },
        [clearPending, refresh]
    );

    return { rooms, pendingRoomId, pickUp, refresh };
};
