import { GetRoomEngine, RoomObjectCategory } from '@octane/renderer';
import { type RefObject, useEffect } from 'react';
import {
    type ChatBubbleMessage,
    type ChatRoomStage,
    chatPointerLeft,
    GetRoomObjectScreenLocation,
    isSameChatRoomStage,
    moveWithChatRoomStage,
    readChatRoomStage
} from '../../../api';

/** The picture of the room on screen now (the main canvas), or null. */
export const getChatRoomStage = (roomId: number): ChatRoomStage | null => readChatRoomStage(GetRoomEngine().getRoomInstanceRenderingCanvas?.(roomId, 1));

/**
 * Keeps the bubbles with the room: they move along when it is dragged, zoomed or mirrored, and every pointer follows its
 * speaker. The elements are written directly, and only when something changed, so nothing renders per frame.
 */
export const trackChatBubbles = (chats: ReadonlyArray<ChatBubbleMessage>): void => {
    const stages = new Map<number, ChatRoomStage | null>();
    const speakers = new Map<string, number | null>();

    const stageOf = (roomId: number) => {
        if (!stages.has(roomId)) stages.set(roomId, getChatRoomStage(roomId));

        return stages.get(roomId);
    };

    const speakerX = (chat: ChatBubbleMessage) => {
        if (chat.senderId < 0) return null;

        const key = `${chat.roomId}:${chat.senderId}`;

        if (!speakers.has(key)) speakers.set(key, GetRoomObjectScreenLocation(chat.roomId, chat.senderId, RoomObjectCategory.UNIT)?.x ?? null);

        return speakers.get(key);
    };

    for (const chat of chats) {
        if (!chat.elementRef || !chat.location) continue;

        const stage = stageOf(chat.roomId);

        if (!stage) continue;

        if (chat.stage && !isSameChatRoomStage(chat.stage, stage)) {
            const half = chat.width / 2;

            chat.left = moveWithChatRoomStage(chat.left + half, chat.stage, stage) - half;
            chat.location = { ...chat.location, x: moveWithChatRoomStage(chat.location.x, chat.stage, stage) };
        }

        chat.stage = stage;

        if (!chat.pointerRef || !chat.width) continue;

        const x = speakerX(chat);

        if (x !== null && x !== chat.location.x) chat.location = { ...chat.location, x };

        const left = `${chatPointerLeft(chat.location.x, chat.drawnLeft, chat.width)}px`;

        if (chat.pointerRef.style.left !== left) chat.pointerRef.style.left = left;
    }
};

/** Runs {@link trackChatBubbles} every frame while there are bubbles over the room. */
export const useChatBubbleTracking = (chatsRef: RefObject<ChatBubbleMessage[]>, isActive: boolean) => {
    useEffect(() => {
        if (!isActive) return;

        let frame = 0;

        const step = () => {
            trackChatBubbles(chatsRef.current ?? []);
            frame = window.requestAnimationFrame(step);
        };

        frame = window.requestAnimationFrame(step);

        return () => window.cancelAnimationFrame(frame);
    }, [chatsRef, isActive]);
};
