import { describe, expect, it } from 'vitest';
import {
    applyCinematicOperation,
    applyCinematicOperations,
    CINEMATIC_OP,
    CINEMATIC_SPEECH_RESULT,
    cinematicDarknessFrame,
    cinematicFxLevel,
    cinematicFxShake,
    cinematicObjectRemoved,
    cinematicSpeechLayout,
    cinematicSpeechStatus,
    type ICinematicOperation,
    type ICinematicState,
    INITIAL_CINEMATIC_STATE,
    isCinematicChatHidden,
    isCinematicRoomSpeechHidden,
    isCinematicSkipAllowed,
    liveCinematicFx,
    placeCinematicBubble
} from './WiredCinematic';

const op = (code: number, params: number[] = [], text = ''): ICinematicOperation => ({ code, params, text });

const CONTROL = op(CINEMATIC_OP.CONTROL, [1, 1, 0, 300, 500, 0, 1, 1, 1, 0]);

const controlled = (): ICinematicState => applyCinematicOperation(INITIAL_CINEMATIC_STATE, CONTROL, 0).state;

describe('cinematic operations', () => {
    it('takes control on 76 with permissions and the initial zoom', () => {
        const result = applyCinematicOperation(INITIAL_CINEMATIC_STATE, CONTROL, 0);

        expect(result.state.controlled).toBe(true);
        expect(result.state.control).toMatchObject({ allowWalking: true, allowChat: true, keepRoomSpeech: true, allowSkip: true, allowClickUsers: true });
        expect(result.calls).toEqual([
            { kind: 'control' },
            { kind: 'permissions', permissions: { allowWalking: true, allowUserZoom: false, allowClickUsers: true, allowClickFurni: false } },
            { kind: 'zoom', scale: 3, durationMs: 500 }
        ]);
    });

    it('sends no zoom when 76 has none, and reads chat only together with keep speech', () => {
        const result = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.CONTROL, [0, 1, 0, 0, 0, 0, 0, 0, 0, 0]), 0);

        expect(result.calls.map((call) => call.kind)).toEqual(['control', 'permissions']);
        expect(result.state.control?.allowChat).toBe(false);
    });

    it('drops 71-74, 80 and 86 while not controlled but applies 70, 75, 76 and 79', () => {
        for (const code of [CINEMATIC_OP.SHAKE, CINEMATIC_OP.MOVE, CINEMATIC_OP.FOLLOW, CINEMATIC_OP.ZOOM, CINEMATIC_OP.SPEECH, CINEMATIC_OP.CLOSE_SPEECH]) {
            const result = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(code, [100, 5, 1, 2, 3, 7, 8], 'hi'), 0);

            expect(result.state).toBe(INITIAL_CINEMATIC_STATE);
            expect(result.calls).toEqual([]);
        }

        expect(applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.FX, [0, 1000, 50]), 0).state.fx).toHaveLength(1);
        expect(applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.DARKNESS, [0, 80, 3, 0, 0, 0, 100, 4]), 0).state.darkness).not.toBeNull();
        expect(applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.STOP, [800, 0]), 0).calls).toEqual([]);
    });

    it('translates shake, move, follow and zoom', () => {
        const state = controlled();

        expect(applyCinematicOperation(state, op(CINEMATIC_OP.SHAKE, [1500, 6]), 0).calls).toEqual([{ kind: 'shake', strength: 6, durationMs: 1500 }]);
        expect(applyCinematicOperation(state, op(CINEMATIC_OP.MOVE, [20, 2, 3500, 4000, 500]), 0).calls).toEqual([
            { kind: 'move', durationMs: 100, easing: 2, x: 3.5, y: 4, z: 0.5, targetCategory: -1, targetId: -1 }
        ]);
        expect(applyCinematicOperation(state, op(CINEMATIC_OP.FOLLOW, [100, 3]), 0).calls).toEqual([{ kind: 'follow', category: 100, objectId: 3 }]);
        expect(applyCinematicOperation(state, op(CINEMATIC_OP.ZOOM, [400, 5000]), 0).calls).toEqual([{ kind: 'zoom', scale: 16, durationMs: 400 }]);
        expect(applyCinematicOperation(state, op(CINEMATIC_OP.ZOOM, [0, 10]), 0).calls).toEqual([{ kind: 'zoom', scale: 0.5, durationMs: 0 }]);
    });

    it('applies operations in order: control then speech', () => {
        const result = applyCinematicOperations(INITIAL_CINEMATIC_STATE, [CONTROL, op(CINEMATIC_OP.SPEECH, [100, 4, 0, 0, -1, 9, 0], 'Hello')], 0);

        expect(result.state.speeches).toHaveLength(1);
        expect(result.state.speeches[0]).toMatchObject({ key: '100:4', speechId: 9, text: 'Hello' });
    });

    it('stops: releases control, clears speeches without completions, keeps effects that need no control', () => {
        let state = controlled();

        state = applyCinematicOperations(
            state,
            [op(CINEMATIC_OP.FX, [2, 0, 100]), op(CINEMATIC_OP.FX, [1, 0, 100]), op(CINEMATIC_OP.SPEECH, [100, 1, 0, 0, -1, 3, 0], 'a')],
            0
        ).state;

        const result = applyCinematicOperation(state, op(CINEMATIC_OP.STOP, [900, 0]), 10);

        expect(result.calls).toEqual([{ kind: 'stop', zoomBackMs: 900 }]);
        expect(result.completions).toEqual([]);
        expect(result.state.controlled).toBe(false);
        expect(result.state.speeches).toEqual([]);
        expect(result.state.fx.map((fx) => fx.type)).toEqual([1]);
        expect(result.state.fx[0].fadeOut).toBeNull();
    });

    it('stop with param 1 fades the remaining effects and the darkness', () => {
        let state = controlled();

        state = applyCinematicOperations(state, [op(CINEMATIC_OP.FX, [1, 0, 100]), op(CINEMATIC_OP.DARKNESS, [0, 80, 3, 0, 0, 0, 100, 4])], 0).state;

        const next = applyCinematicOperation(state, op(CINEMATIC_OP.STOP, [0, 1]), 5000).state;

        expect(next.fx[0].fadeOut).toEqual({ at: 5000, ms: 1000, from: 1 });
        expect(next.darkness?.disabling).toBe(true);
        expect(cinematicDarknessFrame(next.darkness!, 5200).done).toBe(true);
    });
});

describe('cinematic fx', () => {
    it('only lets dizziness, flash and blur run on a controlled camera', () => {
        expect(applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.FX, [2, 0, 50]), 0).state.fx).toEqual([]);
        expect(applyCinematicOperation(controlled(), op(CINEMATIC_OP.FX, [2, 0, 50]), 0).state.fx).toHaveLength(1);
    });

    it('lets a timed fx end and a staying one last', () => {
        const state = applyCinematicOperations(INITIAL_CINEMATIC_STATE, [op(CINEMATIC_OP.FX, [0, 1000, 100]), op(CINEMATIC_OP.FX, [1, 0, 40])], 0).state;

        expect(liveCinematicFx(state.fx, 500).map((fx) => fx.type)).toEqual([0, 1]);
        expect(liveCinematicFx(state.fx, 1000).map((fx) => fx.type)).toEqual([1]);
        expect(cinematicFxLevel(state.fx[1], 60_000)).toBeCloseTo(0.4);
    });

    it('fades with strength 0 and clears with type 8', () => {
        const state = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.FX, [1, 0, 100]), 0).state;
        const faded = applyCinematicOperation(state, op(CINEMATIC_OP.FX, [1, 0, 0]), 1000).state;

        expect(faded.fx[0].fadeOut?.ms).toBe(200);
        expect(cinematicFxLevel(faded.fx[0], 1200)).toBeNull();

        const cleared = applyCinematicOperation(state, op(CINEMATIC_OP.FX, [8, 3000]), 1000).state;

        expect(cleared.fx[0].fadeOut?.ms).toBe(3000);
    });

    it('shakes the room with a shock as strongly as it shows, controlled or not', () => {
        const { state, calls } = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.FX, [5, 2000, 50, 1]), 0);
        const still = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.FX, [5, 2000, 50, 0]), 0).state;

        expect(calls).toEqual([]);
        expect(cinematicFxShake(state.fx[0], 200).x).toBeCloseTo(Math.sin(200 * 0.13) * 6);
        expect(cinematicFxShake(state.fx[0], 200).y).toBeCloseTo(Math.sin(200 * 0.17) * 6);
        expect(cinematicFxShake(state.fx[0], 1100).x).toBeCloseTo(Math.sin(1100 * 0.13) * 1.5);
        expect(cinematicFxShake(state.fx[0], 2000)).toEqual({ x: 0, y: 0 });
        expect(cinematicFxShake(still.fx[0], 200)).toEqual({ x: 0, y: 0 });
    });

    it('goes on from where it was when the same fx comes again, and keeps its rhythm', () => {
        const first = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.FX, [1, 0, 40]), 0).state;
        const second = applyCinematicOperation(first, op(CINEMATIC_OP.FX, [1, 0, 100]), 5000).state;

        expect(second.fx).toHaveLength(1);
        expect(second.fx[0].bornAt).toBe(0);
        expect(cinematicFxLevel(second.fx[0], 5000)).toBeCloseTo(0.4);
        expect(cinematicFxLevel(second.fx[0], 5100)).toBeCloseTo(0.7);
        expect(cinematicFxLevel(second.fx[0], 5200)).toBeCloseTo(1);
    });

    it('fades a timed fx out over the asked time, past its own end', () => {
        const heal = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.FX, [4, 1000, 100]), 0).state;
        const faded = applyCinematicOperation(heal, op(CINEMATIC_OP.FX, [4, 2000, 0]), 500).state;

        expect(cinematicFxLevel(faded.fx[0], 1500)).toBeCloseTo(0.5);
        expect(cinematicFxLevel(faded.fx[0], 2500)).toBeNull();
    });
});

describe('cinematic darkness', () => {
    it('tweens opacity and radius from the current frame', () => {
        const on = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.DARKNESS, [0, 100, 4, 1, 2, 1, 100, 2]), 0).state;

        expect(on.darkness).toMatchObject({ opacity: 1, fromOpacity: 0, radius: 4, shape: 1, edge: 2, transitionMs: 1000, targetCategory: 100, targetId: 2 });
        expect(cinematicDarknessFrame(on.darkness!, 500).opacity).toBeCloseTo(0.5);

        const off = applyCinematicOperation(on, op(CINEMATIC_OP.DARKNESS, [1, 0, 0, 0, 0, 0]), 1000).state;

        expect(off.darkness).toMatchObject({ opacity: 0, fromOpacity: 1, disabling: true, transitionMs: 200 });
    });

    it('leaves the whole room dark when the spot target leaves', () => {
        const on = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.DARKNESS, [0, 100, 4, 0, 0, 0, 100, 2]), 0).state;

        expect(cinematicObjectRemoved(on, 100, 2).state.darkness?.targetId).toBe(-1);
        expect(cinematicObjectRemoved(on, 10, 2).state).toBe(on);
    });
});

describe('cinematic speech', () => {
    const speech = (state: ICinematicState, params: number[], text = 'Hello') => applyCinematicOperation(state, op(CINEMATIC_OP.SPEECH, params, text), 0);

    it('replaces the bubble of the same speaker silently', () => {
        const first = speech(controlled(), [100, 1, 0, 0, -1, 10, 0]);
        const second = speech(first.state, [100, 1, 0, 0, -1, 11, 1], 'Again');

        expect(second.completions).toEqual([]);
        expect(second.state.speeches).toHaveLength(1);
        expect(second.state.speeches[0]).toMatchObject({ speechId: 11, rightSide: true, text: 'Again' });
        expect(second.state.speeches[0].generation).toBeGreaterThan(first.state.speeches[0].generation);
    });

    it('cancels a speech whose speaker is missing', () => {
        const result = applyCinematicOperation(controlled(), op(CINEMATIC_OP.SPEECH, [100, 1, 0, 0, -1, 10, 0], 'x'), 0, () => false);

        expect(result.completions).toEqual([{ speechId: 10, result: CINEMATIC_SPEECH_RESULT.CANCEL }]);
        expect(result.state.speeches).toEqual([]);
    });

    it('closes on 86 without a completion', () => {
        const state = speech(controlled(), [100, 1, 0, 0, -1, 10, 0]).state;
        const result = applyCinematicOperation(state, op(CINEMATIC_OP.CLOSE_SPEECH, [100, 1]), 0);

        expect(result.completions).toEqual([]);
        expect(result.state.speeches).toEqual([]);
    });

    it('cancels the bubble of a speaker that leaves', () => {
        const state = speech(controlled(), [10, 7, 0, 0, -1, 12, 0]).state;
        const result = cinematicObjectRemoved(state, 10, 7);

        expect(result.completions).toEqual([{ speechId: 12, result: CINEMATIC_SPEECH_RESULT.CANCEL }]);
        expect(result.state.speeches).toEqual([]);
    });

    it('reveals 30 ms a character after the fade, then shows Next and times out', () => {
        const bubble = { reveal: true, text: 'abcd', autoCloseMs: 1000, nextAfterMs: 200 };

        expect(cinematicSpeechStatus(bubble, 100)).toEqual({ revealed: 0, nextVisible: false, timedOut: false });
        expect(cinematicSpeechStatus(bubble, 160 + 60).revealed).toBe(2);
        expect(cinematicSpeechStatus(bubble, 160 + 120 + 199).nextVisible).toBe(false);
        expect(cinematicSpeechStatus(bubble, 160 + 120 + 200).nextVisible).toBe(true);
        expect(cinematicSpeechStatus(bubble, 160 + 120 + 1000).timedOut).toBe(true);
        expect(cinematicSpeechStatus({ ...bubble, autoCloseMs: 0, nextAfterMs: -1 }, 99_999)).toEqual({ revealed: 4, nextVisible: false, timedOut: false });
    });

    it('never cuts a surrogate pair', () => {
        expect(cinematicSpeechStatus({ reveal: true, text: 'a\u{1F600}b', autoCloseMs: 0, nextAfterMs: -1 }, 160 + 60).revealed).toBe(1);
    });

    it('sizes the bubble by its text', () => {
        expect(cinematicSpeechLayout('short')).toEqual({ width: 420, fontSize: 20 });
        expect(cinematicSpeechLayout('x'.repeat(200))).toEqual({ width: 560, fontSize: 16 });
        expect(cinematicSpeechLayout('x'.repeat(400))).toEqual({ width: 560, fontSize: 14 });
    });

    it('places a bubble above its speaker, else below, never over another', () => {
        const area = { left: 0, top: 100, width: 1000, height: 600 };
        const above = placeCinematicBubble({ left: 400, top: 400, width: 40, height: 80 }, { width: 200, height: 100 }, area, []);

        expect(above).toEqual({ left: 320, top: 292, width: 200, height: 100 });

        const below = placeCinematicBubble({ left: 400, top: 400, width: 40, height: 80 }, { width: 200, height: 100 }, area, [above]);

        expect(below.top).toBe(488);
    });
});

describe('cinematic restrictions', () => {
    it('allows skipping when the box does, or for a writer outside play test', () => {
        expect(isCinematicSkipAllowed(false, true, true, false)).toBe(false);
        expect(isCinematicSkipAllowed(true, true, false, true)).toBe(true);
        expect(isCinematicSkipAllowed(true, false, true, false)).toBe(true);
        expect(isCinematicSkipAllowed(true, false, true, true)).toBe(false);
        expect(isCinematicSkipAllowed(true, false, false, false)).toBe(false);
    });

    it('hides chat and room speech unless op 76 kept them', () => {
        const none = controlled();

        expect(isCinematicChatHidden(INITIAL_CINEMATIC_STATE)).toBe(false);
        expect(isCinematicChatHidden(none)).toBe(false);
        expect(isCinematicRoomSpeechHidden(none)).toBe(false);

        const strict = applyCinematicOperation(INITIAL_CINEMATIC_STATE, op(CINEMATIC_OP.CONTROL, [0, 1, 0, 0, 0, 0, 0, 0, 0, 0]), 0).state;

        expect(isCinematicChatHidden(strict)).toBe(true);
        expect(isCinematicRoomSpeechHidden(strict)).toBe(true);
    });
});
