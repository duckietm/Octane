/* @vitest-environment jsdom */
import { GetLocalizationManager, GetRoomEngine, type IRoomSession, RoomObjectCategory } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ManagedHolder } from './WiredCreatorTools.types';
import {
    findFurniHolder,
    managedHolderInfoLines,
    managedHolderPanelTitle,
    permanentHolderInfoLines,
    variableManageCategoryHeader
} from './WiredVariableManage.helpers';

const holder = (type: ManagedHolder['type'], entityId: number, categoryLabel = 'User'): ManagedHolder => ({
    type,
    entityId,
    entityName: 'Test 1',
    categoryLabel,
    isPersisted: true
});

beforeEach(() => {
    vi.mocked(GetLocalizationManager).mockReturnValue({ getValueWithParameters: (key: string) => key } as never);
});

describe('the texts of the management windows', () => {
    it('names the window and the holder kind', () => {
        expect(managedHolderPanelTitle('furni')).toBe('Manage Furni Variables');
        expect(variableManageCategoryHeader('global')).toBe('Scope');
    });

    it('describes a player, and a pet or bot with its owner, whether in the room or not', () => {
        const permanent = { entityType: 1, entityId: 7, name: 'Test 1', figure: '', ownerId: 0, ownerName: '', variables: [] };

        expect(permanentHolderInfoLines(permanent)).toEqual(['Name: Test 1', 'User ID: 7']);
        expect(permanentHolderInfoLines({ ...permanent, entityType: 2, entityId: -14, ownerId: 9, ownerName: 'Test 2' })).toEqual([
            'Name: Test 1',
            'Pet ID: 7',
            'Owner: Test 2',
            'Owner ID: 9'
        ]);
        expect(permanentHolderInfoLines({ ...permanent, entityType: 4, entityId: -15 })[1]).toBe('Bot ID: 7');
    });

    it('describes a furni with its owner, and the room by its id', () => {
        const wall = { model: { getValue: () => 'Test 2' } };

        vi.mocked(GetRoomEngine).mockReturnValue({
            getRoomObject: (_room: number, _id: number, category: number) => (category === RoomObjectCategory.WALL ? wall : null)
        } as never);

        const roomSession = { roomId: 12 } as unknown as IRoomSession;

        expect(findFurniHolder(12, 3)).toEqual({ roomObject: wall, category: RoomObjectCategory.WALL });
        expect(managedHolderInfoLines(holder('furni', 3, 'Wall furni'), roomSession)).toEqual([
            'Furni type: Wall furni',
            'Name: Test 1',
            'Owner: Test 2',
            'Furni id: 3'
        ]);
        expect(managedHolderInfoLines(holder('global', 12, 'Room'), roomSession)).toEqual(['Scope: Room', 'Name: Room #12', 'Room id: 12']);
    });
});
