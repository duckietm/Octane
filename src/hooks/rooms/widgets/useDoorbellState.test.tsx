/* @vitest-environment jsdom */

import { type IRoomSession, RoomSessionDoorbellEvent } from '@octane/renderer';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMockEventDispatcher, mockEventDispatcher } from '../../../octane-renderer.mock';
import { useDoorbellState } from './useDoorbellState';

const answer = vi.hoisted(() => vi.fn());

vi.mock('../../../api', () => ({ GetRoomSession: () => ({ sendDoorbellApprovalMessage: answer }) }));

// Server push helper — mirrors the renderer wire by emitting the same
// constants the SUT listens to. The real constructor takes a session
// reference too; pass null since the SUT only reads `.userName`.
const dispatchDoorbell = (type: string, userName: string) => {
    act(() => {
        mockEventDispatcher.dispatchEvent(new RoomSessionDoorbellEvent(type, null as IRoomSession, userName));
    });
};

describe('useDoorbellState', () => {
    beforeEach(() => {
        clearMockEventDispatcher();
    });

    afterEach(() => {
        cleanup();
    });

    it('starts with no users pending', () => {
        const { result } = renderHook(() => useDoorbellState());

        expect(result.current).toEqual([]);
    });

    it('appends the username from a DOORBELL event', () => {
        const { result } = renderHook(() => useDoorbellState());

        dispatchDoorbell(RoomSessionDoorbellEvent.DOORBELL, 'Alice');

        expect(result.current).toEqual(['Alice']);
    });

    it('ignores duplicate DOORBELL events for the same username', () => {
        const { result } = renderHook(() => useDoorbellState());

        dispatchDoorbell(RoomSessionDoorbellEvent.DOORBELL, 'Alice');
        dispatchDoorbell(RoomSessionDoorbellEvent.DOORBELL, 'Alice');

        expect(result.current).toEqual(['Alice']);
    });

    it('removes a user on RSDE_ACCEPTED while keeping the others', () => {
        const { result } = renderHook(() => useDoorbellState());

        dispatchDoorbell(RoomSessionDoorbellEvent.DOORBELL, 'Alice');
        dispatchDoorbell(RoomSessionDoorbellEvent.DOORBELL, 'Bob');
        dispatchDoorbell(RoomSessionDoorbellEvent.RSDE_ACCEPTED, 'Alice');

        expect(result.current).toEqual(['Bob']);
    });

    it('refuses everyone after the fiftieth who waits', () => {
        const { result } = renderHook(() => useDoorbellState());

        for (let index = 0; index < 51; index++) dispatchDoorbell(RoomSessionDoorbellEvent.DOORBELL, `User${index}`);

        expect(result.current).toHaveLength(50);
        expect(answer).toHaveBeenCalledTimes(1);
        expect(answer).toHaveBeenCalledWith('User50', false);
    });

    it('removes a user on RSDE_REJECTED', () => {
        const { result } = renderHook(() => useDoorbellState());

        dispatchDoorbell(RoomSessionDoorbellEvent.DOORBELL, 'Carol');
        dispatchDoorbell(RoomSessionDoorbellEvent.RSDE_REJECTED, 'Carol');

        expect(result.current).toEqual([]);
    });

    it('ignores accept/reject events for users that were never pending', () => {
        const { result } = renderHook(() => useDoorbellState());

        dispatchDoorbell(RoomSessionDoorbellEvent.RSDE_ACCEPTED, 'Ghost');

        expect(result.current).toEqual([]);
    });

    it('unsubscribes from all three events on unmount', () => {
        const { unmount } = renderHook(() => useDoorbellState());

        expect(mockEventDispatcher.hasListeners(RoomSessionDoorbellEvent.DOORBELL)).toBe(true);
        expect(mockEventDispatcher.hasListeners(RoomSessionDoorbellEvent.RSDE_ACCEPTED)).toBe(true);
        expect(mockEventDispatcher.hasListeners(RoomSessionDoorbellEvent.RSDE_REJECTED)).toBe(true);

        unmount();

        expect(mockEventDispatcher.hasListeners(RoomSessionDoorbellEvent.DOORBELL)).toBe(false);
        expect(mockEventDispatcher.hasListeners(RoomSessionDoorbellEvent.RSDE_ACCEPTED)).toBe(false);
        expect(mockEventDispatcher.hasListeners(RoomSessionDoorbellEvent.RSDE_REJECTED)).toBe(false);
    });

    it('keeps every ring and answer that arrives before React renders', () => {
        const { result } = renderHook(() => useDoorbellState());

        act(() => {
            mockEventDispatcher.dispatchEvent(new RoomSessionDoorbellEvent(RoomSessionDoorbellEvent.DOORBELL, null as IRoomSession, 'a'));
            mockEventDispatcher.dispatchEvent(new RoomSessionDoorbellEvent(RoomSessionDoorbellEvent.DOORBELL, null as IRoomSession, 'b'));
            mockEventDispatcher.dispatchEvent(new RoomSessionDoorbellEvent(RoomSessionDoorbellEvent.DOORBELL, null as IRoomSession, 'c'));
            mockEventDispatcher.dispatchEvent(new RoomSessionDoorbellEvent(RoomSessionDoorbellEvent.RSDE_REJECTED, null as IRoomSession, 'a'));
        });

        expect(result.current).toEqual(['b', 'c']);
    });
});
