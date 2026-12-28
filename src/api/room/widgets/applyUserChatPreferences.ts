import type { IRoomChatSettings } from '../../navigator';

const NORMAL = 1;

/** The player's own choice of a normal width or speed; a stored 1 means "Room default". */
export const CHAT_OWN_NORMAL = 3;

/** What the player picked, or the room's value when they left it on "Room default" (or the value is unknown). */
const ownOrRoom = (own: number, room: number): number => {
    if (own === CHAT_OWN_NORMAL) return NORMAL;

    return own === 0 || own === 2 ? own : room;
};

export const applyUserChatPreferences = (room: IRoomChatSettings, bubbleWidth: number, scrollSpeed: number): IRoomChatSettings => {
    if (!room) return room;

    const weight = ownOrRoom(bubbleWidth, room.weight);
    const speed = ownOrRoom(scrollSpeed, room.speed);

    return weight === room.weight && speed === room.speed ? room : { ...room, weight, speed };
};
