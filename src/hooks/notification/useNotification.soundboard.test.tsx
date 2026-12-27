import { describe, expect, it } from 'vitest';
import { NotificationBubbleItem, NotificationBubbleType } from '../../api';
import { addSingleBubble, MAX_VISIBLE_BUBBLES } from './useNotification';

describe('Soundboard notification bubbles', () => {
    it('replaces only the previous Soundboard bubble', () => {
        const info = new NotificationBubbleItem('Info', NotificationBubbleType.INFO);
        const previous = new NotificationBubbleItem('Wait 10', NotificationBubbleType.SOUNDBOARD);
        const next = new NotificationBubbleItem('Wait 9', NotificationBubbleType.SOUNDBOARD);

        expect(addSingleBubble([previous, info], next).map((item) => item.message)).toEqual(['Info', 'Wait 9']);
    });

    it('lets the same notice replace the one before it only when the column is full', () => {
        const info = (text: string) => new NotificationBubbleItem(text, NotificationBubbleType.INFO);
        const few = addSingleBubble([info('Same')], info('Same'));
        const full = Array.from({ length: MAX_VISIBLE_BUBBLES }, (_, index) => info(index === 0 ? 'Same' : `Notice ${index}`));

        expect(few).toHaveLength(2);
        expect(addSingleBubble(full, info('Same')).map((item) => item.message)).toEqual(['Notice 1', 'Notice 2', 'Notice 3', 'Notice 4', 'Same']);
        expect(addSingleBubble(full, info('Other'))).toHaveLength(MAX_VISIBLE_BUBBLES + 1);
    });
});
