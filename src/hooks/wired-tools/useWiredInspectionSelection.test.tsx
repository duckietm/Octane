/* @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, selected, sent, furniInfo } = vi.hoisted(() => ({
    handlers: new Map<unknown, Map<string, (event: unknown) => void>>(),
    selected: { handler: null as (event: { id: number; category: number }) => void },
    sent: [] as unknown[],
    furniInfo: vi.fn()
}));

vi.mock('@octane/renderer', async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const packet = (name: string) => ({ [name]: class {} })[name];

    return {
        ...actual,
        FigureUpdateEvent: packet('FigureUpdateEvent'),
        FurnitureFloorAddEvent: packet('FurnitureFloorAddEvent'),
        FurnitureFloorUpdateEvent: packet('FurnitureFloorUpdateEvent'),
        FurnitureWallUpdateEvent: packet('FurnitureWallUpdateEvent'),
        RoomUnitDanceEvent: packet('RoomUnitDanceEvent'),
        RoomUnitEffectEvent: packet('RoomUnitEffectEvent'),
        RoomUnitExpressionEvent: packet('RoomUnitExpressionEvent'),
        RoomUnitHandItemEvent: packet('RoomUnitHandItemEvent'),
        RoomUnitInfoEvent: packet('RoomUnitInfoEvent'),
        RoomUnitStatusEvent: packet('RoomUnitStatusEvent'),
        WiredFurniRuntimeStateEvent: packet('WiredFurniRuntimeStateEvent')
    };
});
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    AvatarInfoUtilities: { getFurniInfo: furniInfo },
    SendMessageComposer: (composer: unknown) => sent.push(composer)
}));
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
        // A hook can listen to one packet twice: keep the latest handler of each call site (its source text).
        if (!handlers.has(type)) handlers.set(type, new Map());
        handlers.get(type).set(handler.toString(), handler);
    }
}));
vi.mock('../rooms/engine/useObjectSelectedEvent', () => ({
    useObjectSelectedEvent: (handler: (event: { id: number; category: number }) => void) => {
        selected.handler = handler;
    }
}));

import {
    FurnitureFloorAddEvent,
    FurnitureFloorUpdateEvent,
    GetRoomEngine,
    RoomObjectCategory,
    RoomUnitDanceEvent,
    WiredFurniRuntimeStateEvent
} from '@octane/renderer';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useWiredInspectionSelection } from './useWiredInspectionSelection';

const roomObject = { getLocation: () => ({ x: 3, y: 4, z: 0.5 }), getDirection: () => ({ x: 90 }), getState: () => 1, model: { getValue: () => 0 } };
/** Hands a packet to every handler of it. */
const dispatch = (type: unknown, event: object) => {
    for (const handler of handlers.get(type)?.values() ?? []) handler(event);
};
const options = {
    roomSession: { roomId: 9, userDataManager: { getUserDataByIndex: () => null } } as never,
    isVisible: true,
    activeTab: 'inspection' as const,
    inspectionType: 'furni' as const,
    keepSelected: false
};

beforeEach(() => {
    vi.mocked(GetRoomEngine).mockReturnValue({ getRoomObject: () => roomObject } as never);
    furniInfo.mockImplementation((id: number) => ({ id, name: `furni ${id}` }));
});

afterEach(() => {
    // Unmount first: a hook still mounted re-renders on the store reset below, and that render can run after the
    // file's jsdom is gone ("window is not defined" in CI). Vitest runs without globals, so nothing unmounts on its own.
    cleanup();
    handlers.clear();
    useWiredCreatorToolsUiStore.setState({ selectedFurni: null, selectedFurniLiveState: null, selectedUser: null, selectedUserActionVersion: 0 });
});

describe('what the inspection tab looks at', () => {
    it('picks the furni clicked in the room with its place, turn and state', () => {
        renderHook(() => useWiredInspectionSelection(options));

        act(() => selected.handler({ id: 12, category: RoomObjectCategory.FLOOR }));

        const state = useWiredCreatorToolsUiStore.getState();
        expect(state.selectedFurni).toMatchObject({ objectId: 12, category: RoomObjectCategory.FLOOR });
        expect(state.selectedFurniLiveState).toEqual({ positionX: 3, positionY: 4, altitude: 50, rotation: 2, state: 1 });
    });

    it('keeps the selection while "keep selected" is on', () => {
        const { rerender } = renderHook((props) => useWiredInspectionSelection(props), { initialProps: options });

        act(() => selected.handler({ id: 12, category: RoomObjectCategory.FLOOR }));
        rerender({ ...options, keepSelected: true });
        act(() => selected.handler({ id: 13, category: RoomObjectCategory.FLOOR }));

        expect(useWiredCreatorToolsUiStore.getState().selectedFurni.objectId).toBe(12);
    });

    it('re-reads the furni when the server moves or re-adds it, and takes its gravity from the server', () => {
        const { result } = renderHook(() => useWiredInspectionSelection(options));

        act(() => selected.handler({ id: 12, category: RoomObjectCategory.FLOOR }));
        furniInfo.mockClear();

        act(() => dispatch(FurnitureFloorUpdateEvent, { getParser: () => ({ item: { itemId: 99 } }) }));
        expect(furniInfo).not.toHaveBeenCalled();

        act(() => dispatch(FurnitureFloorUpdateEvent, { getParser: () => ({ item: { itemId: 12 } }) }));
        expect(furniInfo).toHaveBeenCalledWith(12, RoomObjectCategory.FLOOR);

        const revision = result.current.furniInternalRevision;
        act(() => dispatch(FurnitureFloorAddEvent, { getParser: () => ({ item: { itemId: 12 } }) }));
        expect(result.current.furniInternalRevision).toBe(revision + 1);

        act(() => dispatch(WiredFurniRuntimeStateEvent, { getParser: () => ({ itemId: 12, key: '@gravity', value: 1, supported: true }) }));
        expect(result.current.selectedFurniRuntimeState).toEqual({ itemId: 12, key: '@gravity', value: 1, supported: true });
        expect(result.current.selectedRoomObject).toBe(roomObject);
    });

    it('counts an action of the inspected user so its values are read again', () => {
        useWiredCreatorToolsUiStore.setState({ selectedUser: { kind: 'user', roomIndex: 4 } as never });
        renderHook(() => useWiredInspectionSelection({ ...options, inspectionType: 'user' }));
        const before = useWiredCreatorToolsUiStore.getState().selectedUserActionVersion;

        act(() => dispatch(RoomUnitDanceEvent, { getParser: () => ({ unitId: 5 }) }));
        act(() => dispatch(RoomUnitDanceEvent, { getParser: () => ({ unitId: 4 }) }));

        expect(useWiredCreatorToolsUiStore.getState().selectedUserActionVersion).toBeGreaterThan(before);
    });
});
