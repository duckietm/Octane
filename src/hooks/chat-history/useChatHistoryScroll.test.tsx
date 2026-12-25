/* @vitest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useChatHistoryScroll } from './useChatHistoryScroll';

/** A list of 100 px on screen whose content is `height` high. */
const list = (height: number) => {
    const element = document.createElement('div');
    const size = { height };

    Object.defineProperties(element, { clientHeight: { get: () => 100 }, scrollHeight: { get: () => size.height } });
    element.scrollTo = ((options: ScrollToOptions) => {
        element.scrollTop = Math.min(options.top, size.height - 100);
        element.dispatchEvent(new Event('scroll'));
    }) as never;

    return { element, size };
};

describe('chat history scrolling', () => {
    const setup = () => {
        const { element, size } = list(1000);
        const ref = { current: element };
        const hook = renderHook(({ open, lines, inset }) => useChatHistoryScroll(ref, open, lines, false, inset), {
            initialProps: { open: true, lines: 1, inset: 0 }
        });

        return { ...hook, element, size };
    };

    it('opens at the newest line and follows new ones', () => {
        const { element, size, rerender } = setup();

        expect(element.scrollTop).toBe(900);

        size.height = 1040;
        rerender({ open: true, lines: 2, inset: 0 });
        expect(element.scrollTop).toBe(940);
    });

    it('stays where the player reads back, also after closing and with the keyboard', () => {
        const { element, size, rerender } = setup();

        element.scrollTo({ top: 300 });
        size.height = 1040;
        rerender({ open: true, lines: 2, inset: 0 });
        rerender({ open: true, lines: 2, inset: 200 });
        expect(element.scrollTop).toBe(300);

        rerender({ open: false, lines: 3, inset: 0 });
        element.scrollTop = 0;
        rerender({ open: true, lines: 3, inset: 0 });
        expect(element.scrollTop).toBe(300);

        element.scrollTo({ top: 1040 });
        size.height = 1080;
        rerender({ open: true, lines: 4, inset: 0 });
        expect(element.scrollTop).toBe(980);
    });

    it('still follows when the list itself grew', () => {
        const { element, size, rerender } = setup();

        size.height = 1200;
        element.dispatchEvent(new Event('scroll'));
        rerender({ open: true, lines: 2, inset: 0 });

        expect(element.scrollTop).toBe(1100);
    });
});
