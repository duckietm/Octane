import { RoomSessionDoorbellEvent } from '@octane/renderer';
import { useCallback, useState } from 'react';
import { useOctaneEvent } from '../../events';

/**
 * Reduces the three doorbell events (DOORBELL, RSDE_ACCEPTED, RSDE_REJECTED)
 * into a single users array. Data-only hook split — actions live in
 * useDoorbellActions.
 */
export const useDoorbellState = (): readonly string[] => {
    const [users, setUsers] = useState<string[]>([]);

    // Functional updates: one socket frame can carry several rings and answers before React renders.
    const handleAdd = useCallback((event: RoomSessionDoorbellEvent) => {
        setUsers((previous) => (previous.includes(event.userName) ? previous : [...previous, event.userName]));
    }, []);

    const handleRemove = useCallback((event: RoomSessionDoorbellEvent) => {
        setUsers((previous) => (previous.includes(event.userName) ? previous.filter((name) => name !== event.userName) : previous));
    }, []);

    useOctaneEvent<RoomSessionDoorbellEvent>(RoomSessionDoorbellEvent.DOORBELL, handleAdd);
    useOctaneEvent<RoomSessionDoorbellEvent>(RoomSessionDoorbellEvent.RSDE_ACCEPTED, handleRemove);
    useOctaneEvent<RoomSessionDoorbellEvent>(RoomSessionDoorbellEvent.RSDE_REJECTED, handleRemove);

    return users;
};
