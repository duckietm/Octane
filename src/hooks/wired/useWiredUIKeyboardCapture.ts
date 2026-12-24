import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { isTextFieldFocused } from '../../api/handheld/handheldWatcher';
import {
    type IWiredUIKeyboardSettings,
    resolveWiredUIKeyPress,
    WIRED_UI_CHAT_KEY,
    WIRED_UI_KEY,
    WIRED_UI_REPEAT_DELAY_MS,
    WIRED_UI_REPEAT_INTERVAL_MS,
    type WiredUIKeyboardLayout,
    wiredUIKeyInputName
} from '../../api/wired/WiredUIKeyboard';

/** Lets go of the keys, for every keyboard window that has them now: only one window holds the keys at a time. */
const captureHolders = new Set<() => void>();

/** The room chat field, desktop or phone composer. */
const CHAT_INPUT_SELECTOR = '.swf-chat-input-field, .octane-handheld-composer__input';

const findChatInput = (): HTMLInputElement | null => {
    const input = document.querySelector<HTMLInputElement>(CHAT_INPUT_SELECTOR);

    if (!input || input.disabled || input.readOnly || !input.isConnected) return null;

    return input;
};

export interface WiredUIKeyboardCaptureOptions extends IWiredUIKeyboardSettings {
    visible: boolean;
    repeatTrigger: boolean;
    layout: WiredUIKeyboardLayout;
    /** Bumped on every show of the window: the window takes the keys again. */
    showCount: number;
    /** An element of the window (the whole window is its closest `[data-wired-ui-window]`): a press inside recaptures, outside releases. */
    rootRef: RefObject<HTMLElement | null>;
    /** Sends a key's input (its `key_*` name). */
    onInput: (inputName: string) => void;
}

/**
 * The key capture of the Wired UI keyboard window (AIR KeyboardWiredUIView): while the window holds the keys, every key
 * goes to it (room and chat get none); a selected key sends its input once per press, and with repeatTrigger the last
 * held key repeats after 500 ms every 100 ms. T opens the chat on its release; Enter released in the chat gives the
 * keys back. A press elsewhere or the browser losing focus lets go of the keys.
 */
export const useWiredUIKeyboardCapture = (options: WiredUIKeyboardCaptureOptions) => {
    const { visible, keys, bindWasd, repeatTrigger, layout, showCount, rootRef, onInput } = options;
    const [captured, setCaptured] = useState(false);
    const [pressed, setPressed] = useState<number[]>([]);
    const settingsRef = useRef({ keys, bindWasd, repeatTrigger, layout, onInput });
    const capturedRef = useRef(false);
    const letGoRef = useRef<(() => void) | null>(null);
    const heldRef = useRef<Set<number>>(new Set());
    const mouseHeldRef = useRef<Set<number>>(new Set());
    const lastHeldRef = useRef<number | null>(null);
    const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const chatArmedRef = useRef(false);
    const chatCleanupRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        settingsRef.current = { keys, bindWasd, repeatTrigger, layout, onInput };
    }, [keys, bindWasd, repeatTrigger, layout, onInput]);

    const stopRepeat = useCallback(() => {
        if (delayRef.current) clearTimeout(delayRef.current);
        if (intervalRef.current) clearInterval(intervalRef.current);

        delayRef.current = null;
        intervalRef.current = null;
    }, []);

    const publishPressed = useCallback(() => setPressed([...new Set([...heldRef.current, ...mouseHeldRef.current])]), []);

    const releaseAll = useCallback(() => {
        heldRef.current.clear();
        mouseHeldRef.current.clear();
        lastHeldRef.current = null;
        chatArmedRef.current = false;
        stopRepeat();
        publishPressed();
    }, [stopRepeat, publishPressed]);

    const setCapture = useCallback(
        (next: boolean) => {
            if (next) for (const letGo of [...captureHolders]) if (letGo !== letGoRef.current) letGo();

            capturedRef.current = next;
            setCaptured(next);

            letGoRef.current ??= () => setCapture(false);

            if (next) captureHolders.add(letGoRef.current);
            else captureHolders.delete(letGoRef.current);

            if (!next) releaseAll();
        },
        [releaseAll]
    );

    const send = useCallback((code: number) => {
        const inputName = wiredUIKeyInputName(code);

        if (inputName) settingsRef.current.onInput(inputName);
    }, []);

    // AIR: the last held key repeats while it stays held and the window holds the keys.
    const startRepeat = useCallback(
        (code: number) => {
            stopRepeat();

            if (!settingsRef.current.repeatTrigger) return;

            delayRef.current = setTimeout(() => {
                intervalRef.current = setInterval(() => {
                    const held = heldRef.current.has(code) || mouseHeldRef.current.has(code);

                    if (!capturedRef.current || !held || lastHeldRef.current !== code) {
                        stopRepeat();
                        return;
                    }

                    send(code);
                }, WIRED_UI_REPEAT_INTERVAL_MS);
            }, WIRED_UI_REPEAT_DELAY_MS);
        },
        [send, stopRepeat]
    );

    const press = useCallback(
        (code: number, source: 'key' | 'mouse') => {
            const alreadyHeld = heldRef.current.has(code) || mouseHeldRef.current.has(code);

            (source === 'key' ? heldRef : mouseHeldRef).current.add(code);
            publishPressed();

            // A key already held does not send again on the system's auto-repeat.
            if (alreadyHeld) return;

            lastHeldRef.current = code;
            send(code);
            startRepeat(code);
        },
        [send, startRepeat, publishPressed]
    );

    const release = useCallback(
        (code: number, source: 'key' | 'mouse') => {
            (source === 'key' ? heldRef : mouseHeldRef).current.delete(code);
            publishPressed();

            if (lastHeldRef.current === code && !heldRef.current.has(code) && !mouseHeldRef.current.has(code)) {
                lastHeldRef.current = null;
                stopRepeat();
            }
        },
        [stopRepeat, publishPressed]
    );

    // T: the chat takes the keys until Enter is released in it; clicking elsewhere or leaving the field cancels.
    const focusChat = useCallback(() => {
        const input = findChatInput();

        if (!input) return;

        chatCleanupRef.current?.();
        setCapture(false);

        const onKeyUp = (event: KeyboardEvent) => {
            if (event.keyCode !== WIRED_UI_KEY.ENTER) return;

            cleanup();
            input.blur();
            setCapture(true);
        };
        const cleanup = () => {
            input.removeEventListener('keyup', onKeyUp);
            input.removeEventListener('blur', cleanup);
            chatCleanupRef.current = null;
        };

        input.addEventListener('keyup', onKeyUp);
        input.addEventListener('blur', cleanup);
        chatCleanupRef.current = cleanup;
        input.focus();
    }, [setCapture]);

    useEffect(() => {
        if (visible && (captureHolders.size || !isTextFieldFocused())) setCapture(true);
    }, [visible, showCount, setCapture]);

    useEffect(() => {
        if (!visible) return;

        return () => setCapture(false);
    }, [visible, setCapture]);

    useEffect(() => {
        if (!visible) return;

        const resolve = (event: KeyboardEvent) => {
            const { keys: selected, bindWasd: bound, layout: preference } = settingsRef.current;

            return resolveWiredUIKeyPress(event.keyCode, { keys: selected, bindWasd: bound }, preference);
        };
        const swallow = (event: KeyboardEvent) => {
            event.preventDefault();
            event.stopImmediatePropagation();
        };

        const onKeyDown = (event: KeyboardEvent) => {
            if (!capturedRef.current || event.ctrlKey || event.metaKey || event.altKey) return;

            swallow(event);

            if (event.keyCode === WIRED_UI_CHAT_KEY) {
                chatArmedRef.current = true;
                return;
            }

            const code = resolve(event);

            if (code !== null) press(code, 'key');
        };

        const onKeyUp = (event: KeyboardEvent) => {
            if (!capturedRef.current || event.ctrlKey || event.metaKey || event.altKey) return;

            swallow(event);

            if (event.keyCode === WIRED_UI_CHAT_KEY) {
                if (chatArmedRef.current) {
                    chatArmedRef.current = false;
                    focusChat();
                }

                return;
            }

            const code = resolve(event);

            if (code !== null) release(code, 'key');
        };

        const onPointerDown = (event: PointerEvent) => {
            // The whole window counts, its title bar too: the element marked data-wired-ui-window around the keys.
            const root = rootRef.current?.closest('[data-wired-ui-window]') ?? rootRef.current;
            const inside = !!root && event.target instanceof Node && root.contains(event.target);

            if (inside && !capturedRef.current) setCapture(true);
            if (!inside && capturedRef.current) setCapture(false);
        };

        const onPointerUp = () => {
            if (!mouseHeldRef.current.size) return;

            for (const code of [...mouseHeldRef.current]) release(code, 'mouse');
        };

        const onBlur = () => releaseAll();

        // The window phase runs before the room's and the chat's own listeners, so they never see a captured key.
        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('keyup', onKeyUp, true);
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('pointerup', onPointerUp, true);
        window.addEventListener('blur', onBlur);

        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('keyup', onKeyUp, true);
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('pointerup', onPointerUp, true);
            window.removeEventListener('blur', onBlur);
            chatCleanupRef.current?.();
            releaseAll();
        };
    }, [visible, rootRef, press, release, focusChat, setCapture, releaseAll]);

    /** A press on an on-screen key (mouse or finger): the same as the hardware key. */
    const pressKey = useCallback(
        (code: number) => {
            if (!capturedRef.current) setCapture(true);

            press(code, 'mouse');
        },
        [press, setCapture]
    );

    return { captured, pressed, pressKey };
};
