/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { tracker } = vi.hoisted(() => ({ tracker: { receive: (_url: string): void => undefined } }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    AddLinkEventTracker: (added: { linkReceived: (url: string) => void }) => {
        tracker.receive = (url) => added.linkReceived(url);
    },
    RemoveLinkEventTracker: () => undefined
}));

import { useHelpBubbles } from './useHelpBubbles';

describe('useHelpBubbles', () => {
    it('shows a step once when the server sends it again after a reconnect', () => {
        const { result } = renderHook(() => useHelpBubbles());

        act(() => tracker.receive('helpBubble/add/BOTTOM_BAR_NAVIGATOR/Open the navigator'));
        act(() => tracker.receive('helpBubble/add/BOTTOM_BAR_NAVIGATOR/Open the navigator'));

        expect(result.current.current?.name).toBe('NAVIGATOR');
        expect(result.current.isLast).toBe(true);
    });
});
