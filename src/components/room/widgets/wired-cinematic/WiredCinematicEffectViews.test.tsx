/* @vitest-environment jsdom */

import { GetRoomEngine } from '@octane/renderer';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../api', () => ({ GetRoomObjectBounds: () => ({ x: 100, y: 100, width: 40, height: 60 }) }));

import { CINEMATIC_FX, type ICinematicDarkness, type ICinematicFx } from '../../../../api/wired/WiredCinematic';
import { WiredCinematicDarknessView } from './WiredCinematicDarknessView';
import { WiredCinematicFxView } from './WiredCinematicFxView';

const engine = {
    getRoomInstanceGeometry: () => ({ scale: 64 }),
    getRoomInstanceRenderingCanvasScale: () => 2,
    setRoomObjectLight: vi.fn<(...args: unknown[]) => boolean>(),
    setCinematicEffectOffset: vi.fn<(...args: unknown[]) => void>(),
    swayCinematicCamera: vi.fn<(...args: unknown[]) => boolean>()
};

const context = {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: () => {} })),
    createLinearGradient: vi.fn(() => ({ addColorStop: () => {} })),
    setTransform: () => {},
    moveTo: () => {},
    lineTo: vi.fn(),
    stroke: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    scale: () => {},
    beginPath: () => {},
    arc: () => {},
    fill: () => {}
};

const darkness = (overrides: Partial<ICinematicDarkness> = {}): ICinematicDarkness => ({
    opacity: 0.8,
    fromOpacity: 0.8,
    radius: 2,
    fromRadius: 2,
    shape: 2,
    edge: 2,
    transitionMs: 200,
    changedAt: 0,
    targetCategory: 10,
    targetId: 5,
    disabling: false,
    ...overrides
});

const effect = (overrides: Partial<ICinematicFx>): ICinematicFx => ({
    type: CINEMATIC_FX.DAMAGE,
    strength: 1,
    durationMs: 0,
    fadeInMs: 0,
    startedAt: 0,
    fromStrength: 0,
    bornAt: 0,
    shake: false,
    fadeOut: null,
    ...overrides
});

const frame = () => act(() => vi.advanceTimersByTime(17));

describe('wired cinematic effect views', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        vi.mocked(GetRoomEngine).mockReturnValue(engine as never);
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
        engine.setRoomObjectLight.mockImplementation((_roomId, _id, _category, light) => !!light);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('leaves shapes 2 and 3 to the room engine and draws nothing itself', () => {
        const view = render(<WiredCinematicDarknessView darkness={darkness()} roomId={5} />);

        frame();

        expect(engine.setRoomObjectLight).toHaveBeenLastCalledWith(5, 5, 10, {
            opacity: 0.8,
            radius: 2 * 64 * Math.SQRT1_2 * 2,
            innerRatio: 0,
            allObjects: false
        });
        expect(context.fillRect).not.toHaveBeenCalled();

        view.rerender(<WiredCinematicDarknessView darkness={darkness({ shape: 3 })} roomId={5} />);

        expect(engine.setRoomObjectLight.mock.calls.some((call) => call[3] === null)).toBe(false);

        frame();

        expect(engine.setRoomObjectLight).toHaveBeenLastCalledWith(5, 5, 10, expect.objectContaining({ allObjects: true }));
    });

    it('draws the plain light while the engine cannot light the object', () => {
        engine.setRoomObjectLight.mockReturnValue(false);
        render(<WiredCinematicDarknessView darkness={darkness()} roomId={5} />);
        frame();

        expect(context.fillRect).toHaveBeenCalled();
        expect(context.createRadialGradient).toHaveBeenCalled();
    });

    it('ends the object light with the effect, the target, the shape and the room', () => {
        const view = render(<WiredCinematicDarknessView darkness={darkness()} roomId={5} />);

        for (const next of [
            { darkness: darkness({ targetId: -1 }), roomId: 5 },
            { darkness: darkness({ shape: 1 }), roomId: 5 },
            { darkness: darkness(), roomId: 6 }
        ]) {
            frame();
            engine.setRoomObjectLight.mockClear();
            view.rerender(<WiredCinematicDarknessView {...next} />);
            frame();
            expect(engine.setRoomObjectLight).toHaveBeenCalledWith(5, -1, 0, null);

            view.rerender(<WiredCinematicDarknessView darkness={darkness()} roomId={5} />);
        }

        frame();
        engine.setRoomObjectLight.mockClear();
        view.unmount();

        expect(engine.setRoomObjectLight).toHaveBeenCalledWith(5, -1, 0, null);
    });

    it('never asks the engine for the plain shapes', () => {
        render(<WiredCinematicDarknessView darkness={darkness({ shape: 1 })} roomId={5} />);
        frame();

        expect(engine.setRoomObjectLight).not.toHaveBeenCalled();
    });

    it('sways the room camera while dizzy and stops it after', () => {
        const dizzy = effect({ type: CINEMATIC_FX.DIZZINESS, strength: 0.5 });
        const view = render(<WiredCinematicFxView fx={[dizzy]} roomId={5} />);

        expect(engine.swayCinematicCamera).toHaveBeenLastCalledWith(5, 0.5);

        engine.swayCinematicCamera.mockClear();
        view.rerender(<WiredCinematicFxView fx={[dizzy, effect({ type: CINEMATIC_FX.HEAL })]} roomId={5} />);

        expect(engine.swayCinematicCamera.mock.calls.some((call) => call[1] === 0)).toBe(false);

        view.unmount();

        expect(engine.swayCinematicCamera).toHaveBeenLastCalledWith(5, 0);
    });

    it('draws a shock and shakes the room with it, and puts the room back after', () => {
        const shock = effect({ type: CINEMATIC_FX.SHOCK, shake: true, startedAt: Date.now(), bornAt: Date.now() });
        const view = render(<WiredCinematicFxView fx={[shock]} roomId={5} />);

        frame();

        expect(context.lineTo).toHaveBeenCalled();
        expect(engine.setCinematicEffectOffset.mock.calls.some((call) => call[1] !== 0)).toBe(true);

        view.rerender(<WiredCinematicFxView fx={[]} roomId={5} />);

        expect(engine.setCinematicEffectOffset).toHaveBeenLastCalledWith(5, 0, 0);
    });

    it('blurs with the spread of the AIR box', () => {
        const view = render(<WiredCinematicFxView fx={[effect({ type: CINEMATIC_FX.BLUR })]} roomId={5} />);

        expect(view.getByTestId('wired-cinematic-blur').style.backdropFilter).toBe('blur(8.16px)');
    });
});
