/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GuideSessionGetRequesterRoomMessageComposer: class {},
    GuideSessionInviteRequesterMessageComposer: class {},
    GuideSessionRequesterRoomMessageEvent: class {},
    GuideSessionResolvedMessageComposer: class {},
    GuideSessionMessageMessageComposer: class {
        constructor(readonly text: string) {}
    }
}));

vi.mock('../../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: mocks.send }));

vi.mock('../../../hooks', () => ({
    useGuideSessionTyping: () => ({ restart: () => undefined }),
    useNotificationActions: () => ({ simpleAlert: vi.fn() }),
    useMessageEvent: () => undefined,
    useUserDataSnapshot: () => ({ userId: 1, userName: 'me', figure: '' })
}));

vi.mock('../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));

import { GuideToolOngoingView } from './GuideToolOngoingView';

Element.prototype.scrollIntoView = () => undefined;

const renderChat = () => render(<GuideToolOngoingView isGuide isTyping={false} messageGroups={[]} userFigure="" userId={2} userName="you" />);

describe('GuideToolOngoingView chat line', () => {
    afterEach(() => {
        cleanup();
        mocks.send.mockClear();
        vi.useRealTimers();
    });

    it('takes no more than the server keeps', () => {
        renderChat();

        expect(screen.getByRole('textbox').getAttribute('maxLength')).toBe('255');
    });

    it('keeps a line typed too soon after the last one instead of losing it', () => {
        vi.useFakeTimers();
        vi.setSystemTime(10_000);
        renderChat();

        const input = screen.getByRole('textbox') as HTMLInputElement;

        fireEvent.change(input, { target: { value: 'hello' } });
        fireEvent.keyDown(input, { key: 'Enter' });
        fireEvent.change(input, { target: { value: 'again' } });
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(mocks.send).toHaveBeenCalledTimes(1);
        expect(input.value).toBe('again');

        vi.setSystemTime(10_600);
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(mocks.send).toHaveBeenCalledTimes(2);
        expect(input.value).toBe('');
    });
});
