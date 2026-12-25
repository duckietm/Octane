import { GetRoomEngine, RoomObjectCategory } from '@octane/renderer';
import { type FC, useEffect, useMemo, useState } from 'react';
import { ChatBubbleMessage, ChatBubbleUtilities, GetRoomSession, type IChatEntry, SanitizeHtml } from '../../api';
import { ChatWidgetMessageView } from '../room/widgets/chat/ChatWidgetMessageView';

/** Selects who said the line, when that player, pet or bot is still in the room under the same number. */
const selectSpeaker = (entry: IChatEntry): boolean => {
    const roomSession = GetRoomSession();

    if (!roomSession || roomSession.roomId !== entry.roomId || entry.entityId < 0) return false;
    if (roomSession.userDataManager.getUserDataByIndex(entry.entityId)?.webID !== entry.webId) return false;

    GetRoomEngine().selectRoomObject(entry.roomId, entry.entityId, RoomObjectCategory.UNIT);

    return true;
};

/**
 * AIR ChatBubbleFactory.getHistoryLineEntry draws the history line with the same ChatBubble as the room
 * (face, style, tint and pointer) at NORMAL width, so the history reuses the live bubble view. Entries
 * restored from storage have no face image; it is rebuilt from the figure. Clicking a line selects its speaker, as in the
 * room; `onSelected` then lets the phone put its sheet away.
 */
export const ChatHistoryBubbleView: FC<{ entry: IChatEntry; onSelected?: () => void }> = ({ entry, onSelected }) => {
    const storedImage = entry.imageUrl || null;
    const [restoredImage, setRestoredImage] = useState<string>(null);

    useEffect(() => {
        let disposed = false;

        setRestoredImage(null);

        if (storedImage || !entry.look) return;

        ChatBubbleUtilities.getUserImage(entry.look)
            .then((image) => {
                if (!disposed) setRestoredImage(image || null);
            })
            .catch(() => {
                // No image: the bubble stays without a head.
            });

        return () => {
            disposed = true;
        };
    }, [storedImage, entry.look]);

    const chat = useMemo(() => {
        const message = new ChatBubbleMessage(
            entry.entityId,
            100,
            entry.roomId,
            entry.message ?? '',
            SanitizeHtml(entry.message ?? ''),
            entry.name,
            null,
            entry.chatType ?? 0,
            entry.style ?? 0,
            storedImage || restoredImage,
            entry.color ?? null
        );

        message.textSize = entry.textSize ?? null;

        return message;
    }, [entry, storedImage, restoredImage]);

    return (
        <ChatWidgetMessageView
            chat={chat}
            layout="history"
            makeRoom={null}
            onSelect={() => {
                if (selectSpeaker(entry)) onSelected?.();
            }}
        />
    );
};
