/* @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHandheldStore } from '../../state/handheldStore';
import { DESKTOP_LAYOUT } from './handheldLayout';
import { HANDHELD_CHAT_HOST_ID, HANDHELD_KEYBOARD_ATTRIBUTE, startHandheldWatcher } from './handheldWatcher';
import { getHotelViewportSize } from './hotelViewport';

/** A phone's visual viewport: the keyboard shrinks it, Safari pans it, `window.scrollTo` takes the pan back. */
class FakeVisualViewport extends EventTarget {
    width = 390;
    height = 844;
    offsetTop = 0;

    showKeyboard(pan: number) {
        this.height = 508;
        this.offsetTop = pan;
        this.dispatchEvent(new Event('resize'));
    }
}

let viewport: FakeVisualViewport;
let scrollY: number;
let scrollTo: ReturnType<typeof vi.fn>;
let stop: () => void;

const focus = (selector: string) => document.querySelector<HTMLInputElement>(selector).focus();

const start = (query: string) => {
    window.history.replaceState(null, '', `/${query}`);
    stop = startHandheldWatcher();
};

beforeEach(() => {
    window.localStorage.clear();
    useHandheldStore.setState({ layout: DESKTOP_LAYOUT, keyboardInset: 0 });
    document.body.innerHTML = `<div id="${HANDHELD_CHAT_HOST_ID}"><input type="text" /></div><input id="other" type="text" />`;

    viewport = new FakeVisualViewport();
    scrollY = 0;
    scrollTo = vi.fn(() => {
        viewport.offsetTop = 0;
        scrollY = 0;
        viewport.dispatchEvent(new Event('scroll'));
    });
    vi.stubGlobal('visualViewport', viewport);
    vi.stubGlobal('scrollTo', scrollTo);
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY);
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(844);
});

afterEach(() => {
    stop();
    window.history.replaceState(null, '', '/');
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('the on-screen keyboard of a phone', () => {
    it.each([40, 300, 336])('takes back a page pan of %ipx under the chat composer and lifts it by the whole keyboard', (pan) => {
        start('?handheld=on');
        focus(`#${HANDHELD_CHAT_HOST_ID} input`);
        viewport.showKeyboard(pan);

        expect(scrollTo).toHaveBeenCalledWith(0, 0);
        expect(useHandheldStore.getState().keyboardInset).toBe(336);
        expect(document.documentElement.getAttribute(HANDHELD_KEYBOARD_ATTRIBUTE)).toBe('open');
    });

    it('takes back a scroll of the document that leaves the visual viewport where it was', () => {
        start('?handheld=on');
        focus(`#${HANDHELD_CHAT_HOST_ID} input`);
        viewport.showKeyboard(0);
        scrollY = 200;
        window.dispatchEvent(new Event('scroll'));

        expect(scrollTo).toHaveBeenCalledTimes(1);
        expect(scrollY).toBe(0);
    });

    it('does not scroll a page that did not move', () => {
        start('?handheld=on');
        focus(`#${HANDHELD_CHAT_HOST_ID} input`);
        viewport.showKeyboard(0);

        expect(scrollTo).not.toHaveBeenCalled();
        expect(useHandheldStore.getState().keyboardInset).toBe(336);
    });

    it('asks once per event when the browser keeps its pan', () => {
        scrollTo.mockImplementation(() => {});
        start('?handheld=on');
        focus(`#${HANDHELD_CHAT_HOST_ID} input`);
        viewport.showKeyboard(40);

        expect(scrollTo).toHaveBeenCalledTimes(1);
        expect(useHandheldStore.getState().keyboardInset).toBe(296);
    });

    it('leaves the pan that keeps another field in sight, and takes it back once no field has the focus', () => {
        start('?handheld=on');
        focus('#other');
        viewport.showKeyboard(100);

        expect(scrollTo).not.toHaveBeenCalled();

        document.querySelector<HTMLInputElement>('#other').blur();
        viewport.height = 844;
        viewport.dispatchEvent(new Event('resize'));

        expect(scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('never scrolls the desktop page', () => {
        start('?handheld=off');
        focus(`#${HANDHELD_CHAT_HOST_ID} input`);
        viewport.showKeyboard(300);

        expect(scrollTo).not.toHaveBeenCalled();
    });
});

describe('getHotelViewportSize', () => {
    it.each([0, 300])('keeps the full height on a phone while the keyboard is open (pan %ipx)', (pan) => {
        start('?handheld=on');
        focus('#other');
        viewport.showKeyboard(pan);

        expect(getHotelViewportSize()).toEqual({ width: 390, height: 844 });
    });

    it('follows the visual viewport when browser chrome moves, without a focused field, and on the desktop', () => {
        start('?handheld=on');
        focus('#other');
        viewport.height = 790;
        expect(getHotelViewportSize().height).toBe(790);

        document.querySelector<HTMLInputElement>('#other').blur();
        viewport.height = 508;
        expect(getHotelViewportSize().height).toBe(508);

        focus('#other');
        stop();
        start('?handheld=off');
        expect(getHotelViewportSize().height).toBe(508);
    });
});
