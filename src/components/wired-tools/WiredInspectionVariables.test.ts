// @vitest-environment jsdom
import { GetLocalizationManager, GetRoomEngine, RoomObjectCategory, RoomObjectVariable } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildFurniInspectionVariables, buildRoomInspectionVariables, buildUserInspectionVariables } from './WiredInspectionVariables';

const roomObject = (values: Record<string, number>, id = 0) => ({ id, model: { getValue: (key: string) => values[key] } }) as never;
const valuesOf = (variables: { key: string; value: string }[]) => Object.fromEntries(variables.map((variable) => [variable.key, variable.value]));

beforeEach(() => {
    vi.mocked(GetLocalizationManager).mockReturnValue({ getValueWithParameters: (key: string) => key } as never);
    vi.mocked(GetRoomEngine).mockReturnValue({ getRoomObjects: () => [] } as never);
});

describe('the furni list of the inspection tab', () => {
    const input = {
        selectedFurni: { objectId: 12, category: RoomObjectCategory.FLOOR, info: { allowSit: true, tileSizeX: 2, tileSizeY: 1, ownerId: 4 } as never },
        selectedRoomObject: roomObject({ [RoomObjectVariable.FURNITURE_TYPE_ID]: 300, [RoomObjectVariable.FURNITURE_ALPHA_MULTIPLIER]: 0.5 }),
        selectedFurnitureData: { tileSizeZ: 1.25 } as never,
        selectedFurniLiveState: { positionX: 1, positionY: 2, altitude: 50, rotation: 4, state: 3 },
        getFurniLiveState: () => null,
        selectedFurniRuntimeState: null,
        wallItemOffset: null,
        canEditInspection: true,
        selectedFurniCustomVariableDefinitions: [{ itemId: 9, name: 'points', hasValue: true }],
        selectedFurniAssignmentMap: new Map([[9, { value: 70 }]])
    };

    it('lists the custom variables first, then the built-in values, flags and size', () => {
        const variables = buildFurniInspectionVariables(input);

        expect(variables[0]).toEqual({ key: 'points', value: '70', editable: true });
        expect(valuesOf(variables)).toMatchObject({
            '@id': '12',
            '@class_id': '300',
            '@height': '125',
            '@state': '3',
            '@rotation': '4',
            '@opacity': '50',
            '@gravity': '0',
            '@type': '0',
            '@can_sit_on': '',
            '@dimensions.x': '2',
            '@owner_id': '4'
        });
        expect(variables.some((variable) => variable.key === '@wallitem_offset')).toBe(false);
    });

    it('takes gravity from the server when it answered for this furni, and is empty without a room object', () => {
        const variables = buildFurniInspectionVariables({
            ...input,
            selectedFurniRuntimeState: { itemId: 12, value: 1, supported: true },
            wallItemOffset: '5,6'
        });

        expect(valuesOf(variables)['@gravity']).toBe('1');
        expect(valuesOf(variables)['@wallitem_offset']).toBe('5,6');
        expect(buildFurniInspectionVariables({ ...input, selectedRoomObject: null })).toEqual([]);
    });
});

describe('the user list of the inspection tab', () => {
    it('reads rights, actions and the place of a user, and names the id after the kind', () => {
        const variables = buildUserInspectionVariables({
            selectedUser: {
                kind: 'user',
                roomIndex: 2,
                userId: 55,
                gender: 'F',
                level: 0,
                achievementScore: 900,
                isHC: true,
                roomEntryMethod: 'door'
            } as never,
            selectedUserLiveState: { positionX: 4, positionY: 5, altitude: 0, direction: 6 },
            getUserLiveState: () => null,
            selectedUserRoomObject: roomObject({
                [RoomObjectVariable.FIGURE_FLAT_CONTROL]: 4,
                [RoomObjectVariable.FIGURE_DANCE]: 2,
                [RoomObjectVariable.FIGURE_EXPRESSION]: 5
            }),
            roomSession: { roomId: 1, ownRoomIndex: 0 } as never,
            canEditSelectedUser: true,
            isTrading: true,
            tradeOwnUser: { userId: 1 },
            tradeOtherUser: { userId: 55 },
            selectedUserCustomVariableDefinitions: [],
            selectedUserAssignmentMap: new Map()
        });

        expect(valuesOf(variables)).toMatchObject({
            '@index': '2',
            '@type': '1',
            '@gender': '1',
            '@level': '4',
            '@is_hc': '',
            '@has_rights': '',
            '@is_owner': '',
            '@is_trading': '',
            '@dance': '2 (Dance 2)',
            '@is_idle': '',
            '@direction': '6',
            '@room_entry.method': '1 (door)',
            '@user_id': '55'
        });
    });

    it('names a bot by its positive id and lists nothing without a selection', () => {
        const variables = buildUserInspectionVariables({
            selectedUser: { kind: 'bot', roomIndex: 8, userId: -31, gender: 'M', level: 0 } as never,
            selectedUserLiveState: null,
            getUserLiveState: () => ({ positionX: 0, positionY: 0, altitude: 0, direction: 0 }),
            selectedUserRoomObject: null,
            roomSession: null,
            canEditSelectedUser: false,
            isTrading: false,
            tradeOwnUser: null,
            tradeOtherUser: null,
            selectedUserCustomVariableDefinitions: [],
            selectedUserAssignmentMap: new Map()
        });

        expect(valuesOf(variables)).toMatchObject({ '@type': '4', '@bot_id': '31', '@gender': '0' });
        expect(buildUserInspectionVariables({ selectedUser: null } as never)).toEqual([]);
    });
});

describe('the room list of the inspection tab', () => {
    it('counts furni and users, ticks the wired timer and reads the hotel clock', () => {
        vi.mocked(GetRoomEngine).mockReturnValue({
            getRoomObjects: (_: number, category: number) => (category === RoomObjectCategory.UNIT ? [roomObject({}, 1), roomObject({}, 2)] : [roomObject({})])
        } as never);
        const roomSession = {
            roomId: 77,
            groupId: 3,
            hotelTimeZone: 'UTC',
            hotelTimeSnapshotMs: Date.UTC(2026, 11, 2, 10, 30),
            hotelTimeSyncMs: 1_000,
            userDataManager: { getUserDataByIndex: (index: number) => ({ type: index === 1 ? 'mock:RoomObjectType:USER' : 'bot' }) }
        } as never;

        const variables = buildRoomInspectionVariables({
            roomSession,
            now: 61_000,
            roomEnteredAt: 1_000,
            canEditInspection: false,
            roomCustomVariableDefinitions: [
                { itemId: 5, name: 'round' },
                { itemId: 6, name: 'unset' }
            ],
            inspectedRoomValues: new Map([[5, 3]])
        });

        expect(variables[0]).toEqual({ key: 'round', value: '3', editable: false });
        expect(variables.some((variable) => variable.key === 'unset')).toBe(false);
        expect(valuesOf(variables)).toMatchObject({
            '@furni_count': '2',
            '@user_count': '1',
            '@wired_timer': '120',
            '@room_id': '77',
            '@group_id': '3',
            '@current_time.hour_of_day': '10',
            '@current_time.minute_of_hour': '31',
            '@current_time.day_of_week': '3 (Wednesday)',
            '@current_time.month_of_year': '12 (December)',
            '@current_time.year': '2026'
        });
        expect(
            buildRoomInspectionVariables({
                roomSession: null,
                now: 0,
                roomEnteredAt: 0,
                canEditInspection: false,
                roomCustomVariableDefinitions: [],
                inspectedRoomValues: new Map()
            })
        ).toEqual([]);
    });
});
