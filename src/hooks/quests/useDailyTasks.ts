import {
    ActiveDailyTasksMessageEvent,
    ClaimDailyTaskMessageComposer,
    DailyTaskData,
    DailyTasksAddedMessageEvent,
    DailyTaskUpdatedMessageEvent,
    GetDailyTasksMessageComposer
} from '@octane/renderer';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { localizeWithFallback, NotificationBubbleType, SendMessageComposer, sortDailyTasks } from '../../api';
import { onSessionReset } from '../../api/octane/session/SessionLifecycle';
import dailyTasksIcon from '../../assets/images/toolbar/icons/me-menu/daily-tasks.png';
import { useMessageEvent } from '../events';
import { useNotificationActions } from '../notification';

/** The official controller throttles list requests to one every ten seconds. */
export const DAILY_TASKS_REQUEST_TIMEOUT_MS = 10000;

const DAILY_TASKS_LINK = 'dailytasks/open';

/** DailyTasksController: the tasks of the day, their status updates and the unseen (claimable) count. */
const useDailyTasksState = () => {
    const [tasks, setTasks] = useState<DailyTaskData[]>([]);
    const lastRequestRef = useRef(0);
    const { showSingleBubble = null } = useNotificationActions();

    const requestTasks = useCallback((force: boolean = false) => {
        const now = Date.now();

        if (!force && now <= lastRequestRef.current + DAILY_TASKS_REQUEST_TIMEOUT_MS) return;

        lastRequestRef.current = now;

        SendMessageComposer(new GetDailyTasksMessageComposer());
    }, []);

    /** The next player in this tab starts with their own tasks; the server may have sent those before their id was known. */
    useEffect(
        () =>
            onSessionReset((reason) => {
                lastRequestRef.current = 0;
                setTasks([]);

                if (reason === 'user-changed') requestTasks(true);
            }),
        [requestTasks]
    );

    const claimTask = useCallback((taskId: number) => SendMessageComposer(new ClaimDailyTaskMessageComposer(taskId)), []);

    const notify = useCallback(
        (key: string, fallback: string) => {
            if (!showSingleBubble) return;

            showSingleBubble(localizeWithFallback(key, fallback), NotificationBubbleType.INFO, dailyTasksIcon, DAILY_TASKS_LINK);
        },
        [showSingleBubble]
    );

    useMessageEvent<ActiveDailyTasksMessageEvent>(ActiveDailyTasksMessageEvent, (event) => {
        setTasks(sortDailyTasks(event.getParser().tasks));
    });

    useMessageEvent<DailyTasksAddedMessageEvent>(DailyTasksAddedMessageEvent, (event) => {
        const added = event.getParser().tasks;

        if (!added.length) return;

        setTasks((prevValue) => sortDailyTasks([...prevValue.filter((task) => !added.some((other) => other.taskId === task.taskId)), ...added]));

        if (added[0].isBonus) notify('dailytasks.bonus_available', 'A bonus task is available!');
    });

    // The update is worked out from the latest list and applied once. It used to run inside the state updater, which
    // React calls while rendering: the bubble it raised updated another component mid-render ("Cannot update a
    // component while rendering a different component"), and the request and the bubble could go out twice.
    const tasksRef = useRef(tasks);
    tasksRef.current = tasks;

    useMessageEvent<DailyTaskUpdatedMessageEvent>(DailyTaskUpdatedMessageEvent, (event) => {
        const parser = event.getParser();
        const task = tasksRef.current.find((existing) => existing.taskId === parser.taskId);

        if (!task) {
            requestTasks(true);

            return;
        }

        const previousStatus = task.status;

        task.repeats = parser.repeats;
        task.status = parser.status;
        task.rawSecondsLeft = parser.secondsLeft;

        setTasks((prevValue) => [...prevValue]);

        if (previousStatus === parser.status) return;

        if (parser.status === DailyTaskData.STATUS_COMPLETED)
            notify(
                'dailytasks.completed.caption',
                localizeWithFallback('octane.quests.daily_task_completed_claim_your_reward', 'Daily task completed - claim your reward!')
            );
        else if (parser.status === DailyTaskData.STATUS_CLAIMED)
            notify('dailytasks.claimed.caption', localizeWithFallback('octane.quests.daily_task_reward_claimed', 'Daily task reward claimed!'));
    });

    const unseenCount = useMemo(() => tasks.filter((task) => task.status === DailyTaskData.STATUS_COMPLETED).length, [tasks]);

    const unclaimedTasks = useMemo(() => tasks.filter((task) => task.isExpired && task.status !== DailyTaskData.STATUS_CLAIMED), [tasks]);

    const activeTasks = useMemo(() => tasks.filter((task) => !task.isExpired), [tasks]);

    return { tasks, activeTasks, unclaimedTasks, unseenCount, requestTasks, claimTask };
};

registerSharedHook(useDailyTasksState);

export const useDailyTasks = () => useSharedHook(useDailyTasksState);
