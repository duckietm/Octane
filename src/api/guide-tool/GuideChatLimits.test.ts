import { describe, expect, it } from 'vitest';
import { canSendGuideChat, GUIDE_CHAT_MIN_INTERVAL_MS } from './GuideChatLimits';

describe('canSendGuideChat', () => {
    it('lets the first line through', () => {
        expect(canSendGuideChat(null, 1000)).toBe(true);
    });

    it('holds a line the server would drop', () => {
        expect(canSendGuideChat(1000, 1000 + GUIDE_CHAT_MIN_INTERVAL_MS - 1)).toBe(false);
        expect(canSendGuideChat(1000, 1000 + GUIDE_CHAT_MIN_INTERVAL_MS)).toBe(true);
    });
});
