/* @vitest-environment jsdom */
import { AddLinkEventTracker, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCmsGames } from './useCmsGames';

const config = vi.hoisted(() => ({ url: '' }));

vi.mock('../../api/octane/GetConfigurationValue', () => ({
    GetConfigurationValue: (key: string, value: unknown) => (key === 'game.center.url' ? config.url : value)
}));

const CMS = 'https://cms.example';

let frame: HTMLIFrameElement;
let fakeParent: Window;
let postToParent: ReturnType<typeof vi.fn>;

/** Puts the client "inside" a CMS page: window.parent becomes another window whose postMessage is recorded. */
const embed = () => {
    frame = document.createElement('iframe');
    document.body.appendChild(frame);
    fakeParent = frame.contentWindow as Window;
    postToParent = vi.fn();
    fakeParent.postMessage = postToParent as never;
    vi.spyOn(window, 'parent', 'get').mockReturnValue(fakeParent as never);
};

const receive = (data: unknown, origin = CMS, source: Window | null = fakeParent) =>
    act(() => {
        window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
    });

const tracker = (): ILinkEventTracker => vi.mocked(AddLinkEventTracker).mock.calls.at(-1)?.[0] as ILinkEventTracker;

const link = (url: string) => act(() => tracker().linkReceived(url));

describe('useCmsGames', () => {
    let open: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        config.url = '';
        vi.mocked(AddLinkEventTracker).mockClear();
        vi.mocked(RemoveLinkEventTracker).mockClear();
        open = vi.spyOn(window, 'open').mockReturnValue(null);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        frame?.remove();
    });

    it('says hello to the parent page, and to nobody when not embedded', () => {
        const { unmount } = renderHook(() => useCmsGames());

        expect(tracker().eventUrlPrefix).toBe('games/');
        unmount();
        expect(RemoveLinkEventTracker).toHaveBeenCalledWith(tracker());

        embed();
        renderHook(() => useCmsGames());

        expect(postToParent).toHaveBeenCalledTimes(1);
        expect(postToParent).toHaveBeenCalledWith({ type: 'octane:games-hello' }, '*');
    });

    it('remembers the origin of the CMS overlay and posts every link to it', () => {
        embed();
        const { result } = renderHook(() => useCmsGames());

        receive({ type: 'octane:games-available' });
        expect(result.current.available).toBe(true);

        link('games/toggle');
        link('games/show');
        link('games/hide');

        expect(postToParent.mock.calls.slice(1)).toEqual([
            [{ type: 'octane:games-toggle' }, CMS],
            [{ type: 'octane:games-open' }, CMS],
            [{ type: 'octane:games-close' }, CMS]
        ]);
        expect(open).not.toHaveBeenCalled();

        receive({ type: 'octane:games-state', open: true });
        expect(result.current.overlayOpen).toBe(true);
        receive({ type: 'octane:games-state', open: false });
        expect(result.current.overlayOpen).toBe(false);
    });

    it('ignores messages that do not come from the parent page', () => {
        embed();
        const { result } = renderHook(() => useCmsGames());

        receive({ type: 'octane:games-available' }, 'https://evil.example', window);
        receive({ type: 'octane:games-available' }, 'https://evil.example', null);
        receive({ type: 'octane:games-state', open: true }, CMS, window);

        expect(result.current.available).toBe(false);
        expect(result.current.overlayOpen).toBe(false);

        // An opaque origin cannot be a target either.
        receive({ type: 'octane:games-available' }, 'null');
        expect(result.current.available).toBe(false);

        config.url = '/games';
        link('games/toggle');

        expect(postToParent).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledWith(new URL('/games', window.location.href).href, '_blank', 'noopener');
    });

    it('opens game.center.url in a new tab when no CMS overlay announced itself', () => {
        config.url = 'https://cms.example/games';
        renderHook(() => useCmsGames());

        link('games/toggle');
        link('games/show');
        link('games/hide');

        expect(open).toHaveBeenCalledTimes(2);
        expect(open).toHaveBeenCalledWith('https://cms.example/games', '_blank', 'noopener');
    });

    it('does nothing without a usable fallback page', () => {
        renderHook(() => useCmsGames());

        link('games/show');
        config.url = 'javascript:alert(1)';
        link('games/show');

        expect(open).not.toHaveBeenCalled();
    });

    it('never posts anything but the hello to every origin', () => {
        embed();
        config.url = '/games';
        renderHook(() => useCmsGames());

        link('games/toggle');
        receive({ type: 'octane:games-available' });
        link('games/toggle');
        link('games/other');

        const wildcard = postToParent.mock.calls.filter(([, target]) => target === '*');

        expect(wildcard).toEqual([[{ type: 'octane:games-hello' }, '*']]);
        expect(postToParent).toHaveBeenLastCalledWith({ type: 'octane:games-toggle' }, CMS);
    });
});
