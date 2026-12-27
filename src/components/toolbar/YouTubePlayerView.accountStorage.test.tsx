import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { on, sent } = vi.hoisted(() => {
    const handlers = new Map<unknown, (event: unknown) => void>();
    const on = (type: unknown, handler: (event: unknown) => void) => {
        for (const key of Array.isArray(type) ? type : [type]) handlers.set(key, handler);
    };
    return { on, sent: [] as unknown[] };
});

vi.mock('@octane/renderer', async (importOriginal) => {
    const real = await importOriginal<Record<string, unknown>>();
    const stubs = new Map<string, unknown>();
    // Classes the shared mock leaves out: a composer keeps its arguments, an event class is only a key.
    const stub = (name: string) => {
        if (!stubs.has(name))
            stubs.set(
                name,
                class {
                    args: unknown[];
                    constructor(...args: unknown[]) {
                        this.args = args;
                    }
                    static readonly stubName = name;
                }
            );
        return stubs.get(name);
    };
    return new Proxy(real, {
        get: (target, prop: string) => (prop in target || prop === 'then' ? target[prop] : stub(prop)),
        has: (_target, prop) => prop !== 'then'
    });
});
vi.mock('../../hooks', () => ({
    useFurnitureYoutubeWidget: () => ({ objectId: -1, videoId: null, currentVideoState: 0, hasControl: false }),
    useHasPermission: () => false,
    useMessageEvent: on,
    useOctaneEvent: on
}));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    GetRoomSession: () => null,
    getYoutubeRoomEnabled: () => true,
    SendMessageComposer: (composer: unknown) => sent.push(composer)
}));
const account = vi.hoisted(() => ({ user: { userId: 11 } as { userId: number } }));
vi.mock('../../hooks/session/useSessionSnapshots', () => ({ useUserDataSnapshot: () => account.user }));
vi.mock('../../common', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../common')>()), LayoutAvatarImageView: () => null }));

import { YouTubePlayerView } from './YouTubePlayerView';

const A = 'aaaaaaaaaaa';
const B = 'bbbbbbbbbbb';
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');

afterEach(() => {
    cleanup();
    localStorage.clear();
    account.user = { userId: 11 };
});

describe('YouTubePlayerView stored lists', () => {
    it('keeps history and playlist per account and drops the old shared lists', () => {
        localStorage.setItem('youtube_history', JSON.stringify([A]));
        localStorage.setItem('youtube_playlist', JSON.stringify([A]));
        localStorage.setItem('youtube_history#11', JSON.stringify([A]));
        localStorage.setItem('youtube_history#12', JSON.stringify([B]));

        const view = render(<YouTubePlayerView />);

        expect(localStorage.getItem('youtube_history')).toBeNull();
        expect(localStorage.getItem('youtube_playlist')).toBeNull();
        expect(stored('youtube_history#11')).toEqual([A]);

        account.user = { userId: 12 };
        act(() => view.rerender(<YouTubePlayerView />));

        // The first player's list is not written under the second player's name, nor the other way round.
        expect(stored('youtube_history#12')).toEqual([B]);
        expect(stored('youtube_history#11')).toEqual([A]);
    });
});
