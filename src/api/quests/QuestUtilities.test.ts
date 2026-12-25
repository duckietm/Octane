/* @vitest-environment jsdom */
import { GetLocalizationManager } from '@octane/renderer';
import { describe, expect, it, vi } from 'vitest';
import {
    filterRewardTrackTasks,
    formatFriendlySeconds,
    getCampaignCounterStyle,
    getDailyTaskProgressPercent,
    getDailyTaskRewardIcon,
    getDailyTaskStyle,
    getDailyTasksSecondsLeft,
    getFriendlyTimeParts,
    getPremiumBoostPercent,
    getQuestDelayedMessageKey,
    getQuestImageName,
    getQuestNavigatorLink,
    getQuestProgressPercent,
    getQuestWaitSecondsLeft,
    getRewardTrackClaimableCount,
    getRewardTrackLevelProgress,
    getRewardTrackMenuTarget,
    getRewardTrackPrizeState,
    getRewardTrackTaskHintLink,
    hasDailyTasksDayRunOut,
    isQuestRewardVisible,
    resolveRewardTrackTheme,
    sortDailyTasks
} from './QuestUtilities';

describe('quest navigator link', () => {
    const quest = (values: object) => ({ campaignCode: 'Chat', localizationCode: 'one', catalogPageName: '', waitPeriodSeconds: 0, ...values }) as never;

    it('searches the tag of the quest, then of its campaign, and only for an open quest without a catalogue page', () => {
        const values = new Map([['quests.Chat.searchtag', 'chat']]);
        vi.mocked(GetLocalizationManager).mockReturnValue({
            getValue: (key: string) => values.get(key) ?? key,
            getValueWithParameters: (key: string) => values.get(key) ?? key
        } as never);

        expect(getQuestNavigatorLink(quest({}))).toBe('navigator/search/hotel_view/tag:chat');
        values.set('quests.Chat.one.searchtag', 'museum');
        expect(getQuestNavigatorLink(quest({}))).toBe('navigator/search/hotel_view/tag:museum');
        expect(getQuestNavigatorLink(quest({ catalogPageName: 'pets' }))).toBeNull();
        expect(getQuestNavigatorLink(quest({ waitPeriodSeconds: 5 }))).toBeNull();
        expect(getQuestNavigatorLink(quest({ campaignCode: 'Other' }))).toBeNull();
    });
});

describe('quest image names', () => {
    it('lower-cases campaign, code and version', () => {
        expect(getQuestImageName('Chat', 'chat_1', '2')).toBe('chat_chat_12');
    });

    it('uses the plain image for the quests the official client animates', () => {
        expect(getQuestImageName('room_builder', 'MOVEITEM', '')).toBe('room_builder_moveitem');
        expect(getQuestImageName('social', 'ENTEROTHERSROOM', '')).toBe('social_enterothersroom');
    });

    it('shows the hourglass while the quest waits', () => {
        expect(getQuestImageName('chat', 'chat_1', '1', true)).toBe('quest_timer_questionmark');
    });
});

describe('quest progress and counters', () => {
    it('rounds the tracker percentage up and clamps it', () => {
        expect(getQuestProgressPercent(1, 3)).toBe(34);
        expect(getQuestProgressPercent(5, 3)).toBe(100);
        expect(getQuestProgressPercent(0, 0)).toBe(0);
    });

    it('picks the counter background like the official campaign block', () => {
        expect(getCampaignCounterStyle(0, false)).toBe('red');
        expect(getCampaignCounterStyle(2, false)).toBe('blue');
        expect(getCampaignCounterStyle(3, true)).toBe('green');
    });

    it('hides empty or unknown rewards', () => {
        expect(isQuestRewardVisible(0, 20)).toBe(true);
        expect(isQuestRewardVisible(-1, 5)).toBe(true);
        expect(isQuestRewardVisible(0, 0)).toBe(false);
        expect(isQuestRewardVisible(-2, 10)).toBe(false);
    });
});

describe('daily tasks', () => {
    it('colours rows by status and keeps bonus rows yellow', () => {
        expect(getDailyTaskStyle(0, false)).toBe('orange');
        expect(getDailyTaskStyle(1, false)).toBe('green');
        expect(getDailyTaskStyle(2, false)).toBe('green');
        expect(getDailyTaskStyle(0, true)).toBe('yellow');
    });

    it('floors the progress percentage', () => {
        expect(getDailyTaskProgressPercent(2, 3)).toBe(66);
        expect(getDailyTaskProgressPercent(4, 3)).toBe(100);
    });

    it('puts bonus tasks last', () => {
        const tasks = [
            { isBonus: true, taskId: 1 },
            { isBonus: false, taskId: 2 },
            { isBonus: false, taskId: 3 }
        ] as never[];

        expect(sortDailyTasks(tasks).map((task: { taskId: number }) => task.taskId)).toEqual([2, 3, 1]);
    });

    it('formats countdowns', () => {
        expect(formatFriendlySeconds(59)).toBe('59s');
        expect(formatFriendlySeconds(3725)).toBe('1h 2m');
        expect(formatFriendlySeconds(90000)).toBe('1d 1h');
    });
});

describe('reward track counts', () => {
    it('clamps a level count to its target', () => {
        expect(getRewardTrackLevelProgress(66, 5)).toBe(5);
        expect(getRewardTrackLevelProgress(66, 100)).toBe(66);
        expect(getRewardTrackLevelProgress(0, 5)).toBe(0);
        expect(getRewardTrackLevelProgress(-1, 5)).toBe(0);
    });

    it('counts the claimable prizes of one track and picks the track a toolbar entry opens', () => {
        const tracks = [
            { id: 'introduction', claimablePrizeCount: 0 },
            { id: 'habboween2026', claimablePrizeCount: 3 }
        ];

        expect(getRewardTrackClaimableCount(tracks, 'introduction')).toBe(0);
        expect(getRewardTrackClaimableCount(tracks, 'habboween2026')).toBe(3);
        expect(getRewardTrackClaimableCount(tracks, 'missing')).toBe(0);
        expect(getRewardTrackMenuTarget(tracks)?.id).toBe('habboween2026');
        expect(getRewardTrackMenuTarget([{ id: 'introduction', claimablePrizeCount: 0 }])?.id).toBe('introduction');
        expect(getRewardTrackMenuTarget([])).toBeNull();
    });
});

describe('reward track', () => {
    const track = (points: number, premium: boolean) => ({ points, premium }) as never;
    const prize = (requiredPoints: number, premium: boolean, claimed: boolean) =>
        ({
            requiredPoints,
            premium,
            claimed,
            isPremiumLocked: (t: { premium: boolean }) => premium && !t.premium,
            hasEnoughPoints: (t: { points: number }) => t.points >= requiredPoints
        }) as never;

    it('resolves the four prize states in the official order', () => {
        expect(getRewardTrackPrizeState(prize(10, false, true), track(50, false))).toBe('claimed');
        expect(getRewardTrackPrizeState(prize(10, true, false), track(50, false))).toBe('premium_locked');
        expect(getRewardTrackPrizeState(prize(100, false, false), track(50, false))).toBe('not_enough_points');
        expect(getRewardTrackPrizeState(prize(10, false, false), track(50, false))).toBe('claimable');
        expect(getRewardTrackPrizeState(prize(10, true, false), track(50, true))).toBe('claimable');
    });

    it('falls back to the blue theme', () => {
        expect(resolveRewardTrackTheme('unknown').dark).toBe('#3576B9');
        // RewardTrackTheme.resolve(): red is 12077899 / 15846604 / 16309725 / 15186104.
        expect(resolveRewardTrackTheme('red')).toEqual({ dark: '#B84B4B', medium: '#F1CCCC', light: '#F8DDDD', active: '#E7B8B8' });
        expect(resolveRewardTrackTheme('cyan').dark).toBe('#1F9EB3');
    });

    it('filters tasks by the three tabs', () => {
        const tasks = [
            { id: 'a', hasProgress: false, isComplete: false },
            { id: 'b', hasProgress: true, isComplete: false },
            { id: 'c', hasProgress: true, isComplete: true }
        ];

        expect(filterRewardTrackTasks(tasks, 'all').length).toBe(3);
        expect(filterRewardTrackTasks(tasks, 'in_progress').map((task) => task.id)).toEqual(['b']);
        expect(filterRewardTrackTasks(tasks, 'completed').map((task) => task.id)).toEqual(['c']);
    });

    it('opens a window from the hint only for the official actions that have a button', () => {
        expect(getRewardTrackTaskHintLink('enter_other_users_room')?.link).toBe('navigator/show');
        expect(getRewardTrackTaskHintLink('CHAT_WITH_SOMEONE')?.link).toBe('navigator/show');
        expect(getRewardTrackTaskHintLink('place_item')?.link).toBe('inventory/show');
        expect(getRewardTrackTaskHintLink('wear_badge')?.link).toBe('inventory/show/badges');
        expect(getRewardTrackTaskHintLink('give_respect')).toBeNull();
        // The official internal_link property wins over the action default.
        expect(getRewardTrackTaskHintLink('give_respect', 'habbopages/respect')?.link).toBe('habbopages/respect');
        expect(getRewardTrackTaskHintLink('')).toBeNull();
    });

    it('turns the boost multiplier into a percentage', () => {
        expect(getPremiumBoostPercent(1.5)).toBe(50);
        expect(getPremiumBoostPercent(1)).toBe(0);
    });
});

describe('next quest timer', () => {
    it('picks the FriendlyTime unit the wait exceeds three times', () => {
        expect(getFriendlyTimeParts(45)).toMatchObject({ key: 'friendlytime.seconds', amount: 45 });
        expect(getFriendlyTimeParts(180)).toMatchObject({ key: 'friendlytime.seconds', amount: 180 });
        expect(getFriendlyTimeParts(181)).toMatchObject({ key: 'friendlytime.minutes', amount: 3 });
        expect(getFriendlyTimeParts(4 * 3600)).toMatchObject({ key: 'friendlytime.hours', amount: 4 });
        expect(getFriendlyTimeParts(4 * 86400)).toMatchObject({ key: 'friendlytime.days', amount: 4 });
    });

    it('reads the delayed message of the campaign', () => {
        expect(getQuestDelayedMessageKey({ campaignCode: 'room_builder' } as never)).toBe('quests.room_builder.delayedmsg');
    });

    it('never reports a negative wait', () => {
        expect(getQuestWaitSecondsLeft({ waitPeriodSeconds: 12 } as never, 1)).toBe(12);
        expect(getQuestWaitSecondsLeft({ waitPeriodSeconds: -4 } as never, 1)).toBe(0);
        expect(getQuestWaitSecondsLeft(null, 1)).toBe(0);
    });
});

describe('getDailyTaskRewardIcon (AIR ProductIconWidget)', () => {
    const reward = (productItemTypeId: number, rewardTypeId: string, extraParams = '') => ({ productItemTypeId, rewardTypeId, extraParams });

    it('reads the product type the server sends', () => {
        expect(getDailyTaskRewardIcon(reward(8, '0'))).toEqual({ kind: 'currency', type: 0 });
        expect(getDailyTaskRewardIcon(reward(8, '-1'))).toEqual({ kind: 'currency', type: -1 });
        expect(getDailyTaskRewardIcon(reward(4, 'ACH_Daily1'))).toEqual({ kind: 'badge', code: 'ACH_Daily1' });
        expect(getDailyTaskRewardIcon(reward(1, '230'))).toEqual({ kind: 'furni', productType: 's', classId: 230 });
        expect(getDailyTaskRewardIcon(reward(11, '230'))).toEqual({ kind: 'furni', productType: 's', classId: 230 });
        expect(getDailyTaskRewardIcon(reward(0, '4001'))).toEqual({ kind: 'furni', productType: 'i', classId: 4001 });
        expect(getDailyTaskRewardIcon(reward(8, 'credits'))).toBeNull();
        expect(getDailyTaskRewardIcon(reward(-1, 'furni'))).toBeNull();
    });

    it('still reads a reward an older server sends by name', () => {
        expect(getDailyTaskRewardIcon(reward(0, 'duckets'))).toEqual({ kind: 'currency', type: 0 });
        expect(getDailyTaskRewardIcon(reward(0, 'Diamonds'))).toEqual({ kind: 'currency', type: 5 });
        expect(getDailyTaskRewardIcon(reward(0, 'badge', 'ACH_X'))).toEqual({ kind: 'badge', code: 'ACH_X' });
        expect(getDailyTaskRewardIcon(reward(0, 'pixels'))).toBeNull();
    });
});

describe('daily tasks countdown', () => {
    it('reads the countdown now and tells when the day has run out', () => {
        const running = { rawSecondsLeft: 3600, secondsLeft: 120 };
        const done = { rawSecondsLeft: 3600, secondsLeft: 0 };
        const noClock = { rawSecondsLeft: 0, secondsLeft: 0 };

        expect(getDailyTasksSecondsLeft([running, done])).toBe(120);
        expect(hasDailyTasksDayRunOut([running, done])).toBe(false);
        expect(hasDailyTasksDayRunOut([done, done])).toBe(true);
        expect(hasDailyTasksDayRunOut([noClock])).toBe(false);
    });
});
