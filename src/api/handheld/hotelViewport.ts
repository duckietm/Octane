import { isHandheldActive } from '../../state/handheldStore';
import { isKeyboardCovering } from './handheldLayout';
import { isTextFieldFocused } from './handheldWatcher';

/**
 * The size the hotel and its room canvas are drawn at. On a phone the on-screen keyboard must not shrink them (the
 * room would resize on every focus): the chat is lifted above the keyboard by the handheld stylesheet instead.
 */
export const getHotelViewportSize = (): { width: number; height: number } => {
    const viewport = window.visualViewport;
    const width = viewport?.width ?? window.innerWidth;
    const visualHeight = viewport?.height ?? window.innerHeight;
    const keyboardOpen = isHandheldActive() && isTextFieldFocused() && isKeyboardCovering(window.innerHeight, visualHeight);

    return {
        width: Math.max(1, Math.floor(width)),
        height: Math.max(1, Math.floor(keyboardOpen ? window.innerHeight : visualHeight))
    };
};
