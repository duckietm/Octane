import { RoomObjectCategory } from '@octane/renderer';
import { type FC, useEffect, useRef } from 'react';
import { AddAnimationTickerCallback, GetRoomObjectBounds, GetRoomSession } from '../../api';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useRoomUserListSnapshot } from '../../hooks';

/** Every name in the room above its owner, as the livecam shows names (the chat is gibberish). */
export const LivecamNameTagsView: FC = () => {
    const users = useRoomUserListSnapshot();
    const tagsRef = useRef(new Map<number, HTMLDivElement>());

    useEffect(() => {
        const place = () => {
            const session = GetRoomSession();

            for (const [roomIndex, tag] of tagsRef.current) {
                const bounds = session ? GetRoomObjectBounds(session.roomId, roomIndex, RoomObjectCategory.UNIT, 1) : null;

                if (!bounds) {
                    tag.style.visibility = 'hidden';
                    continue;
                }

                tag.style.visibility = 'visible';
                tag.style.transform = `translate(${Math.round(bounds.left + bounds.width / 2)}px, ${Math.round(bounds.top - 4)}px) translate(-50%, -100%)`;
            }
        };

        return AddAnimationTickerCallback(place);
    }, []);

    return (
        <NativeTextTree>
            <div className="octane-livecam-names" aria-hidden="true">
                {users.map((user) => (
                    <div
                        key={user.roomIndex}
                        className="octane-livecam-name"
                        style={{ visibility: 'hidden' }}
                        ref={(element) => {
                            if (element) tagsRef.current.set(user.roomIndex, element);
                            else tagsRef.current.delete(user.roomIndex);
                        }}
                    >
                        {user.name}
                    </div>
                ))}
            </div>
        </NativeTextTree>
    );
};
