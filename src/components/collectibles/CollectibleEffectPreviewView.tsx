import { GetRoomEngine, RoomPreviewer } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { LayoutRoomPreviewerView } from '../../common';
import { useUserDataSnapshot } from '../../hooks/session/useSessionSnapshots';

const AVATAR_DIRECTION = 2;

/** `EffectPreviewer`: the user's own avatar wearing the effect, in a room without walls and floor. */
export const CollectibleEffectPreviewView: FC<{ effect: number }> = ({ effect }) => {
    const { figure = '' } = useUserDataSnapshot();
    const [roomPreviewer, setRoomPreviewer] = useState<RoomPreviewer | null>(null);

    useEffect(() => {
        const previewer = new RoomPreviewer(GetRoomEngine(), ++RoomPreviewer.PREVIEW_COUNTER);

        setRoomPreviewer(previewer);

        return () => previewer.dispose();
    }, []);

    useEffect(() => {
        if (!roomPreviewer || !figure) return;

        roomPreviewer.updateRoomWallsAndFloorVisibility(false, false);
        roomPreviewer.addAvatarIntoRoom(figure, effect);
        roomPreviewer.updateAvatarDirection(AVATAR_DIRECTION, AVATAR_DIRECTION);
    }, [roomPreviewer, figure, effect]);

    return <div className="octane-collectibles-effect">{roomPreviewer && <LayoutRoomPreviewerView fitParent roomPreviewer={roomPreviewer} />}</div>;
};
