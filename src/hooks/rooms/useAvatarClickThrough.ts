import { GetRoomEngine } from '@octane/renderer';
import { useEffect } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { LocalStorageKeys } from '../../api';
import { useLocalStorage } from '../useLocalStorage';

/**
 * AIR "Click through avatars" (Me menu, other settings): a plain click on a player walks to the tile under the
 * avatar instead of selecting the player; Alt, Ctrl or Shift still selects. Kept in this browser, off by default.
 * The room engine does the work, so the shared source hands it the choice whenever it changes.
 */
const useAvatarClickThroughState = () => {
    const state = useLocalStorage(LocalStorageKeys.AVATAR_CLICK_THROUGH, false);
    const [enabled] = state;

    useEffect(() => {
        const roomEngine = GetRoomEngine();

        if (roomEngine) roomEngine.avatarClickThrough = !!enabled;
    }, [enabled]);

    return state;
};

export const useAvatarClickThrough = () => useSharedHook(useAvatarClickThroughState);

registerSharedHook(useAvatarClickThroughState);
