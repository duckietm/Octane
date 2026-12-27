import { RoomControllerLevel } from '@octane/renderer';

/** AIR RoomEventViewCtrl: the event window takes a name of 25 and a description of 100 characters. */
export const ROOM_EVENT_NAME_MAX_LENGTH = 25;
export const ROOM_EVENT_DESCRIPTION_MAX_LENGTH = 100;

/** RoomAdError codes: which of the two texts had its words filtered. */
export const ROOM_AD_ERROR_NAME = 0;
export const ROOM_AD_ERROR_DESCRIPTION = 1;

/**
 * Who may start, edit, extend and end the event of a room: rights holders, group admins, the owner and staff who
 * control the room. A group member who may only decorate (controller level 2) may not, as in AIR RoomEventInfoCtrl.
 */
export const CanManageRoomEvent = (controllerLevel: number): boolean =>
    controllerLevel >= RoomControllerLevel.GUEST && controllerLevel !== RoomControllerLevel.GUILD_MEMBER;
