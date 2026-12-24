/* @vitest-environment jsdom */

import { SoundboardPlayDeniedEvent, SoundboardPlayEvent, SoundboardSettingsEvent } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationBubbleType } from '../../api/notification/NotificationBubbleType';
import { useSoundboardActivityStore } from './soundboardActivityStore';
import { useSoundboardFeedStore } from './soundboardFeedStore';
import { normalizeSoundboardManifest } from './soundboardManifest';
import { type ClientSoundboardSound, ROOM_MODE_MIN_INTERVAL_MS, useSoundboardState } from './useSoundboard';

const mocks = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    playSoundboard: vi.fn().mockResolvedValue(true),
    stopSoundboard: vi.fn(),
    playSoundboardPreview: vi.fn().mockResolvedValue(true),
    stopSoundboardPreview: vi.fn(),
    sendMessage: vi.fn<(composer: { id?: number; mode?: number }) => void>(),
    showSingleBubble: vi.fn(),
    loadGamedata: vi.fn().mockResolvedValue({}),
    manifest: { categories: [] as unknown[], byClassname: new Map<string, unknown>() },
    reloadManifest: vi.fn(),
    user: { userId: 11 }
}));

vi.mock('@octane/renderer', () => {
    class OctaneEvent {
        constructor(public type: string) {}
    }
    class SoundboardPlayComposer {
        constructor(public id: number) {}
    }
    class SoundboardRequestSettingsComposer {}
    class SoundboardSetEnabledComposer {
        constructor(public mode: number) {}
    }
    class SoundboardPlayEvent {}
    class SoundboardPlayDeniedEvent {}
    class SoundboardSettingsEvent {}

    return {
        GetSessionDataManager: () => ({ getUserDataSnapshot: () => ({ userId: 42 }) }),
        GetSoundManager: () => ({
            playSoundboard: mocks.playSoundboard,
            stopSoundboard: mocks.stopSoundboard,
            playSoundboardPreview: mocks.playSoundboardPreview,
            stopSoundboardPreview: mocks.stopSoundboardPreview
        }),
        loadGamedata: mocks.loadGamedata,
        OctaneEvent,
        SoundboardPlayComposer,
        SoundboardRequestSettingsComposer,
        SoundboardSetEnabledComposer,
        SoundboardPlayEvent,
        SoundboardPlayDeniedEvent,
        SoundboardSettingsEvent
    };
});

vi.mock('../../api', () => ({
    DispatchUiEvent: vi.fn(),
    GetConfigurationValue: vi.fn().mockReturnValue(''),
    GetRenamedConfigurationValue: vi.fn().mockReturnValue(''),
    LocalizeText: (key: string, _names?: string[], values?: string[]) => `${key}:${values?.join(',') ?? ''}`,
    NotificationBubbleType: { SOUNDBOARD: 'soundboard' },
    SendMessageComposer: mocks.sendMessage
}));

// The manifest is its own shared source; this suite renders the soundboard
// hook directly, without a SharedHookRegistry host to mount it.
vi.mock('./useSoundboardManifest', () => ({
    useSoundboardManifest: () => ({
        manifest: mocks.manifest,
        manifestRef: { current: mocks.manifest },
        classnames: [],
        loaded: true,
        reload: mocks.reloadManifest
    })
}));

vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.handlers.set(type, handler)
}));

vi.mock('../session/useSessionSnapshots', () => ({ useUserDataSnapshot: () => mocks.user }));

vi.mock('../notification', () => ({
    useNotificationActions: () => ({ showSingleBubble: mocks.showSingleBubble })
}));

describe('useSoundboardState', () => {
    beforeEach(() => {
        mocks.handlers.clear();
        mocks.playSoundboard.mockClear();
        mocks.stopSoundboard.mockClear();
        mocks.sendMessage.mockClear();
        mocks.showSingleBubble.mockClear();
        mocks.loadGamedata.mockReset();
        mocks.loadGamedata.mockResolvedValue({});
    });

    it('blocks a locally known cooldown and shows one personal bubble', () => {
        const { result } = renderHook(() => useSoundboardState());

        act(() =>
            mocks.handlers.get(SoundboardSettingsEvent)?.({
                getParser: () => ({ enabled: true, roomMode: 1, cooldownSeconds: 30, sounds: [] })
            })
        );
        act(() =>
            mocks.handlers.get(SoundboardPlayDeniedEvent)?.({
                getParser: () => ({ reason: 1, remainingSeconds: 12 })
            })
        );
        act(() => result.current.play({ id: 7 } as ClientSoundboardSound));

        expect(result.current.isCoolingDown).toBe(true);
        expect(mocks.sendMessage).not.toHaveBeenCalled();
        expect(mocks.showSingleBubble).toHaveBeenCalledWith(expect.stringContaining('12'), NotificationBubbleType.SOUNDBOARD);
    });

    it('locks only the pad its own cooldown holds, until the catalog comes again', () => {
        const { result } = renderHook(() => useSoundboardState());

        act(() => result.current.play({ id: 7 } as ClientSoundboardSound));
        act(() =>
            mocks.handlers.get(SoundboardPlayDeniedEvent)?.({
                getParser: () => ({ reason: 5, remainingSeconds: 20 })
            })
        );

        expect(result.current.padCooldowns).toEqual({ 7: 20 });
        expect(result.current.isCoolingDown).toBe(false);

        mocks.sendMessage.mockClear();
        act(() => result.current.play({ id: 7 } as ClientSoundboardSound));
        act(() => result.current.play({ id: 8 } as ClientSoundboardSound));
        expect(mocks.sendMessage).toHaveBeenCalledTimes(1);
        expect(mocks.sendMessage.mock.calls[0][0].id).toBe(8);

        act(() =>
            mocks.handlers.get(SoundboardSettingsEvent)?.({
                getParser: () => ({ enabled: true, roomMode: 1, cooldownSeconds: 0, sounds: [] })
            })
        );
        expect(result.current.padCooldowns).toEqual({});
    });

    it('sends refresh and play composers when allowed', () => {
        const { result } = renderHook(() => useSoundboardState());

        act(() => result.current.refresh());
        act(() => result.current.play({ id: 7 } as ClientSoundboardSound));

        expect(mocks.sendMessage).toHaveBeenCalledTimes(2);
        expect(mocks.sendMessage.mock.calls[1][0].id).toBe(7);
    });

    describe('the room mode', () => {
        const settings = (roomMode: number) =>
            act(() =>
                mocks.handlers.get(SoundboardSettingsEvent)?.({
                    getParser: () => ({ enabled: roomMode > 0, roomMode, cooldownSeconds: 30, sounds: [] })
                })
            );

        it('is on for both everyone and rights, and off for nobody', () => {
            const { result } = renderHook(() => useSoundboardState());

            settings(2);
            expect(result.current.roomMode).toBe(2);
            expect(result.current.enabled).toBe(true);

            settings(0);
            expect(result.current.enabled).toBe(false);
        });

        it('sends the chosen mode and keeps the room on the mode the server reports', () => {
            const { result } = renderHook(() => useSoundboardState());
            settings(1);

            act(() => result.current.setRoomMode(2));

            expect(mocks.sendMessage.mock.calls[0][0].mode).toBe(2);
            expect(result.current.roomMode).toBe(1);
            expect(result.current.requestedRoomMode).toBe(2);

            // Refused: the server answers with the mode that holds, and nobody is told it changed.
            settings(1);
            expect(result.current.roomMode).toBe(1);
            expect(result.current.requestedRoomMode).toBeNull();
            expect(mocks.showSingleBubble).not.toHaveBeenCalled();
        });

        it('spaces out quick changes and sends only the last one', () => {
            vi.useFakeTimers();
            try {
                const { result } = renderHook(() => useSoundboardState());

                act(() => result.current.setRoomMode(2));
                act(() => result.current.setRoomMode(0));
                act(() => result.current.setRoomMode(1));
                expect(mocks.sendMessage).toHaveBeenCalledTimes(1);
                expect(result.current.requestedRoomMode).toBe(1);

                act(() => vi.advanceTimersByTime(ROOM_MODE_MIN_INTERVAL_MS));
                expect(mocks.sendMessage).toHaveBeenCalledTimes(2);
                expect(mocks.sendMessage.mock.calls[1][0].mode).toBe(1);
            } finally {
                vi.useRealTimers();
            }
        });

        it('tells the player when somebody else changes it, but not on the first packet or on their own change', () => {
            const { result } = renderHook(() => useSoundboardState());

            settings(1);
            expect(mocks.showSingleBubble).not.toHaveBeenCalled();

            settings(2);
            expect(mocks.showSingleBubble).toHaveBeenCalledWith('soundboard.notice.mode.rights:', NotificationBubbleType.SOUNDBOARD);

            mocks.showSingleBubble.mockClear();
            act(() => result.current.setRoomMode(0));
            settings(0);
            expect(mocks.showSingleBubble).not.toHaveBeenCalled();
        });

        it('tells the player a pad is held without locking the panel', () => {
            const { result } = renderHook(() => useSoundboardState());

            settings(1);
            act(() => mocks.handlers.get(SoundboardPlayDeniedEvent)?.({ getParser: () => ({ reason: 5, remainingSeconds: 8 }) }));

            expect(mocks.showSingleBubble).toHaveBeenCalledWith('soundboard.error.pad_cooldown:8', NotificationBubbleType.SOUNDBOARD);
            expect(result.current.isCoolingDown).toBe(false);
        });

        it('explains a denial that needs rights', () => {
            renderHook(() => useSoundboardState());

            act(() => mocks.handlers.get(SoundboardPlayDeniedEvent)?.({ getParser: () => ({ reason: 4, remainingSeconds: 0 }) }));

            expect(mocks.showSingleBubble).toHaveBeenCalledWith('soundboard.error.rights_required:', NotificationBubbleType.SOUNDBOARD);
        });
    });

    it('shows only the pads the server sends, presented from the manifest, and fetches no other list', () => {
        mocks.manifest = normalizeSoundboardManifest({
            categories: [{ id: 'fx', label: 'Effects' }],
            soundboard: [{ classname: 'bong', file: 'bong.ogg', category: 'fx', tone: 'gold' }]
        });

        try {
            const { result } = renderHook(() => useSoundboardState());

            act(() =>
                mocks.handlers.get(SoundboardSettingsEvent)?.({
                    getParser: () => ({ enabled: true, roomMode: 1, cooldownSeconds: 30, sounds: [{ id: 4, name: 'Bong', url: '', classname: 'bong' }] })
                })
            );

            expect(result.current.sounds).toEqual([expect.objectContaining({ id: 4, name: 'Bong', categoryId: 'fx', tone: 'gold' })]);
            expect(result.current.categories).toEqual([{ id: 'fx', label: 'Effects' }]);
            expect(mocks.loadGamedata).not.toHaveBeenCalled();
        } finally {
            mocks.manifest = { categories: [], byClassname: new Map() };
        }
    });

    describe('a play announced by the server', () => {
        const announce = (classname: string) =>
            act(() =>
                mocks.handlers.get(SoundboardPlayEvent)?.({
                    getParser: () => ({ soundId: 3, classname, url: '', soundName: 'Bell', username: 'tester', actorUserId: 7, actorRoomIndex: 1 })
                })
            );

        beforeEach(() => {
            mocks.manifest.byClassname.clear();
            window.localStorage.clear();
            useSoundboardFeedStore.getState().clear();
        });

        it('plays a pad with the group and the gain its manifest entry carries', () => {
            mocks.manifest.byClassname.set('bell', { classname: 'bell', name: 'Bell', file: 'bell.ogg', group: 'bells', gain: 0.5 });
            renderHook(() => useSoundboardState());

            announce('bell');

            expect(mocks.playSoundboard).toHaveBeenCalledWith(expect.stringContaining('bell.ogg'), { group: 'bells', gain: 0.5 });
        });

        it('neither plays nor shows the pads of a user the player muted', () => {
            const { result } = renderHook(() => useSoundboardState());

            act(() => result.current.silenceUser(7));
            announce('bell');

            expect(mocks.playSoundboard).not.toHaveBeenCalled();
            expect(useSoundboardFeedStore.getState().lastPlayed).toBeNull();
            expect(result.current.silencedUserIds).toEqual([7]);
        });

        it("keeps each account's muted players to itself", () => {
            const { result, rerender } = renderHook(() => useSoundboardState());

            act(() => result.current.silenceUser(7, 'tester'));

            mocks.user = { userId: 12 };
            rerender();
            expect(result.current.silencedUserIds).toEqual([]);

            mocks.user = { userId: 11 };
            rerender();
            expect(result.current.silencedUserIds).toEqual([7]);
            expect(result.current.silencedUserNames).toEqual({ 7: 'tester' });
        });

        it('never mutes the player own pads and unmutes everybody on request', () => {
            const { result } = renderHook(() => useSoundboardState());

            act(() => result.current.silenceUser(42));
            act(() =>
                mocks.handlers.get(SoundboardPlayEvent)?.({
                    getParser: () => ({ soundId: 3, classname: 'bell', url: '', soundName: 'Bell', username: 'me', actorUserId: 42, actorRoomIndex: 1 })
                })
            );
            expect(mocks.playSoundboard).toHaveBeenCalledOnce();

            act(() => result.current.restoreSilencedUsers());
            expect(result.current.silencedUserIds).toEqual([]);
        });

        it('plays a pad the manifest does not know without options', () => {
            renderHook(() => useSoundboardState());

            announce('unknown');

            expect(mocks.playSoundboard).toHaveBeenCalledWith(expect.any(String), undefined);
        });
    });

    describe('the upgraded panel', () => {
        it('keeps who played what for the activity tab and clears it on leaving the room', () => {
            const { result } = renderHook(() => useSoundboardState());
            act(() => useSoundboardActivityStore.getState().clear());

            act(() =>
                mocks.handlers.get(SoundboardPlayEvent)?.({
                    getParser: () => ({ soundId: 3, classname: '', url: '/bell.ogg', soundName: 'Bell', username: 'tester', actorUserId: 7, actorRoomIndex: 1 })
                })
            );

            expect(useSoundboardActivityStore.getState().entries).toEqual([
                expect.objectContaining({ soundId: 3, soundName: 'Bell', username: 'tester', userId: 7 })
            ]);

            act(() => result.current.reset());
            expect(useSoundboardActivityStore.getState().entries).toEqual([]);
        });

        it('mutes one person by name and unmutes only that person', () => {
            const { result } = renderHook(() => useSoundboardState());

            act(() => result.current.silenceUser(7, 'tester'));
            act(() => result.current.silenceUser(9, 'other'));
            expect(result.current.silencedUserNames).toEqual({ 7: 'tester', 9: 'other' });

            act(() => result.current.unsilenceUser(7));
            expect(result.current.silencedUserIds).toEqual([9]);
            expect(result.current.silencedUserNames).toEqual({ 9: 'other' });

            act(() => result.current.restoreSilencedUsers());
            expect(result.current.silencedUserIds).toEqual([]);
        });

        it('previews a pad for the player only and stops every sound on request', () => {
            const { result } = renderHook(() => useSoundboardState());

            act(() => result.current.preview({ id: 7, url: '/bell.ogg', classname: '' } as ClientSoundboardSound));
            expect(mocks.playSoundboardPreview).toHaveBeenCalledWith('/bell.ogg');
            expect(mocks.sendMessage).not.toHaveBeenCalled();

            act(() => result.current.stopAll());
            expect(mocks.stopSoundboard).toHaveBeenCalled();
            expect(mocks.stopSoundboardPreview).toHaveBeenCalled();
        });
    });

    it('reads the manifest again once when the server names a pad it does not know', () => {
        mocks.reloadManifest.mockClear();
        const { result } = renderHook(() => useSoundboardState());
        const settings = (sounds: unknown[]) =>
            act(() =>
                mocks.handlers.get(SoundboardSettingsEvent)?.({
                    getParser: () => ({ enabled: true, roomMode: 1, cooldownSeconds: 0, sounds })
                })
            );

        settings([{ id: 1, name: 'New', classname: 'annamo_bene', url: '', minRank: 1 }]);
        expect(mocks.reloadManifest).toHaveBeenCalledTimes(1);

        settings([{ id: 1, name: 'New', classname: 'annamo_bene', url: '', minRank: 1 }]);
        expect(mocks.reloadManifest).toHaveBeenCalledTimes(1);

        settings([{ id: 2, name: 'Hosted', classname: '', url: 'https://example.org/a.mp3', minRank: 1 }]);
        expect(mocks.reloadManifest).toHaveBeenCalledTimes(1);
        expect(result.current).toBeDefined();
    });
});
