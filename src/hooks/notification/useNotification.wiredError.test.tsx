/* @vitest-environment jsdom */

import { GetConfiguration, GetLocalizationManager, NotificationDialogMessageEvent } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

describe('the wired error notice', () => {
    afterEach(() => {
        for (const mock of [GetConfiguration, GetLocalizationManager]) vi.mocked(mock).mockReset();
    });

    it('is a bubble with readable texts when the hotel neither configures nor translates it', () => {
        vi.mocked(GetConfiguration).mockReturnValue({ getValue: (_key: string, fallback: unknown) => fallback } as never);
        vi.mocked(GetLocalizationManager).mockReturnValue({
            hasValue: () => false,
            getValue: (key: string) => key,
            getValueWithParameters: (key: string) => key
        } as never);

        const { result } = renderHook(() => useNotification() as unknown as { alerts: unknown[]; bubbleAlerts: { message: string }[] });

        act(() => handlers.get(NotificationDialogMessageEvent)?.({ getParser: () => ({ type: 'wired.error', parameters: new Map() }) }));

        expect(result.current.alerts).toEqual([]);
        expect(result.current.bubbleAlerts.map((bubble) => bubble.message)).toEqual(['Something went wrong with your Wired.']);
    });
});
