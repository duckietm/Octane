/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTypingIndicator } from './useTypingIndicator';

const setup = () => {
    const sendChatTypingMessage = vi.fn();
    const session = { sendChatTypingMessage };
    const hook = renderHook(({ room }) => useTypingIndicator(room), { initialProps: { room: session } });
    const key = () => {
        hook.result.current.setIsTyping(true);
        hook.result.current.setIsIdle(true);
    };

    return { ...hook, key, sent: () => sendChatTypingMessage.mock.calls.map(([value]) => value) };
};

describe('typing indicator', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('keeps the bubble of a slow typist and drops it ten seconds after the last key', () => {
        const { key, sent } = setup();

        for (let index = 0; index < 4; index++) {
            key();
            vi.advanceTimersByTime(8000);
        }

        expect(sent()).toEqual([true]);

        vi.advanceTimersByTime(2000);
        expect(sent()).toEqual([true, false]);

        key();
        vi.advanceTimersByTime(1000);
        expect(sent()).toEqual([true, false, true]);
    });

    it('says nothing about a line that is sent within a second', () => {
        const { key, sent, result } = setup();

        key();
        vi.advanceTimersByTime(500);
        result.current.setIsTyping(false);
        result.current.setIsIdle(false);
        vi.advanceTimersByTime(20000);

        expect(sent()).toEqual([]);
    });

    it('starts afresh in another room', () => {
        const { key, sent, rerender } = setup();
        const next = { sendChatTypingMessage: vi.fn() };

        key();
        vi.advanceTimersByTime(1000);
        act(() => rerender({ room: next }));
        vi.advanceTimersByTime(20000);
        expect(next.sendChatTypingMessage).not.toHaveBeenCalled();

        key();
        vi.advanceTimersByTime(1000);
        expect(next.sendChatTypingMessage).toHaveBeenCalledWith(true);
        expect(sent()).toEqual([true]);
    });
});
