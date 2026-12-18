import { describe, expect, it } from 'vitest';
import {
    cinematicZoomText,
    clampCinematicSpeechText,
    parseCinematicZoomText,
    readWiredCinematicControl,
    readWiredCinematicDarkness,
    readWiredCinematicFx,
    readWiredCinematicMove,
    readWiredCinematicShake,
    readWiredCinematicSpeech,
    readWiredCinematicStop,
    readWiredCinematicTargetIsUser,
    readWiredCinematicZoom,
    toggleCinematicReason,
    wiredCinematicFxCanStay,
    wiredCinematicFxNeedsControl,
    writeWiredCinematicControl,
    writeWiredCinematicDarkness,
    writeWiredCinematicFx,
    writeWiredCinematicMove,
    writeWiredCinematicShake,
    writeWiredCinematicSpeech,
    writeWiredCinematicStop,
    writeWiredCinematicTargetIsUser,
    writeWiredCinematicZoom
} from './WiredCinematicBoxes';

describe('cinematic box params', () => {
    it('76 control: defaults, round trip and the chat bar under keep speech', () => {
        expect(writeWiredCinematicControl(readWiredCinematicControl([]))).toEqual([0, 0, 0, 200, 800, 0, 0, 0, 0, 0]);

        const stored = [1, 1, 1, 350, 1200, 1, 1, 1, 1, 1];

        expect(writeWiredCinematicControl(readWiredCinematicControl(stored))).toEqual(stored);
        expect(readWiredCinematicControl([0, 1, 0, 0, 0, 0, 0, 0, 0, 0]).allowChat).toBe(false);
        expect(writeWiredCinematicControl({ ...readWiredCinematicControl([]), allowChat: true })[1]).toBe(0);
        expect(writeWiredCinematicControl({ ...readWiredCinematicControl([]), initialZoom: 5000, zoomDuration: -5 }).slice(3, 5)).toEqual([1600, 0]);
    });

    it('shows the zoom with precision 2', () => {
        expect(cinematicZoomText(250)).toBe('2.5');
        expect(parseCinematicZoomText('0,5')).toBe(50);
        expect(parseCinematicZoomText('')).toBe(200);
    });

    it('70 stop', () => {
        expect(writeWiredCinematicStop(readWiredCinematicStop([]))).toEqual([800, 0]);
        expect(writeWiredCinematicStop(readWiredCinematicStop([30000, 1]))).toEqual([20000, 1]);
    });

    it('71 shake clamps the strength to 1-20', () => {
        expect(writeWiredCinematicShake(readWiredCinematicShake([]))).toEqual([1000, 8]);
        expect(readWiredCinematicShake([500, 99]).strength).toBe(20);
        expect(writeWiredCinematicShake({ duration: 70000, strength: 0 })).toEqual([60000, 1]);
    });

    it('72 move: easing 0 reads as 1, duration at least 100', () => {
        expect(readWiredCinematicMove([20, 0, 1])).toEqual({ duration: 100, easing: 1, targetIsUser: true });
        expect(writeWiredCinematicMove({ duration: 900, easing: 4, targetIsUser: false })).toEqual([900, 4, 0]);
    });

    it('73 / 86: the target is users', () => {
        expect(readWiredCinematicTargetIsUser([1])).toBe(true);
        expect(readWiredCinematicTargetIsUser(null)).toBe(false);
        expect(writeWiredCinematicTargetIsUser(true)).toEqual([1]);
    });

    it('74 zoom', () => {
        expect(writeWiredCinematicZoom(readWiredCinematicZoom([]))).toEqual([800, 200]);
        expect(writeWiredCinematicZoom(readWiredCinematicZoom([100, 10]))).toEqual([100, 50]);
    });

    it('75 fx: stay active only for poison, dizziness, low health and blur', () => {
        expect(readWiredCinematicFx([]).type).toBe(0);
        expect(readWiredCinematicFx([7]).type).toBe(0);
        expect(readWiredCinematicFx([1, 0, 30])).toMatchObject({ type: 1, stayActive: true, duration: 1000, strength: 30 });
        expect(readWiredCinematicFx([0, 0, 30]).stayActive).toBe(false);
        expect(writeWiredCinematicFx({ type: 9, stayActive: true, duration: 5000, strength: 70, shake: false })).toEqual([9, 0, 70, 0]);
        expect(writeWiredCinematicFx({ type: 3, stayActive: true, duration: 500, strength: 150, shake: false })).toEqual([3, 1000, 100, 0]);
        expect(writeWiredCinematicFx({ type: 5, stayActive: false, duration: 2000, strength: 50, shake: true })).toEqual([5, 2000, 50, 1]);
        expect([0, 1, 2, 3, 4, 5, 6, 8, 9].filter(wiredCinematicFxCanStay)).toEqual([1, 2, 6, 9]);
        expect([0, 1, 2, 3, 4, 5, 6, 8, 9].filter(wiredCinematicFxNeedsControl)).toEqual([2, 3, 9]);
    });

    it('79 darkness round trip and limits', () => {
        const stored = [0, 1, 40, -10, 0, 5, 0, 2, 1, 1, 1];

        expect(writeWiredCinematicDarkness(readWiredCinematicDarkness(stored))).toEqual(stored);
        expect(writeWiredCinematicDarkness(readWiredCinematicDarkness([]))).toEqual([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
        expect(readWiredCinematicDarkness([1, 0, 500, 0, 0, 99, 0, 9, 9, 0, 0])).toMatchObject({ action: 1, amount: 100, radius: 25, shape: 3, edge: 2 });
    });

    it('80 speech: round trip, operand option dropped for unary operators, reasons mask', () => {
        const stored = [1, 1, 5000, 1, 1, 2000, 1, 1, -7, 1, 1, 0b10101];

        expect(writeWiredCinematicSpeech(readWiredCinematicSpeech(stored))).toEqual(stored);
        expect(writeWiredCinematicSpeech(readWiredCinematicSpeech(stored), true)[7]).toBe(0);
        expect(writeWiredCinematicSpeech(readWiredCinematicSpeech([]))).toEqual([0, 0, 4000, 0, 0, 1000, 0, 0, 0, 0, 0, 0]);
        expect(readWiredCinematicSpeech([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff]).reasonMask).toBe(0x1f);
        expect(toggleCinematicReason(0, 3, true)).toBe(8);
        expect(toggleCinematicReason(0b11, 0, false)).toBe(2);
        expect(clampCinematicSpeechText('x'.repeat(500))).toHaveLength(400);
    });
});
