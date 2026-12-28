/* @vitest-environment jsdom */

import { CreateLinkEvent, GetCommunication } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockEventDispatcher } from '../../octane-renderer.mock';
import { useNewFeatureNotifications } from './useNewFeatureNotifications';

const mocks = vi.hoisted(() => ({
    tracks: [] as { id: string; complete: boolean }[],
    roomSession: null as { roomId: number } | null
}));

vi.mock('../quests/useRewardTracks', () => ({ useRewardTracks: () => ({ tracks: mocks.tracks }) }));
vi.mock('../rooms/useRoom', () => ({ useRoom: () => ({ roomSession: mocks.roomSession }) }));

const PROPERTIES: Record<string, string> = {
    'notifications.new_feature.active': 'rewardtrack_intro',
    'notifications.new_feature.condition.rewardtrack_intro': 'reward_track_incomplete:introduction',
    'notifications.new_feature.image.rewardtrack_intro': 'reward_track_small_icon',
    'notifications.new_feature.internal_link.rewardtrack_intro': 'reward_track/open/introduction'
};

let properties: Record<string, string> = PROPERTIES;
const property = (key: string) => properties[key] ?? '';

const secondsUntil = (timeStr: string, seconds: number) =>
    act(() => mockEventDispatcher.dispatchEvent({ type: 'SecondsUntilMessageEvent', getParser: () => ({ timeStr, secondsUntil: seconds }) } as never));

beforeEach(() => {
    vi.useFakeTimers();
    properties = PROPERTIES;
    mocks.tracks = [];
    mocks.roomSession = null;
});

afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe('useNewFeatureNotifications', () => {
    it('shows the reward track notification as soon as the hotel shows while the track is incomplete', () => {
        mocks.tracks = [{ id: 'introduction', complete: false }];
        const { result } = renderHook(() => useNewFeatureNotifications(property));

        expect(result.current.notifications).toHaveLength(1);
        expect(result.current.notifications[0].config.image).toBe('reward_track_small_icon');
        expect(result.current.notifications[0].cancelVisible).toBe(true);

        act(() => result.current.open('rewardtrack_intro'));
        expect(CreateLinkEvent).toHaveBeenCalledWith('reward_track/open/introduction');

        act(() => result.current.dismiss('rewardtrack_intro'));
        expect(result.current.notifications).toHaveLength(0);
    });

    it('never shows it once the track is complete', () => {
        mocks.tracks = [{ id: 'introduction', complete: true }];
        const { result } = renderHook(() => useNewFeatureNotifications(property));

        act(() => vi.advanceTimersByTime(20000));
        expect(result.current.notifications).toHaveLength(0);
    });

    it('shows it as soon as the tracks arrive, within 8 s', () => {
        const { result, rerender } = renderHook(() => useNewFeatureNotifications(property));

        act(() => vi.advanceTimersByTime(7999));
        expect(result.current.notifications).toHaveLength(0);

        mocks.tracks = [{ id: 'introduction', complete: false }];
        rerender();
        expect(result.current.notifications).toHaveLength(1);
    });

    it('gives up once 8 s have passed without the tracks', () => {
        const { result, rerender } = renderHook(() => useNewFeatureNotifications(property));

        act(() => vi.advanceTimersByTime(8000));
        mocks.tracks = [{ id: 'introduction', complete: false }];
        rerender();
        act(() => vi.advanceTimersByTime(20000));
        expect(result.current.notifications).toHaveLength(0);
    });

    it('asks the server about an expiry and drops the notification once it passed', () => {
        mocks.tracks = [{ id: 'introduction', complete: false }];
        properties = { ...PROPERTIES, 'notifications.new_feature.expiry.rewardtrack_intro': '2026-12-01 12:00' };
        const send = vi.fn();

        vi.mocked(GetCommunication).mockReturnValue({ ...GetCommunication(), connection: { send } } as never);

        const { result } = renderHook(() => useNewFeatureNotifications(property));

        act(() => vi.advanceTimersByTime(2000));
        expect(send).toHaveBeenCalledWith(expect.objectContaining({ timingCode: '2026-12-01 12:00' }));
        expect(result.current.notifications).toHaveLength(0);

        secondsUntil('2026-12-01 12:00', 3600);
        expect(result.current.notifications).toHaveLength(1);

        const second = renderHook(() => useNewFeatureNotifications(property));

        act(() => vi.advanceTimersByTime(2000));
        secondsUntil('other', 10);
        secondsUntil('2026-12-01 12:00', 0);
        expect(second.result.current.notifications).toHaveLength(0);

        vi.mocked(GetCommunication).mockReset();
    });

    it('hides the promo cancel button until it was opened', () => {
        mocks.tracks = [{ id: 'introduction', complete: false }];
        properties = { ...PROPERTIES, 'notifications.new_feature.type.rewardtrack_intro': 'promo' };
        const { result } = renderHook(() => useNewFeatureNotifications(property));

        act(() => vi.advanceTimersByTime(2000));
        expect(result.current.notifications[0].cancelVisible).toBe(false);
        act(() => result.current.open('rewardtrack_intro'));
        expect(result.current.notifications[0].cancelVisible).toBe(true);
    });

    it('shows nothing for a type without a layout', () => {
        mocks.tracks = [{ id: 'introduction', complete: false }];
        properties = { ...PROPERTIES, 'notifications.new_feature.type.rewardtrack_intro': 'banner' };
        const { result } = renderHook(() => useNewFeatureNotifications(property));

        act(() => vi.advanceTimersByTime(2000));
        expect(result.current.notifications).toHaveLength(0);
    });

    describe('auto_open_condition', () => {
        const dispatch = (type: string, parser: object) => act(() => mockEventDispatcher.dispatchEvent({ type, getParser: () => parser } as never));
        const hasClaimed = (claimId: string, claimed: boolean) => dispatch('HasClaimedProductEvent', { claimId, claimed });
        const claimResult = (claimId: string, result: number) => dispatch('ClaimProductResultEvent', { claimId, result });

        beforeEach(() => {
            properties = {
                'notifications.new_feature.active': 'chests',
                'notifications.new_feature.internal_link.chests': 'special_items_display/chests',
                'notifications.new_feature.auto_open_condition.chests': 'not_claimed:chests_starter'
            };
        });

        it('opens the link once, after 5 s in the hotel view', () => {
            mocks.roomSession = { roomId: 1 };
            const { result, rerender } = renderHook(() => useNewFeatureNotifications(property));

            expect(result.current.notifications).toHaveLength(1);
            hasClaimed('chests_starter', false);
            act(() => vi.advanceTimersByTime(20000));
            expect(CreateLinkEvent).not.toHaveBeenCalled();

            mocks.roomSession = null;
            rerender();
            act(() => vi.advanceTimersByTime(4999));
            expect(CreateLinkEvent).not.toHaveBeenCalled();
            act(() => vi.advanceTimersByTime(20000));
            expect(CreateLinkEvent).toHaveBeenCalledTimes(1);
            expect(CreateLinkEvent).toHaveBeenCalledWith('special_items_display/chests');
        });

        it('never opens for who has claimed, and keeps the card', () => {
            const { result } = renderHook(() => useNewFeatureNotifications(property));

            hasClaimed('chests_starter', true);
            hasClaimed('chests_starter', false);
            act(() => vi.advanceTimersByTime(20000));
            expect(CreateLinkEvent).not.toHaveBeenCalled();
            expect(result.current.notifications).toHaveLength(1);
        });

        it.each([
            [0, 0],
            [1, 0],
            [2, 1],
            [3, 1],
            [4, 1]
        ])('claim result %i leaves %i automatic openings', (outcome, openings) => {
            renderHook(() => useNewFeatureNotifications(property));

            hasClaimed('chests_starter', false);
            claimResult('chests_starter', outcome);
            act(() => vi.advanceTimersByTime(5000));
            expect(CreateLinkEvent).toHaveBeenCalledTimes(openings);
        });
    });
});
