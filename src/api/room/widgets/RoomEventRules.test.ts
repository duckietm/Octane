import { describe, expect, it } from 'vitest';
import { CanManageRoomEvent } from './RoomEventRules';

describe('CanManageRoomEvent (AIR RoomEventInfoCtrl)', () => {
    it('lets rights holders, group admins, the owner and staff manage the event, not visitors or decorating members', () => {
        expect([0, 1, 2, 3, 4, 5].map(CanManageRoomEvent)).toEqual([false, true, false, true, true, true]);
    });
});
