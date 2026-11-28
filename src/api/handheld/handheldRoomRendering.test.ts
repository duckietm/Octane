import { GetConfiguration, GetDesiredResolution } from '@octane/renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHandheldStore } from '../../state/handheldStore';
import { DESKTOP_LAYOUT } from './handheldLayout';
import {
    addRoomCover,
    DEFAULT_HANDHELD_ROOM_FPS,
    DEFAULT_HANDHELD_ROOM_RESOLUTION,
    getRoomRenderResolution,
    HANDHELD_ROOM_FPS_KEY,
    HANDHELD_ROOM_RESOLUTION_KEY,
    isOpaqueBackground,
    isRoomCovered,
    readHandheldRoomMaxFps,
    RoomDrawGate
} from './handheldRoomRendering';

const withConfig = (values: Record<string, unknown>) =>
    vi.mocked(GetConfiguration).mockReturnValue({ getValue: (key: string, fallback: unknown) => (key in values ? values[key] : fallback) } as never);

const phone = () => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } });

describe('handheld room rendering', () => {
    beforeEach(() => {
        useHandheldStore.setState({ layout: DESKTOP_LAYOUT, keyboardInset: 0 });
        vi.mocked(GetDesiredResolution).mockClear();
    });

    afterEach(() => {
        vi.mocked(GetConfiguration).mockReset();
    });

    describe('getRoomRenderResolution', () => {
        it('asks the renderer for the uncapped resolution on the desktop', () => {
            withConfig({ [HANDHELD_ROOM_RESOLUTION_KEY]: 1 });
            getRoomRenderResolution();

            expect(GetDesiredResolution).toHaveBeenLastCalledWith(undefined);
        });

        it('caps it on a phone, at 2 unless the hotel sets another cap', () => {
            phone();
            withConfig({});
            getRoomRenderResolution();
            expect(GetDesiredResolution).toHaveBeenLastCalledWith(DEFAULT_HANDHELD_ROOM_RESOLUTION);
            expect(DEFAULT_HANDHELD_ROOM_RESOLUTION).toBe(2);

            withConfig({ [HANDHELD_ROOM_RESOLUTION_KEY]: 3 });
            getRoomRenderResolution();
            expect(GetDesiredResolution).toHaveBeenLastCalledWith(3);

            withConfig({ [HANDHELD_ROOM_RESOLUTION_KEY]: 'nonsense' });
            getRoomRenderResolution();
            expect(GetDesiredResolution).toHaveBeenLastCalledWith(DEFAULT_HANDHELD_ROOM_RESOLUTION);
        });
    });

    it('reads the phone frame rate cap, 60 by default and never below 0', () => {
        withConfig({});
        expect(readHandheldRoomMaxFps()).toBe(DEFAULT_HANDHELD_ROOM_FPS);
        withConfig({ [HANDHELD_ROOM_FPS_KEY]: 0 });
        expect(readHandheldRoomMaxFps()).toBe(0);
        withConfig({ [HANDHELD_ROOM_FPS_KEY]: -5 });
        expect(readHandheldRoomMaxFps()).toBe(0);
    });

    it('counts covers until each one is released, once', () => {
        expect(isRoomCovered()).toBe(false);

        const first = addRoomCover();
        const second = addRoomCover();

        first();
        first();
        expect(isRoomCovered()).toBe(true);

        second();
        expect(isRoomCovered()).toBe(false);
    });

    it.each([
        ['an opaque colour', { backgroundColor: 'rgb(14, 63, 82)', backgroundImage: 'none' }, true],
        [
            'an opaque gradient',
            { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'linear-gradient(rgb(55, 98, 117) 0px, rgb(55, 98, 117) 50%, rgb(233, 233, 225) 50%)' },
            true
        ],
        ['nothing', { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none' }, false],
        ['transparent', { backgroundColor: 'transparent', backgroundImage: 'none' }, false],
        ['a see-through colour', { backgroundColor: 'rgba(47, 46, 41, 0.8)', backgroundImage: 'none' }, false],
        ['a see-through colour, space syntax', { backgroundColor: 'rgb(47 46 41 / 60%)', backgroundImage: 'none' }, false],
        [
            'a gradient with a see-through stop',
            { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'linear-gradient(rgb(1, 2, 3), rgba(1, 2, 3, 0.5))' },
            false
        ],
        ['a gradient to transparent', { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'linear-gradient(rgb(1, 2, 3), transparent)' }, false],
        ['an image', { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'url("a.png")' }, false]
    ])('treats %s as opaque: %s', (_name, style, opaque) => {
        expect(isOpaqueBackground(style)).toBe(opaque);
    });

    describe('RoomDrawGate', () => {
        const frame = (now: number, extra: Partial<{ handheld: boolean; covered: boolean; stageEmpty: boolean }> = {}) => ({
            now,
            handheld: false,
            covered: false,
            stageEmpty: false,
            ...extra
        });

        it('draws every frame on the desktop, covered or not, whatever the cap', () => {
            const gate = new RoomDrawGate(60);
            const drawn = [0, 8, 16, 25, 33].map((now) => gate.shouldDraw(frame(now, { covered: true })));

            expect(drawn).toEqual([true, true, true, true, true]);
        });

        it('draws every second refresh of a 120 Hz phone at a 60 fps cap, evenly', () => {
            const gate = new RoomDrawGate(60);
            const drawn = Array.from({ length: 12 }, (_, index) => gate.shouldDraw(frame(index * (1000 / 120), { handheld: true })));

            expect(drawn).toEqual([true, false, true, false, true, false, true, false, true, false, true, false]);
        });

        it('draws every refresh of a 60 Hz phone, even with jitter', () => {
            const gate = new RoomDrawGate(60);
            const times = [0, 15.2, 33.4, 49.9, 66.1, 84, 99.5];

            expect(times.map((now) => gate.shouldDraw(frame(now, { handheld: true })))).toEqual(times.map(() => true));
        });

        it('draws every refresh with no cap', () => {
            const gate = new RoomDrawGate(0);

            expect([0, 4, 8, 12].map((now) => gate.shouldDraw(frame(now, { handheld: true })))).toEqual([true, true, true, true]);
        });

        it('stops drawing while a phone sheet covers the room and draws on the first frame after it is gone', () => {
            const gate = new RoomDrawGate(60);

            expect(gate.shouldDraw(frame(0, { handheld: true }))).toBe(true);
            expect(gate.shouldDraw(frame(1000, { handheld: true, covered: true }))).toBe(false);
            expect(gate.shouldDraw(frame(1016, { handheld: true, covered: true }))).toBe(false);
            expect(gate.shouldDraw(frame(1033, { handheld: true }))).toBe(true);
        });

        it('clears an empty stage once, then leaves it alone until something is on it again', () => {
            const gate = new RoomDrawGate(0);

            expect(gate.shouldDraw(frame(0, { stageEmpty: true }))).toBe(true);
            expect(gate.shouldDraw(frame(16, { stageEmpty: true }))).toBe(false);
            expect(gate.shouldDraw(frame(33, { stageEmpty: true }))).toBe(false);
            expect(gate.shouldDraw(frame(50))).toBe(true);
            expect(gate.shouldDraw(frame(66, { stageEmpty: true }))).toBe(true);
        });
    });
});
