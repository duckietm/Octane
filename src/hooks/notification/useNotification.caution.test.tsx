/* @vitest-environment jsdom */

import { CreateLinkEvent, ModeratorCautionEvent } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NotificationAlertItem } from '../../api';

vi.mock('@/state/useSharedHook', () => ({
    createSharedFieldsHook: (hook: () => unknown) => () => hook(),
    registerSharedHook: vi.fn(),
    useSharedHook: (hook: () => unknown) => hook()
}));

const { handlers } = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>() }));

vi.mock('../events', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler)
}));

import { useNotification } from './useNotification';

interface Alerts {
    alerts: NotificationAlertItem[];
    closeAlert: (alert: NotificationAlertItem) => void;
}

const warn = (url: string) => {
    const { result } = renderHook(() => useNotification() as unknown as Alerts);

    act(() => handlers.get(ModeratorCautionEvent)?.({ getParser: () => ({ message: 'Test 1', url }) }));

    return result;
};

describe('a warning from the moderators', () => {
    beforeEach(() => {
        vi.mocked(CreateLinkEvent).mockClear();
    });

    it('opens the Habbo Way once it is closed', () => {
        const result = warn('');
        const [alert] = result.current.alerts;

        expect(alert.messages).toEqual(['Test 1']);
        expect(CreateLinkEvent).not.toHaveBeenCalled();

        act(() => result.current.closeAlert(alert));

        expect(result.current.alerts).toEqual([]);
        expect(vi.mocked(CreateLinkEvent).mock.calls).toEqual([['help/habboway']]);
    });

    it('keeps its own link when the hotel sends one', () => {
        const result = warn('https://example.com/way');
        const [alert] = result.current.alerts;

        expect(alert.clickUrl).toBe('https://example.com/way');
        act(() => result.current.closeAlert(alert));
        expect(CreateLinkEvent).not.toHaveBeenCalled();
    });
});
