/* @vitest-environment jsdom */
import { RoomContentLoadedEvent } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockEventDispatcher } from '../../octane-renderer.mock';
import { LIVECAM_READY_MAX_MS, LIVECAM_READY_MIN_MS, useLivecamRoomReady } from './useLivecamRoomReady';

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const furniture = () => act(() => mockEventDispatcher.dispatchEvent({ type: RoomContentLoadedEvent.RCLE_SUCCESS } as never));

describe('useLivecamRoomReady', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('waits for the furniture, and starts again in the next room', () => {
        const { result, rerender } = renderHook(({ roomId }) => useLivecamRoomReady(roomId), { initialProps: { roomId: 0 } });

        wait(LIVECAM_READY_MAX_MS * 2);
        expect(result.current).toBe(false);

        rerender({ roomId: 10 });
        wait(LIVECAM_READY_MIN_MS - 50);
        expect(result.current).toBe(false);
        furniture();
        wait(300);
        expect(result.current).toBe(false);
        wait(600);
        expect(result.current).toBe(true);

        rerender({ roomId: 20 });
        expect(result.current).toBe(false);
        wait(LIVECAM_READY_MIN_MS + 100);
        expect(result.current).toBe(true);
    });

    it('does not wait for ever', () => {
        const { result } = renderHook(() => useLivecamRoomReady(10));

        for (let passed = 0; passed < LIVECAM_READY_MAX_MS - 500; passed += 200) {
            furniture();
            wait(200);
        }

        expect(result.current).toBe(false);

        for (let passed = 0; passed < 1000; passed += 200) {
            furniture();
            wait(200);
        }

        expect(result.current).toBe(true);
    });
});
