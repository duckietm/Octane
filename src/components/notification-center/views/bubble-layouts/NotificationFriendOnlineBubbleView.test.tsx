/* @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationBubbleItem } from '../../../../api';
import { NotificationFriendOnlineBubbleView } from './NotificationFriendOnlineBubbleView';

describe('NotificationFriendOnlineBubbleView', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('closes 8 s after it appeared, even when the centre hands it a new onClose meanwhile', () => {
        const item = new NotificationBubbleItem('Friend is online', 'friendonline');
        const first = vi.fn();
        const second = vi.fn();
        const view = render(<NotificationFriendOnlineBubbleView item={item} onClose={first} />);

        vi.advanceTimersByTime(5000);
        view.rerender(<NotificationFriendOnlineBubbleView item={item} onClose={second} />);
        vi.advanceTimersByTime(3000);

        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);
    });
});
