/* @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    canvas: { screenOffsetX: 0, scale: 1, isFlipped: false },
    speakers: new Map<number, { x: number; y: number }>(),
    lookups: 0
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GetRoomEngine: () => ({
        getRoomInstanceRenderingCanvas: (roomId: number) => (roomId === 1 ? h.canvas : null),
        getRoomObjectScreenLocation: (_roomId: number, id: number) => {
            h.lookups++;

            const point = h.speakers.get(id);

            return point ? { ...point } : null;
        }
    })
}));

import { ChatBubbleMessage } from '../../../api';
import { getChatRoomStage, trackChatBubbles } from './useChatBubbleTracking';

const bubble = (senderId: number, x: number, roomId = 1) => {
    const chat = new ChatBubbleMessage(senderId, 100, roomId, 'hi', 'hi', 'x', { x, y: 0 });

    chat.width = 100;
    chat.elementRef = { style: { left: '', top: '' } } as unknown as HTMLDivElement;
    chat.pointerRef = { style: { left: '' } } as unknown as HTMLElement;
    chat.stage = getChatRoomStage(roomId);
    chat.left = x - 50;

    return chat;
};

describe('chat bubble tracking', () => {
    beforeEach(() => {
        h.canvas = { screenOffsetX: 0, scale: 1, isFlipped: false };
        h.speakers.clear();
        h.lookups = 0;
    });

    it('points at a speaker who walks on, up to the end of the bubble', () => {
        const chat = bubble(4, 300);

        h.speakers.set(4, { x: 310, y: 0 });
        trackChatBubbles([chat]);
        expect(chat.pointerRef.style.left).toBe('60px');
        expect(chat.left).toBe(250);

        h.speakers.set(4, { x: 700, y: 0 });
        trackChatBubbles([chat]);
        expect(chat.pointerRef.style.left).toBe('85px');
    });

    it('moves a bubble with a drag, a zoom and a mirrored room, also after its speaker left', () => {
        const chat = bubble(4, 300);

        h.canvas = { screenOffsetX: 20, scale: 1, isFlipped: false };
        trackChatBubbles([chat]);
        expect(chat.elementRef.style.left).toBe('270px');

        h.canvas = { screenOffsetX: 20, scale: 2, isFlipped: false };
        trackChatBubbles([chat]);
        expect(chat.left + 50).toBe(620);
        expect(chat.location.x).toBe(620);

        h.canvas = { screenOffsetX: 20, scale: 2, isFlipped: true };
        trackChatBubbles([chat]);
        expect(chat.left + 50).toBe(-580);
        expect(chat.pointerRef.style.left).toBe('50px');
    });

    it('asks for a speaker once a frame and leaves bubbles of another room alone', () => {
        const other = bubble(4, 300, 2);

        trackChatBubbles([bubble(4, 300), bubble(4, 320), other]);

        expect(h.lookups).toBe(1);
        expect(other.pointerRef.style.left).toBe('');
    });
});
