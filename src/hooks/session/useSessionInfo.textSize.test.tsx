/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>(), send: vi.fn(), Settings: class {}, Info: class {} }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    UserSettingsEvent: h.Settings,
    UserInfoEvent: h.Info,
    RoomUnitChatStyleComposer: class {
        public args: unknown[];
        constructor(...args: unknown[]) {
            this.args = args;
        }
    }
}));
vi.mock('../../api', () => ({ SendMessageComposer: (composer: { args: unknown[] }) => h.send(composer.args) }));
vi.mock('../events', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => h.handlers.set(type, handler) }));
vi.mock('./useSessionSnapshots', () => ({ useUserDataSnapshot: () => ({}) }));
vi.mock('@/state/useSharedHook', () => ({ registerSharedHook: () => undefined, useSharedHook: (hook: () => unknown) => hook() }));

import { getStoredChatTextSize, setStoredChatTextSize } from '../../components/room/widgets/chat-input/chatTextSize';
import { useSessionInfo } from './useSessionInfo';

const settings = (values: { chatType: number; chatFontSize?: number }) => act(() => h.handlers.get(h.Settings)({ getParser: () => values }));

describe('chat text size on the account', () => {
    beforeEach(() => {
        h.send.mockClear();
        setStoredChatTextSize('m');
    });

    it('takes the size the server stored', () => {
        renderHook(() => useSessionInfo());
        settings({ chatType: 3, chatFontSize: 4 });

        expect(getStoredChatTextSize()).toBe('xxl');
    });

    it('keeps the size of this browser when the account or an older server has none', () => {
        setStoredChatTextSize('l');
        renderHook(() => useSessionInfo());
        settings({ chatType: 3, chatFontSize: -1 });
        settings({ chatType: 3 });

        expect(getStoredChatTextSize()).toBe('l');
    });

    it('sends a new size with the style, and a style alone without a size', () => {
        const { result } = renderHook(() => useSessionInfo());

        settings({ chatType: 3, chatFontSize: 1 });
        act(() => result.current.updateChatTextSize('s'));
        act(() => result.current.updateChatStyleId(5));

        expect(h.send.mock.calls).toEqual([[[3, 0]], [[5]]]);
        expect(getStoredChatTextSize()).toBe('s');
    });
});
