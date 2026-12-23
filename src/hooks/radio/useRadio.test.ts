/* @vitest-environment jsdom */

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const STATIONS = [{ id: 'kink', name: 'KINK FM', url: 'https://example.test/KINK.mp3' }];

vi.mock('@octane/renderer', () => ({
    loadGamedata: vi.fn(async () => ({ stations: STATIONS })),
    OctaneLogger: { warn: () => {} }
}));
vi.mock('../../api', () => ({
    GetConfigurationValue: (key: string, fallback: unknown) => (key === 'radio_ui.enabled' ? true : fallback),
    GetRenamedConfigurationValue: () => '',
    IsTouchDevice: () => false
}));
vi.mock('@/state/useSharedHook', () => ({ registerSharedHook: () => {}, useSharedHook: (hook: () => unknown) => hook() }));

import { useRadioState } from './useRadio';

const domError = (name: string) => Object.assign(new Error(name), { name });

describe('useRadioState', () => {
    let loads: number;
    let playResult: () => Promise<void>;

    beforeEach(() => {
        vi.useFakeTimers();
        loads = 0;
        playResult = () => new Promise<void>(() => {}); // a live stream still buffering
        vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(function (this: HTMLMediaElement) {
            // Only loads of a stream count: a load without a source is the radio letting the stream go.
            if (this.getAttribute('src')) loads += 1;
        });
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
            Object.defineProperty(this, 'paused', { configurable: true, value: false });
            return playResult();
        });
        vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const start = async () => {
        const hook = renderHook(() => useRadioState());
        await act(async () => {
            await vi.advanceTimersByTimeAsync(0);
        });
        return hook;
    };

    it('lets a stream that is still buffering start instead of reloading it every few seconds', async () => {
        const { result } = await start();

        expect(result.current.currentId).toBe('kink');
        expect(loads).toBe(1);

        await act(async () => {
            await vi.advanceTimersByTimeAsync(15_000);
        });

        expect(loads).toBe(1);

        const audio = document.querySelector('audio') as HTMLAudioElement;
        act(() => {
            audio.dispatchEvent(new Event('playing'));
        });

        expect(result.current.isPlaying).toBe(true);
    });

    it('reloads a stream that never starts once the start timeout has passed', async () => {
        await start();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(25_000);
        });

        expect(loads).toBe(2);
    });

    it('does not restart a stream that is still receiving data, however long it takes to start', async () => {
        const { result } = await start();
        const audio = document.querySelector('audio') as HTMLAudioElement;

        for (let second = 0; second < 60; second += 5) {
            await act(async () => {
                audio.dispatchEvent(new Event('progress'));
                await vi.advanceTimersByTimeAsync(5_000);
            });
        }

        expect(loads).toBe(1);

        act(() => {
            audio.dispatchEvent(new Event('playing'));
        });

        expect(result.current.isPlaying).toBe(true);
    });

    it('lets a refused stream go and opens it live on the click, without reloading it again', async () => {
        playResult = () => Promise.reject(domError('NotAllowedError'));
        await start();

        const audio = document.querySelector('audio') as HTMLAudioElement;

        await act(async () => {
            await vi.advanceTimersByTimeAsync(30_000);
        });

        expect(audio.getAttribute('src')).toBeNull();
        expect(loads).toBe(1);

        playResult = () => new Promise<void>(() => {});
        await act(async () => {
            window.dispatchEvent(new Event('pointerdown'));
            await vi.advanceTimersByTimeAsync(5_000);
        });

        expect(audio.getAttribute('src')).toBe(STATIONS[0].url);
        expect(loads).toBe(2);
    });

    it('reloads a stream that froze after it was playing', async () => {
        await start();

        const audio = document.querySelector('audio') as HTMLAudioElement;
        act(() => {
            audio.dispatchEvent(new Event('playing'));
        });

        await act(async () => {
            await vi.advanceTimersByTimeAsync(8_000);
        });

        expect(loads).toBe(2);
    });

    it('retries a play() that something else aborted, but not one its own reload replaced', async () => {
        let calls = 0;
        playResult = () => {
            calls += 1;
            // The first play is aborted from outside; the retry is left pending (still buffering).
            return calls === 1 ? Promise.reject(domError('AbortError')) : new Promise<void>(() => {});
        };
        await start();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1_000);
        });

        expect(loads).toBe(2);
    });

    it('waits for a click when autoplay is refused, even one whose propagation is stopped', async () => {
        playResult = () => Promise.reject(domError('NotAllowedError'));
        const { result } = await start();

        expect(result.current.isPlaying).toBe(false);

        playResult = () => Promise.resolve();
        const button = document.createElement('button');
        button.addEventListener('pointerdown', (event) => event.stopPropagation());
        document.body.appendChild(button);

        await act(async () => {
            button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(result.current.isPlaying).toBe(true);
        expect(loads).toBe(2);
    });
});
