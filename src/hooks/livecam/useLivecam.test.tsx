/* @vitest-environment jsdom */
import { GetRoomSessionManager } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIVECAM_CURTAIN_MS } from '../../api/livecam/LivecamCurtain';
import { mockEventDispatcher } from '../../octane-renderer.mock';
import { useLivecam } from './useLivecam';

const sendStatus = (roomId: number, secondsLeft = 30) =>
    act(() =>
        mockEventDispatcher.dispatchEvent({
            type: 'LivecamStatusEvent',
            getParser: () => ({ roomId, roomName: 'Lobby', ownerName: 'Owner', secondsLeft, rotateSeconds: 30, usersInRoom: 2 })
        } as never)
    );

const curtain = () => act(() => vi.advanceTimersByTime(LIVECAM_CURTAIN_MS));

describe('useLivecam', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        vi.useRealTimers();
        vi.mocked(GetRoomSessionManager).mockReset();
    });

    it('follows the room on air and leaves it when the viewer closes', () => {
        const manager = { createSession: vi.fn(() => true), removeSession: vi.fn() };

        vi.mocked(GetRoomSessionManager).mockReturnValue(manager as never);

        const { result, unmount } = renderHook(() => useLivecam());

        expect(result.current.onAir).toBe(false);

        sendStatus(10);
        expect(manager.createSession).toHaveBeenCalledWith(10);
        expect(result.current.onAir).toBe(true);
        expect(result.current.secondsLeft).toBe(30);

        // The repeated status of the same turn, or the same room again, does not enter again.
        sendStatus(10, 25);
        expect(manager.createSession).toHaveBeenCalledTimes(1);

        sendStatus(20);
        expect(result.current.covering).toBe(true);
        expect(result.current.status.roomId).toBe(10);
        expect(manager.createSession).toHaveBeenCalledTimes(1);
        curtain();
        expect(result.current.covering).toBe(false);
        expect(result.current.status.roomId).toBe(20);
        expect(manager.createSession).toHaveBeenLastCalledWith(20);

        sendStatus(0);
        curtain();
        expect(manager.removeSession).toHaveBeenCalledWith(20, true);
        expect(result.current.onAir).toBe(false);

        sendStatus(30);
        unmount();
        expect(manager.removeSession).toHaveBeenLastCalledWith(30, true);
    });

    it('takes the latest room when the server moves on while the curtain closes', () => {
        const manager = { createSession: vi.fn(() => true), removeSession: vi.fn() };

        vi.mocked(GetRoomSessionManager).mockReturnValue(manager as never);

        const { result, unmount } = renderHook(() => useLivecam());

        sendStatus(10);
        sendStatus(20);
        sendStatus(30);
        curtain();
        expect(manager.createSession.mock.calls).toEqual([[10], [30]]);

        sendStatus(40);
        sendStatus(30);
        curtain();
        expect(manager.createSession).toHaveBeenCalledTimes(3);
        expect(manager.createSession).toHaveBeenLastCalledWith(30);
        expect(result.current.status.roomId).toBe(30);

        sendStatus(50);
        unmount();
        curtain();
        expect(manager.createSession).toHaveBeenCalledTimes(3);
        expect(manager.removeSession).toHaveBeenLastCalledWith(30, true);
    });
});
