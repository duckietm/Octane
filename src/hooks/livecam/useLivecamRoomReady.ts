import { RoomContentLoadedEvent } from '@octane/renderer';
import { useEffect, useState } from 'react';
import { useOctaneEvent } from '../events/useOctaneEvent';

/** Long enough to read where the livecam goes. */
export const LIVECAM_READY_MIN_MS = 1200;
/** No furniture came in for this long: it is all there. */
const QUIET_MS = 800;
/** A room whose furniture keeps coming is shown as it is by then. */
export const LIVECAM_READY_MAX_MS = 6000;
const CHECK_MS = 100;

/** Whether the opened room may be seen: its furniture has been downloaded. Room 0 is no room, and never ready. */
export const useLivecamRoomReady = (roomId: number): boolean => {
    const [readyRoomId, setReadyRoomId] = useState(0);
    const [loads] = useState(() => ({ last: 0 }));

    useOctaneEvent<RoomContentLoadedEvent>([RoomContentLoadedEvent.RCLE_SUCCESS, RoomContentLoadedEvent.RCLE_FAILURE], () => {
        loads.last = Date.now();
    });

    useEffect(() => {
        if (roomId <= 0) return;

        const opened = Date.now();
        const timer = window.setInterval(() => {
            const now = Date.now();

            if (now - opened < LIVECAM_READY_MIN_MS) return;
            if (now - loads.last < QUIET_MS && now - opened < LIVECAM_READY_MAX_MS) return;

            window.clearInterval(timer);
            setReadyRoomId(roomId);
        }, CHECK_MS);

        return () => {
            window.clearInterval(timer);
            setReadyRoomId(0);
        };
    }, [roomId, loads]);

    return roomId > 0 && readyRoomId === roomId;
};
