import type { IRoomSession } from '@octane/renderer';
import { useCallback, useEffect, useRef } from 'react';

/** AIR RoomChatInputView: the others hear a second later that a player began or stopped typing... */
const TYPING_DELAY_MS = 1000;
/** ...and the typing bubble goes away after ten seconds without a key. */
const TYPING_IDLE_MS = 10000;

/**
 * Tells the room whether the player is typing. The one-second delay keeps a line that is sent at once, or a text that is
 * emptied and started again, from making the bubble flicker; every key (`setIsIdle(true)`) starts the idle time again, so
 * a slow typist keeps the bubble.
 */
export const useTypingIndicator = (roomSession: Pick<IRoomSession, 'sendChatTypingMessage'> | null) => {
    const sessionRef = useRef(roomSession);
    const wantedRef = useRef(false);
    const sentRef = useRef(false);
    const typingTimerRef = useRef<ReturnType<typeof setTimeout>>(null);
    const idleTimerRef = useRef<ReturnType<typeof setTimeout>>(null);

    const send = useCallback((isTyping: boolean) => {
        if (sentRef.current === isTyping || !sessionRef.current) return;

        sentRef.current = isTyping;
        sessionRef.current.sendChatTypingMessage(isTyping);
    }, []);

    const setIsTyping = useCallback(
        (isTyping: boolean) => {
            if (wantedRef.current === isTyping) return;

            wantedRef.current = isTyping;
            clearTimeout(typingTimerRef.current);
            typingTimerRef.current = setTimeout(() => send(isTyping), TYPING_DELAY_MS);
        },
        [send]
    );

    const setIsIdle = useCallback(
        (isWatched: boolean) => {
            clearTimeout(idleTimerRef.current);

            if (!isWatched) return;

            idleTimerRef.current = setTimeout(() => {
                clearTimeout(typingTimerRef.current);
                wantedRef.current = false;
                send(false);
            }, TYPING_IDLE_MS);
        },
        [send]
    );

    useEffect(() => {
        sessionRef.current = roomSession;

        return () => {
            clearTimeout(typingTimerRef.current);
            clearTimeout(idleTimerRef.current);
            wantedRef.current = false;
            sentRef.current = false;
        };
    }, [roomSession]);

    return { setIsTyping, setIsIdle };
};
