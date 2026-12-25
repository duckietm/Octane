import { type RefObject, useEffect, useRef } from 'react';

/** Closer than this to the end counts as reading the newest line. */
const END_SLACK = 24;

const scrollToEnd = (element: HTMLElement) => element.scrollTo({ top: element.scrollHeight });

/**
 * Where the chat history stands. At the end it follows every new line (and the phone's keyboard); while the player reads
 * back it stays put, and closing and opening it again returns to the same place.
 */
export const useChatHistoryScroll = (elementRef: RefObject<HTMLDivElement>, isOpen: boolean, lines: unknown, isHandheld: boolean, keyboardInset: number) => {
    const atEndRef = useRef(true);
    const placeRef = useRef(0);

    useEffect(() => {
        const element = elementRef.current;

        if (!isOpen || !element) return;

        if (!atEndRef.current) element.scrollTo({ top: placeRef.current });

        const onScroll = () => {
            const movedBack = element.scrollTop < placeRef.current;

            placeRef.current = element.scrollTop;

            /* Only moving back leaves the end: a list that grew under it (a line drawn late) is still followed. */
            if (element.scrollHeight - element.scrollTop - element.clientHeight <= END_SLACK) atEndRef.current = true;
            else if (movedBack) atEndRef.current = false;
        };

        element.addEventListener('scroll', onScroll, { passive: true });

        return () => element.removeEventListener('scroll', onScroll);
    }, [elementRef, isOpen, isHandheld]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: new lines and the keyboard are what asks for the scroll.
    useEffect(() => {
        const element = elementRef.current;

        if (!isOpen || !element || !atEndRef.current) return;

        scrollToEnd(element);

        if (!isHandheld) return;

        /* The phone list lays out lines off screen lazily (content-visibility), so it can still grow once the last lines are drawn. */
        const frame = requestAnimationFrame(() => {
            if (atEndRef.current) scrollToEnd(element);
        });

        return () => cancelAnimationFrame(frame);
    }, [elementRef, isOpen, lines, isHandheld, keyboardInset]);
};
