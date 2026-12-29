/* @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, selected, furniInfo } = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    selected: { handler: null as ((event: { id: number; category: number }) => void) | null },
    furniInfo: vi.fn()
}));

vi.mock('@octane/renderer', async (importOriginal) => {
    const packet = (name: string) => ({ [name]: class {} })[name];

    return {
        ...(await importOriginal<Record<string, unknown>>()),
        FigureUpdateEvent: packet('FigureUpdateEvent'),
        FurnitureFloorAddEvent: packet('FurnitureFloorAddEvent'),
        FurnitureWallUpdateEvent: packet('FurnitureWallUpdateEvent'),
        RoomUnitInfoEvent: packet('RoomUnitInfoEvent')
    };
});
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    AvatarInfoUtilities: { getFurniInfo: furniInfo }
}));
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler)
}));
vi.mock('../rooms/engine/useObjectSelectedEvent', () => ({
    useObjectSelectedEvent: (handler: (event: { id: number; category: number }) => void) => {
        selected.handler = handler;
    }
}));

import { FurnitureFloorAddEvent, type IRoomSession, RoomObjectCategory, RoomObjectType } from '@octane/renderer';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useWiredInspectionSelection } from './useWiredInspectionSelection';

const users: Record<number, { type: number; name: string; figure: string; webID: number }> = {
    3: { type: RoomObjectType.USER, name: 'Test 1', figure: 'hr-1', webID: 30 },
    4: { type: RoomObjectType.PET, name: 'Test 2', figure: '1 2 3', webID: 40 }
};
const roomSession = { roomId: 9, userDataManager: { getUserDataByIndex: (index: number) => users[index] ?? null } } as unknown as IRoomSession;
const store = () => useWiredCreatorToolsUiStore.getState();
const click = (id: number, category: number) => act(() => selected.handler?.({ id, category }));

beforeEach(() => {
    store().leaveRoom();
    store().setInspectionType('furni');
    furniInfo.mockImplementation((id: number) => ({ id, name: `furni ${id}` }));
});

afterEach(cleanup);

describe('useWiredInspectionSelection', () => {
    it('takes a click in the room only while the tab is on screen', () => {
        const { rerender } = renderHook(({ isViewing }) => useWiredInspectionSelection({ roomSession, isViewing }), { initialProps: { isViewing: false } });

        click(5, RoomObjectCategory.FLOOR);
        expect(store().selectedFurni).toBeNull();

        rerender({ isViewing: true });
        click(5, RoomObjectCategory.FLOOR);
        expect(store().selectedFurni?.objectId).toBe(5);
    });

    it('takes only what the chosen type is about', () => {
        renderHook(() => useWiredInspectionSelection({ roomSession, isViewing: true }));

        click(3, RoomObjectCategory.UNIT);
        expect(store().selectedUser).toBeNull();

        act(() => store().setInspectionType('user'));
        click(5, RoomObjectCategory.FLOOR);
        expect(store().selectedFurni).toBeNull();

        click(4, RoomObjectCategory.UNIT);
        expect(store().selectedUser).toMatchObject({ kind: 'pet', roomIndex: 4, userId: 40, posture: 'std' });
    });

    it('keeps what is pinned, but a pin on nothing does not lock the tab', () => {
        renderHook(() => useWiredInspectionSelection({ roomSession, isViewing: true }));

        act(() => store().setKeepSelected(true));
        click(5, RoomObjectCategory.FLOOR);
        click(6, RoomObjectCategory.FLOOR);
        expect(store().selectedFurni?.objectId).toBe(5);
    });

    it('a link shows its object, turns to its type and pins it', () => {
        const { result } = renderHook(() => useWiredInspectionSelection({ roomSession, isViewing: false }));

        act(() => result.current.inspectUser(3));
        expect(store()).toMatchObject({ inspectionType: 'user', keepSelected: true, selectedFurni: null });
        expect(store().selectedUser?.name).toBe('Test 1');

        act(() => result.current.inspectFurni(5, RoomObjectCategory.FLOOR));
        expect(store()).toMatchObject({ inspectionType: 'furni', selectedUser: null });
        expect(store().selectedFurni?.objectId).toBe(5);
    });

    it('looks again at a furni that was re-added in another colour', () => {
        const { result } = renderHook(() => useWiredInspectionSelection({ roomSession, isViewing: true }));

        click(5, RoomObjectCategory.FLOOR);
        act(() => handlers.get(FurnitureFloorAddEvent)?.({ getParser: () => ({ item: { itemId: 6 } }) }));
        expect(result.current.previewRevision).toBe(0);

        act(() => handlers.get(FurnitureFloorAddEvent)?.({ getParser: () => ({ item: { itemId: 5 } }) }));
        expect(result.current.previewRevision).toBe(1);
    });
});
