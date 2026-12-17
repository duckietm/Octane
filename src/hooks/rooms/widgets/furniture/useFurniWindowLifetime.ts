import { RoomSessionEvent } from '@octane/renderer';
import { useEffect } from 'react';
import { useOctaneEvent } from '../../../events';
import { useFurniRemovedEvent } from '../../engine';

/**
 * For a furni window whose open furni lives in a store outside the room view: closes it when that furni is picked up,
 * when the room session ends and when the room view goes away. Without this the store kept the id, and the window came
 * back on its own in the next room, or when the same furni (ids survive a pick-up) was placed again.
 */
export const useFurniWindowLifetime = (objectId: number, category: number, close: (() => void) | null) => {
    useFurniRemovedEvent(objectId !== -1, (event) => {
        if (event.id !== objectId || event.category !== category) return;

        close?.();
    });

    useOctaneEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, () => {
        if (objectId !== -1) close?.();
    });

    useEffect(() => () => close?.(), [close]);
};
