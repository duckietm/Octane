import { describe, expect, it } from 'vitest';
import {
    buildWiredUIKeyboardModel,
    isWiredUIEditorKeySelected,
    normalizeWiredUIKeyboardLayout,
    resolveWiredUIKeyPress,
    sanitizeWiredUIEditorKeys,
    toggleWiredUIEditorKey,
    WIRED_UI_KEY,
    WIRED_UI_KEYBOARD_LAYOUT,
    WIRED_UI_SUPPORTED_KEYS,
    wiredUIKeyForLayout,
    wiredUIKeyInputName,
    wiredUIWasdForArrow
} from './WiredUIKeyboard';

const ARROWS = [WIRED_UI_KEY.LEFT, WIRED_UI_KEY.UP, WIRED_UI_KEY.RIGHT, WIRED_UI_KEY.DOWN];

describe('Wired UI keyboard', () => {
    it('never offers T, the chat key', () => {
        expect(WIRED_UI_SUPPORTED_KEYS.has(WIRED_UI_KEY.T)).toBe(false);
        expect(WIRED_UI_SUPPORTED_KEYS.has(WIRED_UI_KEY.SPACE)).toBe(true);
        expect(wiredUIKeyInputName(WIRED_UI_KEY.T)).toBeNull();
    });

    it('names inputs as AIR does', () => {
        expect(wiredUIKeyInputName(65)).toBe('key_a');
        expect(wiredUIKeyInputName(49)).toBe('key_1');
        expect(wiredUIKeyInputName(WIRED_UI_KEY.ENTER)).toBe('key_enter');
        expect(wiredUIKeyInputName(WIRED_UI_KEY.SPACE)).toBe('key_space');
        expect(wiredUIKeyInputName(WIRED_UI_KEY.DOWN)).toBe('key_down');
        expect(wiredUIKeyInputName(186)).toBeNull();
    });

    it('normalizes the layout preference', () => {
        expect(normalizeWiredUIKeyboardLayout(1)).toBe(WIRED_UI_KEYBOARD_LAYOUT.AZERTY);
        expect(normalizeWiredUIKeyboardLayout('2')).toBe(WIRED_UI_KEYBOARD_LAYOUT.QWERTZ);
        expect(normalizeWiredUIKeyboardLayout('x')).toBe(WIRED_UI_KEYBOARD_LAYOUT.QWERTY);
        expect(normalizeWiredUIKeyboardLayout(9)).toBe(WIRED_UI_KEYBOARD_LAYOUT.QWERTY);
    });

    it('swaps W/Z and A/Q on AZERTY only', () => {
        expect(wiredUIKeyForLayout(WIRED_UI_KEY.Z, WIRED_UI_KEYBOARD_LAYOUT.AZERTY)).toBe(WIRED_UI_KEY.W);
        expect(wiredUIKeyForLayout(WIRED_UI_KEY.Q, WIRED_UI_KEYBOARD_LAYOUT.AZERTY)).toBe(WIRED_UI_KEY.A);
        expect(wiredUIKeyForLayout(WIRED_UI_KEY.W, WIRED_UI_KEYBOARD_LAYOUT.AZERTY)).toBe(WIRED_UI_KEY.Z);
        expect(wiredUIKeyForLayout(WIRED_UI_KEY.Z, WIRED_UI_KEYBOARD_LAYOUT.QWERTZ)).toBe(WIRED_UI_KEY.Z);
        expect(wiredUIKeyForLayout(WIRED_UI_KEY.Z, WIRED_UI_KEYBOARD_LAYOUT.QWERTY)).toBe(WIRED_UI_KEY.Z);
    });

    it('resolves presses through the window keys, WASD and the layout', () => {
        const wasd = { keys: [...ARROWS, WIRED_UI_KEY.SPACE], bindWasd: true };

        expect(resolveWiredUIKeyPress(WIRED_UI_KEY.W, wasd, WIRED_UI_KEYBOARD_LAYOUT.QWERTY)).toBe(WIRED_UI_KEY.UP);
        expect(resolveWiredUIKeyPress(WIRED_UI_KEY.Z, wasd, WIRED_UI_KEYBOARD_LAYOUT.AZERTY)).toBe(WIRED_UI_KEY.UP);
        expect(resolveWiredUIKeyPress(WIRED_UI_KEY.Q, wasd, WIRED_UI_KEYBOARD_LAYOUT.AZERTY)).toBe(WIRED_UI_KEY.LEFT);
        expect(resolveWiredUIKeyPress(WIRED_UI_KEY.Z, wasd, WIRED_UI_KEYBOARD_LAYOUT.QWERTY)).toBeNull();
        expect(resolveWiredUIKeyPress(WIRED_UI_KEY.SPACE, wasd, WIRED_UI_KEYBOARD_LAYOUT.QWERTY)).toBe(WIRED_UI_KEY.SPACE);
        expect(resolveWiredUIKeyPress(WIRED_UI_KEY.T, wasd, WIRED_UI_KEYBOARD_LAYOUT.QWERTY)).toBeNull();
        // Without the binding W is a letter of its own, and only counts when selected.
        expect(resolveWiredUIKeyPress(WIRED_UI_KEY.W, { keys: ARROWS, bindWasd: false }, WIRED_UI_KEYBOARD_LAYOUT.QWERTY)).toBeNull();
        expect(resolveWiredUIKeyPress(WIRED_UI_KEY.W, { keys: [WIRED_UI_KEY.W], bindWasd: false }, WIRED_UI_KEYBOARD_LAYOUT.AZERTY)).toBe(WIRED_UI_KEY.W);
        // Numpad digits count as digits.
        expect(resolveWiredUIKeyPress(97, { keys: [49], bindWasd: false }, WIRED_UI_KEYBOARD_LAYOUT.QWERTY)).toBe(49);
    });

    it('lays out only the selected keys, six a row', () => {
        const model = buildWiredUIKeyboardModel({ keys: [49, 50, 65, 66, 67, 68, 69, 70, 71, WIRED_UI_KEY.UP, WIRED_UI_KEY.ENTER], bindWasd: true });

        expect(model.digitRows).toEqual([[49, 50]]);
        // Keyboard table order (QWERTY rows); A and D follow the arrows with bindWasd, so they are not letters here.
        expect(model.letterRows).toEqual([[69, 70, 71, 67, 66]]);
        expect(model.arrows?.map((arrow) => arrow.enabled)).toEqual([true, false, false, false]);
        expect(model.wasd?.find((key) => key.code === WIRED_UI_KEY.W)?.enabled).toBe(true);
        expect(model.wasd?.find((key) => key.code === WIRED_UI_KEY.S)?.enabled).toBe(false);
        expect(model.enter).toBe(true);
        expect(model.space).toBe(false);
        expect(buildWiredUIKeyboardModel({ keys: [WIRED_UI_KEY.SPACE], bindWasd: true }).arrows).toBeNull();
    });

    it('toggles editor keys with T locked and WASD following the arrows', () => {
        expect(toggleWiredUIEditorKey([], WIRED_UI_KEY.T, false)).toEqual([]);
        expect(toggleWiredUIEditorKey([], WIRED_UI_KEY.W, true)).toEqual([]);
        expect(toggleWiredUIEditorKey([], WIRED_UI_KEY.W, false)).toEqual([WIRED_UI_KEY.W]);
        expect(toggleWiredUIEditorKey([WIRED_UI_KEY.UP], WIRED_UI_KEY.UP, true)).toEqual([]);
        expect(isWiredUIEditorKeySelected([WIRED_UI_KEY.UP], WIRED_UI_KEY.W, true)).toBe(true);
        expect(isWiredUIEditorKeySelected([WIRED_UI_KEY.UP], WIRED_UI_KEY.W, false)).toBe(false);
        expect(sanitizeWiredUIEditorKeys([WIRED_UI_KEY.T, WIRED_UI_KEY.W, WIRED_UI_KEY.UP, WIRED_UI_KEY.UP, 999], true)).toEqual([WIRED_UI_KEY.UP]);
        expect(sanitizeWiredUIEditorKeys([WIRED_UI_KEY.W], false)).toEqual([WIRED_UI_KEY.W]);
        expect(wiredUIWasdForArrow(WIRED_UI_KEY.LEFT)).toBe(WIRED_UI_KEY.A);
    });
});
