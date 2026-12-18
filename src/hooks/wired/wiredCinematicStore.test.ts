import { beforeEach, describe, expect, it } from 'vitest';
import { CINEMATIC_OP, CINEMATIC_SPEECH_RESULT } from '../../api/wired/WiredCinematic';
import {
    isCinematicWalkBlocked,
    selectCinematicChatHidden,
    selectCinematicControlled,
    selectCinematicRoomSpeechHidden,
    useWiredCinematicStore
} from './wiredCinematicStore';

const CONTROL = { code: CINEMATIC_OP.CONTROL, params: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], text: '' };
const speech = (id: number, speechId: number, text = 'Hi') => ({ code: CINEMATIC_OP.SPEECH, params: [100, id, 0, 0, -1, speechId, 0], text });

const store = () => useWiredCinematicStore.getState();

describe('wiredCinematicStore', () => {
    beforeEach(() => store().reset());

    it('applies operations when the view is ready and exposes the restrictions', () => {
        const result = store().receive(5, [CONTROL], true, 0);

        expect(result?.calls.map((call) => call.kind)).toEqual(['control', 'permissions']);
        expect(selectCinematicControlled(store())).toBe(true);
        expect(selectCinematicChatHidden(store())).toBe(true);
        expect(selectCinematicRoomSpeechHidden(store())).toBe(true);
        expect(isCinematicWalkBlocked(store())).toBe(true);
    });

    it('queues operations until the view exists, then flushes them in order', () => {
        expect(store().receive(5, [CONTROL], false, 0)).toBeNull();
        expect(store().receive(5, [speech(1, 9)], true, 0)).toBeNull();
        expect(store().queue).toHaveLength(2);
        expect(store().controlled).toBe(false);

        const result = store().flush(10);

        expect(result?.calls.map((call) => call.kind)).toEqual(['control', 'permissions']);
        expect(store().queue).toEqual([]);
        expect(store().speeches.map((entry) => entry.speechId)).toEqual([9]);
        expect(store().flush(20)).toBeNull();
    });

    it('starts over for another room', () => {
        store().receive(5, [CONTROL], true, 0);
        store().receive(6, [], true, 0);

        expect(store().roomId).toBe(6);
        expect(store().controlled).toBe(false);
    });

    it('completes a bubble once, and never a replaced one', () => {
        store().receive(5, [CONTROL, speech(1, 9)], true, 0);

        const first = store().speeches[0];

        store().receive(5, [speech(1, 10, 'Again')], true, 0);

        expect(store().completeSpeech(first.key, first.generation)).toBeNull();

        const current = store().speeches[0];

        expect(store().completeSpeech(current.key, current.generation)).toBe(10);
        expect(store().completeSpeech(current.key, current.generation)).toBeNull();
    });

    it('cancels the bubble of a removed speaker and leaves the rest alone', () => {
        store().receive(5, [CONTROL, speech(1, 9), speech(2, 11)], true, 0);

        const before = store().speeches;

        expect(store().objectRemoved(10, 1).completions).toEqual([]);
        expect(store().speeches).toBe(before);
        expect(store().objectRemoved(100, 2).completions).toEqual([{ speechId: 11, result: CINEMATIC_SPEECH_RESULT.CANCEL }]);
        expect(store().speeches.map((entry) => entry.speechId)).toEqual([9]);
    });

    it('prunes finished fx and darkness', () => {
        store().receive(
            5,
            [
                { code: CINEMATIC_OP.FX, params: [0, 1000, 100], text: '' },
                { code: CINEMATIC_OP.DARKNESS, params: [0, 50, 3, 0, 0, 0, -1, -1], text: '' }
            ],
            true,
            0
        );
        store().receive(5, [{ code: CINEMATIC_OP.DARKNESS, params: [1, 0, 0, 0, 0, 0], text: '' }], true, 500);

        store().prune(600);
        expect(store().fx).toHaveLength(1);
        expect(store().darkness).not.toBeNull();

        store().prune(1000);
        expect(store().fx).toEqual([]);
        expect(store().darkness).toBeNull();
    });
});
