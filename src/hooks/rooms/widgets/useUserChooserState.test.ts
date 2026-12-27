/* @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomObjectItem } from '../../../api/room/widgets/RoomObjectItem';

const state = vi.hoisted(() => ({
    allowed: true,
    level: 0,
    configured: null as ((event: { getParser: () => { chooserDisabled: boolean } }) => void) | null,
    added: null as (event: { id: number; category: number }) => void,
    removed: null as (event: { id: number; category: number }) => void,
    users: new Map<number, { roomIndex: number; type: number; name: string }>()
}));

vi.mock('@octane/renderer', () => ({
    ConfigurationItemStatesEvent: class {},
    RoomControllerLevel: { GUEST: 1 },
    RoomObjectCategory: { UNIT: 100 },
    GetRoomEngine: () => ({ getRoomObjects: () => [...state.users.keys()].map((id) => ({ id })) })
}));
vi.mock('../../../api', () => ({
    RoomObjectItem,
    CanOpenUserChooser: () => state.allowed,
    GetRoomSession: () => ({ roomId: 1, controllerLevel: state.level, userDataManager: { getUserDataByIndex: (id: number) => state.users.get(id) } })
}));
vi.mock('../../events', () => ({
    useMessageEvent: (_type: unknown, handler: NonNullable<typeof state.configured>) => {
        state.configured = handler;
    }
}));
vi.mock('../engine', () => ({
    useUserAddedEvent: (_enabled: boolean, callback: (event: { id: number; category: number }) => void) => {
        state.added = callback;
    },
    useUserRemovedEvent: (_enabled: boolean, callback: (event: { id: number; category: number }) => void) => {
        state.removed = callback;
    }
}));

const { useUserChooserState } = await import('./useUserChooserState');

afterEach(cleanup);

beforeEach(() => {
    state.allowed = true;
    state.level = 0;
    state.users.clear();
});

describe('useUserChooserState (AIR UserChooserWidgetHandler)', () => {
    it('lists every room unit with user data, room index zero included, sorted by name', () => {
        [
            [1, 'Henk'],
            [2, 'Rover'],
            [3, 'Oldbot'],
            [4, 'Robo']
        ].forEach(([type, name], roomIndex) => {
            state.users.set(roomIndex, { roomIndex, type: type as number, name: name as string });
        });

        const { result } = renderHook(useUserChooserState);

        act(() => result.current.populateChooser());

        expect(result.current.items.map((item) => [item.id, item.name, item.type])).toEqual([
            [0, 'Henk', '1'],
            [2, 'Oldbot', '3'],
            [3, 'Robo', '4'],
            [1, 'Rover', '2']
        ]);
    });

    it('adds and removes pets and bots while open', () => {
        const { result } = renderHook(useUserChooserState);

        act(() => result.current.populateChooser());

        state.users.set(5, { roomIndex: 5, type: 2, name: 'Rex' });
        act(() => state.added({ id: 5, category: 100 }));
        expect(result.current.items.map((item) => item.type)).toEqual(['2']);

        act(() => state.removed({ id: 5, category: 100 }));
        expect(result.current.items).toEqual([]);
    });

    it('stays closed while the room disables the chooser for this visitor', () => {
        state.allowed = false;
        state.users.set(0, { roomIndex: 0, type: 1, name: 'Henk' });

        const { result } = renderHook(useUserChooserState);

        act(() => result.current.populateChooser());

        expect(result.current.items).toBeNull();
    });

    it('closes an open list when the room switches its chooser blocker on, except for rights holders', () => {
        state.users.set(0, { roomIndex: 0, type: 1, name: 'Henk' });

        const { result } = renderHook(useUserChooserState);
        const configure = (chooserDisabled: boolean) => act(() => state.configured?.({ getParser: () => ({ chooserDisabled }) }));

        act(() => result.current.populateChooser());
        configure(false);
        expect(result.current.items).toHaveLength(1);

        state.level = 1;
        configure(true);
        expect(result.current.items).toHaveLength(1);

        state.level = 0;
        configure(true);
        expect(result.current.items).toBeNull();
    });
});
