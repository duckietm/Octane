import { useCallback } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { LocalStorageKeys } from '../../api/utils/LocalStorageKeys';
import { normalizeWiredUIKeyboardLayout, WIRED_UI_KEYBOARD_LAYOUT, type WiredUIKeyboardLayout } from '../../api/wired/WiredUIKeyboard';
import { useLocalStorage } from '../useLocalStorage';

const useWiredUIKeyboardLayoutState = () => {
    const [stored, setStored] = useLocalStorage<number>(LocalStorageKeys.WIRED_UI_KEYBOARD_LAYOUT, WIRED_UI_KEYBOARD_LAYOUT.QWERTY);
    const layout: WiredUIKeyboardLayout = normalizeWiredUIKeyboardLayout(stored);

    const setLayout = useCallback((next: number) => setStored(normalizeWiredUIKeyboardLayout(next)), [setStored]);

    return [layout, setLayout] as const;
};

/**
 * The keyboard layout preference of the Wired UI keyboard window (AIR's account preference keyboardLayout, which Octane
 * keeps in this browser): AZERTY drives the bound arrows with Z/Q/S/D. Set in the user settings, "Other settings".
 */
export const useWiredUIKeyboardLayout = () => useSharedHook(useWiredUIKeyboardLayoutState);

registerSharedHook(useWiredUIKeyboardLayoutState);
