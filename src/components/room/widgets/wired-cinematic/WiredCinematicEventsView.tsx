import type { FC } from 'react';
import { useWiredCinematicEvents } from '../../../../hooks/wired/useWiredCinematicEvents';

/**
 * Listens to the cinematic operations for as long as the room view is mounted (before the room's widgets are), so the
 * operations that come while the room still loads wait in the queue instead of being lost. Renders nothing.
 */
export const WiredCinematicEventsView: FC<{}> = () => {
    useWiredCinematicEvents();

    return null;
};
