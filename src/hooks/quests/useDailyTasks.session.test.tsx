/* @vitest-environment jsdom */

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    send: vi.fn()
}));

vi.mock('@octane/renderer', () => ({
    ActiveDailyTasksMessageEvent: class {},
    ClaimDailyTaskMessageComposer: class {},
    DailyTaskData: { STATUS_IN_PROGRESS: 0, STATUS_COMPLETED: 1, STATUS_CLAIMED: 2 },
    DailyTasksAddedMessageEvent: class {},
    DailyTaskUpdatedMessageEvent: class {},
    GetDailyTasksMessageComposer: class {}
}));
vi.mock('@/state/useSharedHook', () => ({ registerSharedHook: vi.fn(), useSharedHook: (source: () => unknown) => source() }));
vi.mock('../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    NotificationBubbleType: { INFO: 'info' },
    SendMessageComposer: mocks.send,
    sortDailyTasks: (tasks: unknown[]) => tasks
}));
vi.mock('../events', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.handlers.set(type, handler) }));
vi.mock('../notification', () => ({ useNotificationActions: () => ({ showSingleBubble: vi.fn() }) }));

import { ActiveDailyTasksMessageEvent } from '@octane/renderer';
import { resetSession } from '../../api/octane/session/SessionLifecycle';
import { useDailyTasks } from './useDailyTasks';

const task = (taskId: number, status: number, isExpired: boolean) => ({ taskId, status, isExpired });

describe('useDailyTasks', () => {
    beforeEach(() => mocks.send.mockClear());
    afterEach(() => cleanup());

    it('lists the rewards of earlier days until they are claimed, and forgets them with the session', () => {
        const { result } = renderHook(() => useDailyTasks());

        act(() =>
            mocks.handlers.get(ActiveDailyTasksMessageEvent)({
                getParser: () => ({ tasks: [task(1, 0, false), task(1000001, 1, true), task(2000001, 2, true)] })
            })
        );

        expect(result.current.activeTasks.map((entry) => entry.taskId)).toEqual([1]);
        expect(result.current.unclaimedTasks.map((entry) => entry.taskId)).toEqual([1000001]);
        expect(result.current.unseenCount).toBe(1);

        act(() => resetSession('ended'));
        expect(result.current.tasks).toEqual([]);
        expect(mocks.send).not.toHaveBeenCalled();

        act(() => resetSession('user-changed'));
        expect(mocks.send).toHaveBeenCalledTimes(1);
    });
});
