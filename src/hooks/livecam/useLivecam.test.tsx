/* @vitest-environment jsdom */
import { GetRoomSessionManager } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockEventDispatcher } from '../../octane-renderer.mock';
import { useLivecam } from './useLivecam';

const sendStatus = (roomId: number, secondsLeft = 30) =>
    act(() =>
        mockEventDispatcher.dispatchEvent({
            type: 'LivecamStatusEvent',
            getParser: () => ({ roomId, roomName: 'Lobby', ownerName: 'Owner', secondsLeft, rotateSeconds: 30, usersInRoom: 2 })
        } as never)
    );

describe('useLivecam', () => {
    afterEach(() => vi.mocked(GetRoomSessionManager).mockReset());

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
        expect(manager.createSession).toHaveBeenLastCalledWith(20);

        sendStatus(0);
        expect(manager.removeSession).toHaveBeenCalledWith(20, true);
        expect(result.current.onAir).toBe(false);

        sendStatus(30);
        unmount();
        expect(manager.removeSession).toHaveBeenLastCalledWith(30, true);
    });
});
