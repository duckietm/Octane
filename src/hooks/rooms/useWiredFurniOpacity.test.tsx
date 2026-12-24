/* @vitest-environment jsdom */
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const sent: unknown[] = [];
const messageHandlers = new Map<unknown, () => void>();
const eventHandlers = new Map<unknown, (event: unknown) => void>();

vi.mock('@octane/renderer', () => ({
    GetRoomEngine: () => ({ getRoomObject: () => null }),
    OctaneEventType: { SOCKET_REAUTHENTICATED: 'SOCKET_REAUTHENTICATED' },
    RoomEngineObjectEvent: { ADDED: 'ADDED', REMOVED: 'REMOVED' },
    RoomEntryInfoMessageEvent: class RoomEntryInfoMessageEvent {},
    RoomObjectCategory: { FLOOR: 10, WALL: 20 },
    WiredFeatureCapabilitiesComposer: class WiredFeatureCapabilitiesComposer {
        constructor(
            public version: number,
            public capabilities: number
        ) {}
    },
    WiredFurniOpacityEvent: class WiredFurniOpacityEvent {}
}));
vi.mock('../../api', () => ({ SendMessageComposer: (composer: unknown) => sent.push(composer) }));
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: () => void) => messageHandlers.set(type, handler),
    useOctaneEvent: (type: unknown, handler: (event: unknown) => void) => eventHandlers.set(type, handler)
}));

const { RoomEntryInfoMessageEvent } = await import('@octane/renderer');
const { useWiredFurniOpacity } = await import('./useWiredFurniOpacity');

const { WiredFurniOpacityController } = await import('./WiredFurniOpacityController');

const enterRoom = () => messageHandlers.get(RoomEntryInfoMessageEvent)?.();
const reauthenticate = (sessionResumed: boolean) => eventHandlers.get('SOCKET_REAUTHENTICATED')?.({ sessionResumed });

describe('useWiredFurniOpacity', () => {
    afterEach(() => {
        cleanup();
        sent.length = 0;
    });

    it('tells the server what it draws on every entry, also of the same room', () => {
        renderHook(() => useWiredFurniOpacity(42));
        enterRoom();
        enterRoom();

        expect(sent).toHaveLength(2);
        expect(sent[0]).toMatchObject({ version: 1, capabilities: 7 });
    });

    it('tells the new connection after a reconnect that kept the room open', () => {
        const expectSnapshot = vi.spyOn(WiredFurniOpacityController.prototype, 'expectSnapshot');

        renderHook(() => useWiredFurniOpacity(42));
        reauthenticate(true);

        expect(sent).toHaveLength(1);
        expect(expectSnapshot).toHaveBeenCalledOnce();
    });

    it('leaves it to the entry when the reconnect enters the room again or no room is open', () => {
        renderHook(() => useWiredFurniOpacity(42));
        reauthenticate(false);
        renderHook(() => useWiredFurniOpacity(0));
        reauthenticate(true);

        expect(sent).toHaveLength(0);
    });
});
