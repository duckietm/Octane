import { AvatarEffectExpiredEvent, RoomUnitEffectEvent } from '@octane/renderer';
import { useCallback, useEffect, useState } from 'react';
import { useAvatarEffects } from '../avatar-effects/useAvatarEffects';
import { useMessageEvent } from '../events';
import { useRoom } from '../rooms/useRoom';

/**
 * The effect the avatar editor previews: the one picked in the effects tab, else the one worn. As in AIR it follows
 * the hotel while the editor is open: an effect put on, taken off, run out or given by the room replaces the pick.
 */
export const useAvatarEditorEffect = (isOpen: boolean) => {
    const { activeEffectType = 0 } = useAvatarEffects();
    const { roomSession = null } = useRoom('roomSession');
    const [effectSelection, setEffectSelection] = useState<number | null>(null);
    const [roomEffect, setRoomEffect] = useState<number | null>(null);

    useEffect(() => {
        setEffectSelection(null);
        setRoomEffect(null);
    }, [isOpen, activeEffectType]);

    useMessageEvent<RoomUnitEffectEvent>(RoomUnitEffectEvent, (event) => {
        const parser = event.getParser();

        if (!isOpen || !roomSession || parser.unitId !== roomSession.ownRoomIndex) return;

        setEffectSelection(null);
        setRoomEffect(parser.effectId);
    });

    useMessageEvent<AvatarEffectExpiredEvent>(AvatarEffectExpiredEvent, (event) => {
        const { type } = event.getParser();

        setEffectSelection((selected) => (selected === type ? null : selected));
        setRoomEffect((worn) => (worn === type ? null : worn));
    });

    const selectEffect = useCallback((type: number) => setEffectSelection(type), []);

    return { effectSelection, selectEffect, previewEffect: Math.max(effectSelection ?? roomEffect ?? activeEffectType, 0) };
};
