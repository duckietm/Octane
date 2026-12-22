/* @vitest-environment jsdom */

import { CinematicOperationsEvent, CinematicSpeechCompletedComposer, GetRoomEngine, SkipCameraControlComposer } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    send: vi.fn(),
    session: { roomId: 5, userDataManager: { getUserDataByIndex: (index: number) => (index === 1 ? { name: 'Ann' } : null) } } as unknown,
    messages: new Map<unknown, (event: { getParser: () => unknown }) => void>(),
    ui: null as ((event: { roomId: number; category: number; id: number }) => void) | null
}));

vi.mock('../../api', () => ({
    RoomWidgetUpdateRoomObjectEvent: { FURNI_REMOVED: 'RWUROE_FURNI_REMOVED', USER_REMOVED: 'RWUROE_USER_REMOVED' }
}));
vi.mock('../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: mocks.send }));
vi.mock('../../api/octane/session/GetRoomSession', () => ({ GetRoomSession: () => mocks.session }));
vi.mock('../events', () => ({
    useOctaneEvent: () => {},
    useUiEvent: (_types: unknown, handler: (event: { roomId: number; category: number; id: number }) => void) => {
        mocks.ui = handler;
    },
    useMessageEvent: (type: unknown, handler: (event: { getParser: () => unknown }) => void) => mocks.messages.set(type, handler)
}));

import { completeCinematicSpeech, sendCinematicSkip, useWiredCinematicEvents } from './useWiredCinematicEvents';
import { useWiredCinematicStore } from './wiredCinematicStore';

const engine = {
    getRoomInstanceRenderingCanvas: vi.fn(() => ({})),
    getRoomObject: vi.fn(() => ({})),
    setCinematicCameraControl: vi.fn(),
    setCinematicCameraPermissions: vi.fn(),
    zoomCinematicCamera: vi.fn(),
    stopCinematicCamera: vi.fn(),
    shakeCinematicCamera: vi.fn(),
    moveCinematicCamera: vi.fn(),
    followCinematicObject: vi.fn()
};

const CONTROL = { code: 76, params: [0, 0, 0, 250, 300, 0, 0, 0, 0, 0], text: '' };

const receive = (roomId: number, operations: unknown[]) => mocks.messages.get(CinematicOperationsEvent)?.({ getParser: () => ({ roomId, operations }) });

const sentComposers = (type: new (...args: never[]) => unknown) =>
    mocks.send.mock.calls.map(([composer]) => composer).filter((composer) => composer instanceof type) as { getMessageArray(): unknown[] }[];

describe('useWiredCinematicEvents', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        mocks.send.mockClear();
        mocks.messages.clear();
        Object.values(engine).forEach((fn) => {
            fn.mockClear();
        });
        engine.getRoomInstanceRenderingCanvas.mockImplementation(() => ({}));
        vi.mocked(GetRoomEngine).mockReturnValue(engine as never);
        useWiredCinematicStore.getState().reset();
        renderHook(() => useWiredCinematicEvents());
    });

    afterEach(() => vi.useRealTimers());

    it('ignores operations of another room', () => {
        receive(6, [CONTROL]);

        expect(useWiredCinematicStore.getState().controlled).toBe(false);
        expect(engine.setCinematicCameraControl).not.toHaveBeenCalled();
    });

    it('translates operations to the room engine', () => {
        receive(5, [CONTROL, { code: 72, params: [800, 3, 1500, 2500, 0], text: '' }, { code: 73, params: [100, 4], text: '' }]);

        expect(engine.setCinematicCameraControl).toHaveBeenCalledWith(5, true);
        expect(engine.setCinematicCameraPermissions).toHaveBeenCalledWith(5, {
            allowWalking: false,
            allowUserZoom: false,
            allowClickUsers: false,
            allowClickFurni: false
        });
        expect(engine.zoomCinematicCamera).toHaveBeenCalledWith(5, 2.5, 300);
        expect(engine.moveCinematicCamera).toHaveBeenCalledWith(5, 1.5, 2.5, 0, 800, 3, -1, -1);
        expect(engine.followCinematicObject).toHaveBeenCalledWith(5, 4, 100);
    });

    it('queues until the room view exists', () => {
        engine.getRoomInstanceRenderingCanvas.mockImplementation(() => null);
        act(() => receive(5, [CONTROL]));

        expect(engine.setCinematicCameraControl).not.toHaveBeenCalled();

        engine.getRoomInstanceRenderingCanvas.mockImplementation(() => ({}));
        act(() => vi.advanceTimersByTime(150));

        expect(engine.setCinematicCameraControl).toHaveBeenCalledWith(5, true);
        expect(useWiredCinematicStore.getState().queue).toEqual([]);
    });

    it('cancels a speech whose speaker is not in the room', () => {
        receive(5, [CONTROL, { code: 80, params: [100, 3, 0, 0, -1, 21, 0], text: 'Hi' }]);

        expect(sentComposers(CinematicSpeechCompletedComposer).map((composer) => composer.getMessageArray())).toEqual([[5, 21, 2]]);
    });

    it('sends a completion once per bubble', () => {
        receive(5, [CONTROL, { code: 80, params: [100, 1, 0, 0, -1, 22, 0], text: 'Hi' }]);

        const bubble = useWiredCinematicStore.getState().speeches[0];

        expect(completeCinematicSpeech(bubble.key, bubble.generation, 0)).toBe(true);
        expect(completeCinematicSpeech(bubble.key, bubble.generation, 1)).toBe(false);
        expect(sentComposers(CinematicSpeechCompletedComposer).map((composer) => composer.getMessageArray())).toEqual([[5, 22, 0]]);
    });

    it('cancels the bubble of a speaker who leaves the room', () => {
        receive(5, [CONTROL, { code: 80, params: [100, 1, 0, 0, -1, 23, 0], text: 'Hi' }]);
        mocks.ui?.({ roomId: 5, category: 100, id: 1 });

        expect(sentComposers(CinematicSpeechCompletedComposer).map((composer) => composer.getMessageArray())).toEqual([[5, 23, 2]]);
    });

    it('skips without releasing the camera itself', () => {
        receive(5, [CONTROL]);
        sendCinematicSkip();

        expect(sentComposers(SkipCameraControlComposer)).toHaveLength(1);
        expect(useWiredCinematicStore.getState().controlled).toBe(true);
    });
});
