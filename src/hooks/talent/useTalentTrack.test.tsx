/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { links, octaneHandlers, messageHandlers, sent } = vi.hoisted(() => ({
    links: [] as string[],
    messageHandlers: new Map<unknown, (event: unknown) => void>(),
    octaneHandlers: new Map<unknown, (event?: unknown) => void>(),
    sent: [] as unknown[]
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    AddLinkEventTracker: vi.fn(),
    CreateLinkEvent: (link: string) => links.push(link),
    GroupInformationEvent: class {},
    PerkAllowancesMessageEvent: class {},
    RemoveLinkEventTracker: vi.fn(),
    TalentLevelUpEvent: class {},
    TalentTrackLevelMessageEvent: class {},
    TalentTrackMessageEvent: class {},
    RoomSessionEvent: { CREATED: 'RSE_CREATED' }
}));
vi.mock('../../api', async () => ({
    ...(await import('../../api/talent/TalentTrack')),
    GetConfigurationValue: (_key: string, fallback: unknown) => (typeof fallback === 'boolean' ? true : fallback),
    GetOptionalConfigurationValue: () => 1,
    SendMessageComposer: (composer: unknown) => sent.push(composer)
}));
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => messageHandlers.set(type, handler),
    useOctaneEvent: (type: unknown, handler: (event?: unknown) => void) => octaneHandlers.set(type, handler)
}));

import { GuideAdvertisementReadMessageComposer, TalentTrackMessageEvent } from '@octane/renderer';
import { useTalentTrack } from './useTalentTrack';

const task = (badgeCode: string, state = 1) => ({ id: 1, requiredLevel: 1, badgeCode, state, currentScore: 0, totalScore: 1 });

const openTrack = () => {
    const { result } = renderHook(() => useTalentTrack());

    act(() =>
        messageHandlers.get(TalentTrackMessageEvent)?.({
            getParser: () => ({ type: 'citizenship', levels: [{ level: 0, state: 1, tasks: [task('ACH_SafetyQuizGraduate1')], perks: [], items: [] }] })
        })
    );
    expect(result.current.track).not.toBeNull();
    links.length = 0;
    sent.length = 0;

    return result;
};

describe('useTalentTrack tasks', () => {
    it('reports the guide advertisement as read from both of its buttons', () => {
        const declined = openTrack();

        act(() => declined.current.declineTour());
        expect(sent).toEqual([expect.any(GuideAdvertisementReadMessageComposer)]);
        expect(links).toEqual([]);
        expect(declined.current.track).toBeNull();

        const taken = openTrack();

        act(() => taken.current.takeTour());
        expect(sent).toEqual([expect.any(GuideAdvertisementReadMessageComposer)]);
        expect(links).toEqual(['help/tour']);
        expect(taken.current.track).toBeNull();
    });

    it('opens the safety booklet straight from its task', () => {
        const result = openTrack();

        act(() => result.current.selectTask(task('ACH_SafetyQuizGraduate1')));

        expect(links).toEqual(['help/safetybooklet']);
        expect(result.current.selectedTask).toBeNull();
        expect(result.current.track).toBeNull();
    });

    it('shows the dialog of every other task', () => {
        const result = openTrack();

        act(() => result.current.selectTask(task('ACH_RoomEntry1')));

        expect(result.current.selectedTask?.badgeCode).toBe('ACH_RoomEntry1');
        expect(links).toEqual([]);
    });
});

describe('useTalentTrack citizenship popup', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('opens after the delay', () => {
        const { result } = renderHook(() => useTalentTrack());

        act(() => octaneHandlers.get('RSE_CREATED')());
        act(() => vi.advanceTimersByTime(10_000));

        expect(result.current.citizenshipPopup).toBe(true);
    });

    it('drops the pending popup on unmount', () => {
        const { unmount } = renderHook(() => useTalentTrack());

        act(() => octaneHandlers.get('RSE_CREATED')());
        expect(vi.getTimerCount()).toBe(1);

        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });
});
