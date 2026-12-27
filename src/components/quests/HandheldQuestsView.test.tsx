/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';

const state = vi.hoisted(() => ({ quests: null as Record<string, unknown> | null, daily: null as Record<string, unknown> | null }));

vi.mock('../../api', async () => {
    const actual = await vi.importActual<typeof import('../../api')>('../../api');

    return {
        ...actual,
        GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
        LocalizeText: (key: string) => key,
        localizeWithFallback: (_key: string, fallback: string, params: string[] = [], values: string[] = []) =>
            (params ?? []).reduce((text, param, index) => text.replace(`%${param}%`, values[index]), fallback)
    };
});

vi.mock('../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../hooks')>('../../hooks');

    return {
        ...actual,
        useQuests: () => state.quests,
        useDailyTasks: () => state.daily,
        useSeasonalCalendar: () => ({ enabled: false, toggle: null })
    };
});

vi.mock('../../common', async () => {
    const actual = await vi.importActual<typeof import('../../common')>('../../common');

    return { ...actual, LayoutCurrencyIcon: () => <i />, LayoutBadgeImageView: () => <i />, LayoutFurniIconImageView: () => <i /> };
});

import { AddLinkEventTracker, CreateLinkEvent, DailyTaskData, GetSessionDataManager } from '@octane/renderer';
import { DailyTasksView } from './DailyTasksView';
import { QuestsView } from './QuestsView';

const quest = (o: Record<string, unknown>) => ({
    campaignCode: 'social',
    localizationCode: 'CHAT',
    id: 1,
    accepted: false,
    completedCampaign: false,
    completedQuestsInCampaign: 1,
    questCountInCampaign: 4,
    waitPeriodSeconds: 0,
    isSeasonal: false,
    secondsLeft: 0,
    activityPointType: 0,
    rewardCurrencyAmount: 10,
    completedSteps: 0,
    totalSteps: 1,
    imageVersion: '',
    catalogPageName: '',
    receiveTime: new Date(),
    ...o
});

const QUESTS = [
    quest({ id: 1, accepted: true, catalogPageName: 'frontpage', completedSteps: 1, totalSteps: 3 }),
    quest({ id: 2, campaignCode: 'room_builder' }),
    quest({ id: 3, campaignCode: 'explore', completedCampaign: true, completedQuestsInCampaign: 4 })
];

const task = (o: Record<string, unknown>) => ({
    taskId: 1,
    taskCode: 'chat',
    isBonus: false,
    imageVersion: '',
    requiredRepeats: 10,
    repeats: 4,
    status: 0,
    secondsLeft: 300,
    rewards: [{ rewardTypeId: 'duckets', productItemTypeId: 0, extraParams: '', amount: 50 }],
    nameLocalizationKey: 'task.name',
    descriptionLocalizationKey: 'task.desc',
    hintLocalizationKey: 'task.hint',
    ...o
});

const link = (prefix: string, url: string) => {
    const tracker = [...vi.mocked(AddLinkEventTracker).mock.calls]
        .reverse()
        .map((call) => call[0])
        .find((entry) => entry.eventUrlPrefix === prefix);

    act(() => tracker.linkReceived(url));
};

const phone = (orientation: 'portrait' | 'landscape' = 'portrait') => act(() => useHandheldStore.setState({ layout: { active: true, orientation } }));

beforeEach(() => {
    vi.mocked(GetSessionDataManager).mockReturnValue({ clubLevel: 0 } as unknown as ReturnType<typeof GetSessionDataManager>);
    vi.mocked(CreateLinkEvent).mockClear();
    state.quests = { quests: QUESTS, openRequests: 0, trackedQuest: QUESTS[0], requestQuests: vi.fn(), acceptQuest: vi.fn(), rejectQuest: vi.fn() };
    state.daily = {
        activeTasks: [
            task({ taskId: 1 }),
            task({ taskId: 2, status: DailyTaskData.STATUS_COMPLETED, repeats: 10 }),
            task({ taskId: 3, status: DailyTaskData.STATUS_CLAIMED })
        ],
        unclaimedTasks: [task({ taskId: 9, status: DailyTaskData.STATUS_COMPLETED })],
        requestTasks: vi.fn(),
        claimTask: vi.fn()
    };
});

afterEach(() => {
    cleanup();
    vi.mocked(GetSessionDataManager).mockReset();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('the quests on a phone', () => {
    it('is a sheet of campaign cards with progress, reward and the way to HC', () => {
        phone();
        render(<QuestsView />);
        link('quests/', 'quests/show');

        expect(document.querySelector('.octane-handheld-sheet.octane-handheld-quests')).toBeTruthy();
        expect(document.querySelector('.octane-quests')).toBeNull();
        expect(screen.getByTestId('quest-card-1').dataset.state).toBe('accepted');
        expect(screen.getByTestId('quest-card-3').dataset.state).toBe('completed');
        expect(within(screen.getByTestId('quest-card-2')).getByText('1/4')).toBeTruthy();
        // The quest on is cancelled, an open one accepted, a finished campaign has neither.
        expect(within(screen.getByTestId('quest-card-1')).getByTestId('quest-reject-1')).toBeTruthy();
        expect(within(screen.getByTestId('quest-card-2')).getByTestId('quest-accept-2')).toBeTruthy();
        expect(within(screen.getByTestId('quest-card-3')).queryAllByRole('button')).toHaveLength(1);
        expect(screen.queryByTestId('quest-page')).toBeNull();

        fireEvent.click(screen.getByTestId('quests-get-hc'));

        expect(CreateLinkEvent).toHaveBeenCalledWith('catalog/open/hc_membership');
    });

    it('accepts and cancels with the same packets as the desktop', () => {
        phone();
        render(<QuestsView />);
        link('quests/', 'quests/show');

        fireEvent.click(screen.getByTestId('quest-accept-2'));
        fireEvent.click(screen.getByTestId('quest-reject-1'));

        expect(state.quests.acceptQuest).toHaveBeenCalledWith(2);
        expect(state.quests.rejectQuest).toHaveBeenCalledWith(1);
    });

    it('opens a quest as a page with Back, its progress and the catalogue', () => {
        phone();
        render(<QuestsView />);
        link('quests/', 'quests/show');

        fireEvent.click(within(screen.getByTestId('quest-card-1')).getAllByRole('button')[0]);

        const page = screen.getByTestId('quest-page');

        expect(screen.queryByTestId('quests-list')).toBeNull();
        expect(page.dataset.quest).toBe('1');
        expect(within(page).getByText('1/3')).toBeTruthy();

        fireEvent.click(screen.getByTestId('quest-catalog'));

        expect(CreateLinkEvent).toHaveBeenCalledWith('catalog/open/frontpage');

        fireEvent.click(screen.getByTestId('quest-page-reject'));

        expect(state.quests.rejectQuest).toHaveBeenCalledWith(1);
        // The desktop's details window closes on cancel; here the list comes back.
        expect(screen.getByTestId('quests-list')).toBeTruthy();
    });

    it('opens straight on the tracked quest from quests/details, and Back shows the list', () => {
        phone();
        render(<QuestsView />);
        link('quests/', 'quests/details');

        expect(screen.getByTestId('quest-page').dataset.quest).toBe('1');

        fireEvent.click(screen.getByTestId('handheld-page-back'));

        expect(screen.getByTestId('quests-list')).toBeTruthy();
        expect(state.quests.requestQuests).toHaveBeenCalled();
    });

    it('shows the list and the quest on side by side on its side, without Back', () => {
        phone('landscape');
        render(<QuestsView />);
        link('quests/', 'quests/show');

        expect(screen.getByTestId('quests-list')).toBeTruthy();
        expect(screen.getByTestId('quest-page').dataset.quest).toBe('1');
        expect(screen.getByTestId('quest-card-1').dataset.active).toBe('true');
        expect(screen.queryByTestId('handheld-page-back')).toBeNull();

        fireEvent.click(within(screen.getByTestId('quest-card-2')).getAllByRole('button')[0]);

        expect(screen.getByTestId('quest-page').dataset.quest).toBe('2');

        fireEvent.click(screen.getByTestId('quest-page-accept'));

        expect(state.quests.acceptQuest).toHaveBeenCalledWith(2);
    });

    it('keeps the desktop window when not on a phone', () => {
        render(<QuestsView />);
        link('quests/', 'quests/show');

        expect(document.querySelector('.octane-quests')).toBeTruthy();
        expect(document.querySelector('.octane-handheld-sheet')).toBeNull();
    });
});

describe('the daily tasks on a phone', () => {
    it('shows the tasks as cards and claims with the same packet', () => {
        phone();
        render(<DailyTasksView />);
        link('dailytasks/', 'dailytasks/open');

        expect(document.querySelector('.octane-handheld-sheet.octane-handheld-daily')).toBeTruthy();
        expect(screen.getByTestId('daily-refresh').textContent).toBe('Refresh in 5m 0s');
        expect(within(screen.getByTestId('daily-task-1')).getByText('4 / 10')).toBeTruthy();
        expect(screen.queryByTestId('daily-claim-1')).toBeNull();
        expect(screen.getByTestId('daily-claim-3')).toBeDisabled();

        fireEvent.click(screen.getByTestId('daily-claim-2'));

        expect(state.daily.claimTask).toHaveBeenCalledWith(2);
        // The claim waits for the server, as on the desktop.
        expect(screen.getByTestId('daily-claim-2')).toBeDisabled();
    });

    it('shows the unclaimed rewards as a second tab', () => {
        phone();
        render(<DailyTasksView />);
        link('dailytasks/', 'dailytasks/open');

        fireEvent.click(screen.getByRole('tab', { name: /Unclaimed rewards/ }));

        expect(screen.getByTestId('daily-unclaimed')).toBeTruthy();

        fireEvent.click(screen.getByTestId('daily-claim-9'));

        expect(state.daily.claimTask).toHaveBeenCalledWith(9);
    });

    it('keeps the desktop window when not on a phone', () => {
        render(<DailyTasksView />);
        link('dailytasks/', 'dailytasks/open');

        expect(document.querySelector('.octane-daily-tasks')).toBeTruthy();
        expect(document.querySelector('.octane-handheld-sheet')).toBeNull();
    });
});
