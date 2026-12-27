/* @vitest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const handlers = vi.hoisted(() => new Map<unknown, (event: unknown) => void>());

vi.mock('../../events', () => ({
    useMessageEvent: () => undefined,
    useOctaneEvent: (type: unknown, handler: (event: unknown) => void) => {
        for (const key of Array.isArray(type) ? type : [type]) handlers.set(key, handler);
    }
}));

import { RoomEngineEvent, RoomId } from '@octane/renderer';
import { useWiredContractEvents, useWiredContractStore } from './useWiredContractState';
import { useWiredLinkEvents, useWiredLinkStore } from './useWiredLinkState';

const dispose = (roomId: number) => handlers.get(RoomEngineEvent.DISPOSED)?.({ roomId });

afterEach(() => {
    handlers.clear();
    useWiredLinkStore.getState().closeWiredLink();
    useWiredContractStore.getState().close();
});

// The shop and inventory previews are rooms of their own: closing one closed the WIRED Link window and threw the
// contract draft away.
describe('wired windows and a closed preview', () => {
    it('keeps the WIRED Link window open, and closes it with the room', () => {
        renderHook(() => useWiredLinkEvents());
        useWiredLinkStore.getState().applyConfiguration(12, 30, '', false, []);

        dispose(RoomId.makeRoomPreviewerId(1));
        expect(useWiredLinkStore.getState().isOpen).toBe(true);

        dispose(12);
        expect(useWiredLinkStore.getState().isOpen).toBe(false);
    });

    it('keeps the contract editor open, and closes it with the room', () => {
        renderHook(() => useWiredContractEvents());
        useWiredContractStore.getState().open(42);

        dispose(RoomId.makeRoomPreviewerId(1));
        expect(useWiredContractStore.getState().requestedId).toBe(42);

        dispose(12);
        expect(useWiredContractStore.getState().requestedId).toBe(-1);
    });
});
