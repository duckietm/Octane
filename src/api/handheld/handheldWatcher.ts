import { useHandheldStore } from '../../state/handheldStore';
import { GetConfigurationValue } from '../octane/GetConfigurationValue';
import { type HandheldForce, type HandheldLayout, isMobileUserAgent, parseHandheldForce, resolveHandheldLayout, resolveKeyboardInset } from './handheldLayout';

/** `?handheld=on|off|auto` sets (or clears) a choice that this browser then remembers. */
export const HANDHELD_QUERY_PARAM = 'handheld';
export const HANDHELD_FORCE_STORAGE_KEY = 'octane.handheld.force';
export const HANDHELD_CONFIG_KEY = 'ui.handheld.enabled';
/** Frosted (backdrop-blurred) glass on the phone HUD, drawers and panels; off by default, it costs GPU time every room frame. */
export const HANDHELD_GLASS_BLUR_CONFIG_KEY = 'ui.handheld.glass.blur';

/** The attribute on <html> the handheld stylesheet keys on: `portrait` / `landscape`, absent on desktop. */
export const HANDHELD_ROOT_ATTRIBUTE = 'data-handheld';
export const HANDHELD_KEYBOARD_ATTRIBUTE = 'data-handheld-keyboard';
export const HANDHELD_KEYBOARD_PROPERTY = '--octane-keyboard-inset';
/** `blur` on <html> while the phone layout is on and ui.handheld.glass.blur asks for the frosted glass (HandheldTokens.css). */
export const HANDHELD_GLASS_ATTRIBUTE = 'data-handheld-glass';

/** The element the room chat input is mounted in (ToolbarView draws it, ChatInputView fills it). */
export const HANDHELD_CHAT_HOST_ID = 'toolbar-chat-input-container';

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'number', 'password', '']);

let stopWatching: (() => void) | null = null;

const readForce = (): HandheldForce => {
    try {
        const fromQuery = parseHandheldForce(new URLSearchParams(window.location.search).get(HANDHELD_QUERY_PARAM));

        if (fromQuery === 'auto') {
            window.localStorage.removeItem(HANDHELD_FORCE_STORAGE_KEY);
            return null;
        }

        if (fromQuery) {
            window.localStorage.setItem(HANDHELD_FORCE_STORAGE_KEY, fromQuery);
            return fromQuery;
        }

        const stored = parseHandheldForce(window.localStorage.getItem(HANDHELD_FORCE_STORAGE_KEY));

        return stored === 'on' || stored === 'off' ? stored : null;
    } catch {
        return null;
    }
};

const readEnabled = (): boolean => {
    try {
        return GetConfigurationValue<boolean>(HANDHELD_CONFIG_KEY, true) !== false;
    } catch {
        return true;
    }
};

const readGlassBlur = (): boolean => {
    try {
        return GetConfigurationValue<boolean>(HANDHELD_GLASS_BLUR_CONFIG_KEY, false) === true;
    } catch {
        return false;
    }
};

const matches = (query: string): boolean => {
    try {
        return !!window.matchMedia?.(query).matches;
    } catch {
        return false;
    }
};

const readMobileUserAgent = (): boolean => {
    try {
        const hint = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile;

        return isMobileUserAgent(navigator.userAgent, hint);
    } catch {
        return false;
    }
};

export const isTextFieldFocused = (element: Element | null = document.activeElement): boolean => {
    if (!element) return false;
    if (element instanceof HTMLTextAreaElement) return true;
    if (element instanceof HTMLInputElement) return TEXT_INPUT_TYPES.has(element.type);

    return element instanceof HTMLElement && element.isContentEditable;
};

/** Writes the layout onto <html>, so the stylesheet switches with no React render in between. */
export const applyHandheldRootAttributes = (root: HTMLElement, layout: HandheldLayout, glassBlur = false): void => {
    if (layout.active) root.setAttribute(HANDHELD_ROOT_ATTRIBUTE, layout.orientation);
    else root.removeAttribute(HANDHELD_ROOT_ATTRIBUTE);

    if (layout.active && glassBlur) root.setAttribute(HANDHELD_GLASS_ATTRIBUTE, 'blur');
    else root.removeAttribute(HANDHELD_GLASS_ATTRIBUTE);
};

/**
 * iOS Safari moves the page up to show a field the keyboard would cover, and does not always move it back. The chat
 * composer is lifted above the keyboard by the stylesheet, so under it the page returns to its place, as it does once
 * no field has the focus. Any other field keeps the move: it may be what keeps that field in sight.
 */
const takeBackPagePan = (viewport: VisualViewport): void => {
    if (viewport.offsetTop <= 0 && window.scrollY <= 0) return;
    if (isTextFieldFocused() && !document.activeElement?.closest(`#${HANDHELD_CHAT_HOST_ID}`)) return;

    window.scrollTo(0, 0);
};

const applyKeyboard = (root: HTMLElement, inset: number): void => {
    root.style.setProperty(HANDHELD_KEYBOARD_PROPERTY, `${inset}px`);

    if (inset > 0) root.setAttribute(HANDHELD_KEYBOARD_ATTRIBUTE, 'open');
    else root.removeAttribute(HANDHELD_KEYBOARD_ATTRIBUTE);
};

/**
 * Measures the device, keeps the handheld store and the <html> attributes up to date, and follows
 * rotation, resizes, a mouse being attached and the on-screen keyboard. Safe to call more than once.
 * Returns the function that stops it (tests use it).
 */
export const startHandheldWatcher = (): (() => void) => {
    if (stopWatching) return stopWatching;
    if (typeof window === 'undefined' || typeof document === 'undefined')
        return () => {
            // Nothing was subscribed, so there is nothing to undo.
        };

    const root = document.documentElement;
    const enabled = readEnabled();
    const forced = readForce();
    const glassBlur = readGlassBlur();
    const store = useHandheldStore.getState();

    const measureLayout = () => {
        const layout = resolveHandheldLayout({
            width: window.innerWidth,
            height: window.innerHeight,
            coarsePointer: matches('(pointer: coarse)'),
            finePointerAttached: matches('(any-pointer: fine)'),
            mobileUserAgent: readMobileUserAgent(),
            enabled,
            forced
        });

        store.setLayout(layout);
        applyHandheldRootAttributes(root, layout, glassBlur);

        return layout;
    };

    const measureKeyboard = () => {
        const viewport = window.visualViewport;
        const active = useHandheldStore.getState().layout.active;

        // Before measuring: a pan about as tall as the keyboard would read as a closed keyboard.
        if (active && viewport) takeBackPagePan(viewport);

        const inset =
            active && viewport
                ? resolveKeyboardInset({
                      layoutHeight: window.innerHeight,
                      visualHeight: viewport.height,
                      visualOffsetTop: viewport.offsetTop,
                      textFieldFocused: isTextFieldFocused()
                  })
                : 0;

        store.setKeyboardInset(inset);
        applyKeyboard(root, inset);
    };

    const update = () => {
        measureLayout();
        measureKeyboard();
    };

    // The keyboard opens a moment after the focus moves; the viewport resize event follows it.
    const onFocusChange = () => window.setTimeout(measureKeyboard, 0);

    // iOS Safari zooms the whole page on a pinch even with the viewport locked; the room pinches on its own.
    const onGesture = (event: Event) => {
        if (useHandheldStore.getState().layout.active) event.preventDefault();
    };

    const mediaQueries = ['(pointer: coarse)', '(any-pointer: fine)'].map((query) => {
        try {
            return window.matchMedia?.(query) ?? null;
        } catch {
            return null;
        }
    });

    update();

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.addEventListener('scroll', measureKeyboard);
    window.visualViewport?.addEventListener('resize', measureKeyboard);
    window.visualViewport?.addEventListener('scroll', measureKeyboard);
    document.addEventListener('focusin', onFocusChange);
    document.addEventListener('focusout', onFocusChange);
    document.addEventListener('gesturestart', onGesture, { passive: false });
    for (const query of mediaQueries) query?.addEventListener?.('change', update);

    stopWatching = () => {
        window.removeEventListener('resize', update);
        window.removeEventListener('orientationchange', update);
        window.removeEventListener('scroll', measureKeyboard);
        window.visualViewport?.removeEventListener('resize', measureKeyboard);
        window.visualViewport?.removeEventListener('scroll', measureKeyboard);
        document.removeEventListener('focusin', onFocusChange);
        document.removeEventListener('focusout', onFocusChange);
        document.removeEventListener('gesturestart', onGesture);
        for (const query of mediaQueries) query?.removeEventListener?.('change', update);

        stopWatching = null;
    };

    return stopWatching;
};
