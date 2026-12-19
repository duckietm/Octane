// @vitest-environment jsdom
import {
    FurnitureMultiStateComposer,
    GetRoomEngine,
    RoomObjectCategory,
    UpdateFurniturePositionComposer,
    WiredFurniRuntimeStateRequestComposer,
    WiredUserInspectMoveComposer
} from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commitInspectionVariableEdit, type InspectionVariableEdit } from './WiredInspectionEdit';

const sent = vi.hoisted(() => [] as unknown[]);

vi.mock('../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: (composer: unknown) => sent.push(composer) }));

const furniState = { positionX: 3, positionY: 4, altitude: 100, rotation: 2, state: 0 };
const userState = { positionX: 5, positionY: 6, altitude: 0, direction: 4 };

const edit = (overrides: Partial<InspectionVariableEdit>): InspectionVariableEdit => ({
    inspectionType: 'furni',
    editingVariable: '@position_x',
    editingValue: '',
    roomId: 7,
    roomCustomVariableDefinitionMap: new Map(),
    inspectedRoomValues: new Map(),
    updateRoomVariableValue: vi.fn(),
    selectedUser: null,
    selectedUserHolderKey: 0,
    selectedUserCustomVariableDefinitionMap: new Map(),
    selectedUserAssignmentMap: new Map(),
    selectedUserLiveState: userState,
    getUserLiveState: () => userState,
    setSelectedUserLiveState: vi.fn(),
    updateUserVariableValue: vi.fn(),
    selectedFurni: { objectId: 11, category: RoomObjectCategory.FLOOR, info: null },
    selectedRoomObject: { model: { getValue: () => 1, setValue: vi.fn() }, getLocation: () => null } as never,
    selectedFurniCustomVariableDefinitionMap: new Map(),
    selectedFurniAssignmentMap: new Map(),
    selectedFurniRuntimeState: null,
    selectedFurniLiveState: furniState,
    getFurniLiveState: () => furniState,
    setSelectedFurniLiveState: vi.fn(),
    parsedWallLocation: null,
    updateFurniVariableValue: vi.fn(),
    bumpFurniInternalRevision: vi.fn(),
    refreshObjectInspection: vi.fn(),
    ...overrides
});

beforeEach(() => {
    sent.length = 0;
});

describe('committing a value typed in the inspection tab', () => {
    it('sets a room variable through the store and re-reads the inspection, but not when nothing changed', () => {
        const updateRoomVariableValue = vi.fn();
        const refreshObjectInspection = vi.fn();
        const roomCustomVariableDefinitionMap = new Map([['score', { itemId: 40 }]]);
        const inspectedRoomValues = new Map([[40, 5]]);

        expect(
            commitInspectionVariableEdit(
                edit({
                    inspectionType: 'global',
                    editingVariable: 'score',
                    editingValue: '9',
                    roomCustomVariableDefinitionMap,
                    inspectedRoomValues,
                    updateRoomVariableValue,
                    refreshObjectInspection
                })
            )
        ).toBe(true);
        expect(updateRoomVariableValue).toHaveBeenCalledWith(40, 9);
        expect(refreshObjectInspection).toHaveBeenCalledOnce();

        expect(
            commitInspectionVariableEdit(
                edit({
                    inspectionType: 'global',
                    editingVariable: 'score',
                    editingValue: '5',
                    roomCustomVariableDefinitionMap,
                    inspectedRoomValues,
                    updateRoomVariableValue
                })
            )
        ).toBe(true);
        expect(updateRoomVariableValue).toHaveBeenCalledOnce();
    });

    it('refuses a read-only room variable and text that is no number', () => {
        const updateRoomVariableValue = vi.fn();

        expect(
            commitInspectionVariableEdit(
                edit({
                    inspectionType: 'global',
                    editingVariable: 'ro',
                    editingValue: '3',
                    roomCustomVariableDefinitionMap: new Map([['ro', { itemId: 1, isReadOnly: true }]]),
                    updateRoomVariableValue
                })
            )
        ).toBe(true);
        expect(
            commitInspectionVariableEdit(
                edit({
                    inspectionType: 'global',
                    editingVariable: 'x',
                    editingValue: 'abc',
                    roomCustomVariableDefinitionMap: new Map([['x', { itemId: 2 }]]),
                    updateRoomVariableValue
                })
            )
        ).toBe(true);
        expect(updateRoomVariableValue).not.toHaveBeenCalled();
    });

    it('moves a user: walks the avatar locally, tells the server and keeps the new place', () => {
        const updateRoomObjectUserLocation = vi.fn();
        vi.mocked(GetRoomEngine).mockReturnValue({ getRoomObject: () => null, updateRoomObjectUserLocation } as never);
        const setSelectedUserLiveState = vi.fn();
        const selectedUser = { kind: 'user', roomIndex: 3 } as never;

        expect(
            commitInspectionVariableEdit(
                edit({ inspectionType: 'user', selectedUser, editingVariable: '@direction', editingValue: '10', setSelectedUserLiveState })
            )
        ).toBe(true);

        expect(updateRoomObjectUserLocation).toHaveBeenCalledOnce();
        expect(sent).toEqual([new WiredUserInspectMoveComposer(3, 5, 6, 2)]);
        expect(setSelectedUserLiveState).toHaveBeenCalledWith({ ...userState, direction: 2 });
    });

    it("moves a floor furni to a new tile, with its altitude in the server's units", () => {
        const setSelectedFurniLiveState = vi.fn();

        expect(commitInspectionVariableEdit(edit({ editingVariable: '@position_x', editingValue: '8', setSelectedFurniLiveState }))).toBe(true);

        expect(sent).toEqual([new UpdateFurniturePositionComposer(11, 8, 4, 10000, 2)]);
        expect(setSelectedFurniLiveState).toHaveBeenCalledOnce();
    });

    it('sends a new state, opacity and gravity, and nothing when the value is the current one', () => {
        expect(commitInspectionVariableEdit(edit({ editingVariable: '@state', editingValue: '3' }))).toBe(true);
        expect(sent.pop()).toEqual(new FurnitureMultiStateComposer(11, 3));

        expect(commitInspectionVariableEdit(edit({ editingVariable: '@opacity', editingValue: '40' }))).toBe(true);
        expect(sent.pop()).toEqual(new WiredFurniRuntimeStateRequestComposer(11, 1, '@opacity', 40));

        // Opacity is already 100 %: the model answers 1.
        expect(commitInspectionVariableEdit(edit({ editingVariable: '@opacity', editingValue: '100' }))).toBe(true);
        expect(sent).toEqual([]);

        const bumpFurniInternalRevision = vi.fn();
        expect(
            commitInspectionVariableEdit(
                edit({ editingVariable: '@gravity', editingValue: '0', selectedFurniRuntimeState: { itemId: 11, value: 1 }, bumpFurniInternalRevision })
            )
        ).toBe(true);
        expect(sent.pop()).toEqual(new WiredFurniRuntimeStateRequestComposer(11, 1, '@gravity', 0));
    });

    it('keeps the editor open while the furni has no room object yet', () => {
        expect(commitInspectionVariableEdit(edit({ selectedRoomObject: null, editingVariable: '@position_y', editingValue: '2' }))).toBe(false);
        expect(sent).toEqual([]);
    });
});
