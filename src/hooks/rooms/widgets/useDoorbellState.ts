import { RoomSessionDoorbellEvent } from '@octane/renderer';
import { useCallback, useRef, useState } from 'react';
import { GetRoomSession } from '../../../api';
import { useOctaneEvent } from '../../events';

/** AIR DoorbellWidget: the list holds fifty people, everyone after them is refused. */
const MAX_WAITING = 50;

/**
 * Reduces the three doorbell events (DOORBELL, RSDE_ACCEPTED, RSDE_REJECTED)
 * into a single users array. Data-only hook split — actions live in
 * useDoorbellActions.
 */
export const useDoorbellState = (): readonly string[] => {
    const [users, setUsers] = useState<string[]>([]);
    /** The list as the events leave it: one socket frame can carry several rings and answers before React renders. */
    const waiting = useRef<string[]>([]);

    const update = useCallback((names: string[]) => {
        waiting.current = names;
        setUsers(names);
    }, []);

    const handleAdd = useCallback(
        (event: RoomSessionDoorbellEvent) => {
            if (waiting.current.includes(event.userName)) return;

            if (waiting.current.length >= MAX_WAITING) {
                GetRoomSession()?.sendDoorbellApprovalMessage(event.userName, false);

                return;
            }

            update([...waiting.current, event.userName]);
        },
        [update]
    );

    const handleRemove = useCallback(
        (event: RoomSessionDoorbellEvent) => {
            if (waiting.current.includes(event.userName)) update(waiting.current.filter((name) => name !== event.userName));
        },
        [update]
    );

    useOctaneEvent<RoomSessionDoorbellEvent>(RoomSessionDoorbellEvent.DOORBELL, handleAdd);
    useOctaneEvent<RoomSessionDoorbellEvent>(RoomSessionDoorbellEvent.RSDE_ACCEPTED, handleRemove);
    useOctaneEvent<RoomSessionDoorbellEvent>(RoomSessionDoorbellEvent.RSDE_REJECTED, handleRemove);

    return users;
};
