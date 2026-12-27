import { describe, expect, it } from 'vitest';
import { ChatBubbleMessage } from './ChatBubbleMessage';
import { chatPointerLeft, lineByLineBounds, moveWithChatRoomStage, readChatRoomStage } from './ChatBubbleTracking';

describe('chat bubbles follow the room picture', () => {
    it('moves a point with a drag, a zoom and a mirrored room', () => {
        const from = { offsetX: 100, scale: 1 };

        expect(moveWithChatRoomStage(300, from, { offsetX: 140, scale: 1 })).toBe(340);
        expect(moveWithChatRoomStage(300, from, { offsetX: 100, scale: 2 })).toBe(500);
        expect(moveWithChatRoomStage(300, from, { offsetX: 100, scale: -1 })).toBe(-100);
    });

    it('reads the picture of a canvas, or nothing without one', () => {
        expect(readChatRoomStage({ screenOffsetX: 5, scale: 2, isFlipped: true })).toEqual({ offsetX: 5, scale: -2 });
        expect(readChatRoomStage({ screenOffsetX: 5, scale: 0 })).toBeNull();
        expect(readChatRoomStage(null)).toBeNull();
    });

    it('keeps the pointer under the bubble', () => {
        expect(chatPointerLeft(150, 100, 200)).toBe(50);
        expect(chatPointerLeft(20, 100, 200)).toBe(28);
        expect(chatPointerLeft(900, 100, 200)).toBe(185);
    });

    it('keeps a line-by-line bubble on the screen without losing its own place', () => {
        const chat = new ChatBubbleMessage();

        chat.width = 200;
        chat.elementRef = { style: { left: '', top: '' } } as unknown as HTMLDivElement;
        chat.left = 950;
        chat.setBounds(lineByLineBounds(1000, false));
        expect(chat.elementRef.style.left).toBe('610px');
        expect(chat.left).toBe(950);

        chat.left = -40;
        expect(chat.elementRef.style.left).toBe('85px');

        chat.setBounds(lineByLineBounds(300, true));
        expect(chat.elementRef.style.left).toBe('8px');

        chat.setBounds(null);
        expect(chat.elementRef.style.left).toBe('-40px');
    });
});
