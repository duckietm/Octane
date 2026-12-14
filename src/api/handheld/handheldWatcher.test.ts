/* @vitest-environment jsdom */

import { GetConfiguration } from '@octane/renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHandheldStore } from '../../state/handheldStore';
import { DESKTOP_LAYOUT } from './handheldLayout';
import {
    HANDHELD_FORCE_STORAGE_KEY,
    HANDHELD_GLASS_ATTRIBUTE,
    HANDHELD_GLASS_BLUR_CONFIG_KEY,
    HANDHELD_ROOT_ATTRIBUTE,
    startHandheldWatcher
} from './handheldWatcher';

const setViewport = (width: number, height: number) => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(width);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(height);
};

const setQuery = (query: string) => window.history.replaceState(null, '', `/${query}`);

let stop: () => void = () => {};

beforeEach(() => {
    window.localStorage.clear();
    useHandheldStore.setState({ layout: DESKTOP_LAYOUT, keyboardInset: 0 });
});

afterEach(() => {
    stop();
    setQuery('');
    vi.restoreAllMocks();
    document.documentElement.removeAttribute(HANDHELD_ROOT_ATTRIBUTE);
    document.documentElement.removeAttribute(HANDHELD_GLASS_ATTRIBUTE);
});

describe('startHandheldWatcher', () => {
    it('leaves the desktop exactly as it was: no attribute, desktop layout in the store', () => {
        setViewport(1280, 800);
        stop = startHandheldWatcher();

        expect(document.documentElement.hasAttribute(HANDHELD_ROOT_ATTRIBUTE)).toBe(false);
        expect(useHandheldStore.getState().layout.active).toBe(false);
    });

    it('switches on with ?handheld=on, remembers it, and follows rotation', () => {
        setViewport(390, 844);
        setQuery('?handheld=on');
        stop = startHandheldWatcher();

        expect(document.documentElement.getAttribute(HANDHELD_ROOT_ATTRIBUTE)).toBe('portrait');
        expect(useHandheldStore.getState().layout).toEqual({ active: true, orientation: 'portrait' });
        expect(window.localStorage.getItem(HANDHELD_FORCE_STORAGE_KEY)).toBe('on');

        setViewport(844, 390);
        window.dispatchEvent(new Event('resize'));

        expect(document.documentElement.getAttribute(HANDHELD_ROOT_ATTRIBUTE)).toBe('landscape');
    });

    it('?handheld=auto forgets a remembered choice', () => {
        window.localStorage.setItem(HANDHELD_FORCE_STORAGE_KEY, 'on');
        setViewport(1280, 800);
        setQuery('?handheld=auto');
        stop = startHandheldWatcher();

        expect(window.localStorage.getItem(HANDHELD_FORCE_STORAGE_KEY)).toBeNull();
        expect(document.documentElement.hasAttribute(HANDHELD_ROOT_ATTRIBUTE)).toBe(false);
    });

    it('leaves the frosted glass off on a phone unless the hotel asks for it', () => {
        setViewport(390, 844);
        setQuery('?handheld=on');
        stop = startHandheldWatcher();

        expect(document.documentElement.hasAttribute(HANDHELD_GLASS_ATTRIBUTE)).toBe(false);
    });

    it('puts the frosted glass on for a phone when ui.handheld.glass.blur is on, and never on the desktop', () => {
        const config = { getValue: (key: string, fallback: unknown) => (key === HANDHELD_GLASS_BLUR_CONFIG_KEY ? true : fallback) } as never;

        vi.mocked(GetConfiguration).mockReturnValueOnce(config).mockReturnValueOnce(config);
        setViewport(390, 844);
        setQuery('?handheld=on');
        stop = startHandheldWatcher();

        expect(document.documentElement.getAttribute(HANDHELD_GLASS_ATTRIBUTE)).toBe('blur');

        stop();
        setQuery('?handheld=off');
        vi.mocked(GetConfiguration).mockReturnValueOnce(config).mockReturnValueOnce(config);
        setViewport(1280, 800);
        stop = startHandheldWatcher();

        expect(document.documentElement.hasAttribute(HANDHELD_GLASS_ATTRIBUTE)).toBe(false);
    });

    it('stays off when the hotel turned ui.handheld.enabled off', () => {
        vi.mocked(GetConfiguration).mockReturnValueOnce({ getValue: () => false } as never);
        setViewport(390, 844);
        setQuery('?handheld=on');
        stop = startHandheldWatcher();

        expect(document.documentElement.hasAttribute(HANDHELD_ROOT_ATTRIBUTE)).toBe(false);
        expect(useHandheldStore.getState().layout.active).toBe(false);
    });
});
