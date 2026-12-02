import { useEffect } from 'react';
import { observeSession } from '../../api/octane/session/SessionLifecycle';
import { useConnectionState } from '../events/useConnectionState';
import { useUserDataSnapshot } from './useSessionSnapshots';

/**
 * Mounted once (App): hands the connection state and the signed-in player's id to the session lifecycle, which ends
 * the session (and tells every registered module to forget its per-player state) when the connection closes for good
 * or another player signs in. See api/octane/session/SessionLifecycle.ts.
 */
export const useSessionLifecycle = (): void => {
    const { phase, authenticated } = useConnectionState();
    const { userId } = useUserDataSnapshot();

    useEffect(() => {
        observeSession({ phase, authenticated, userId: userId ?? 0 });
    }, [phase, authenticated, userId]);
};
