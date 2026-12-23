export const BuilderFurniPlaceableStatus = {
    OKAY: 0,
    MISSING_OFFER: 1,
    FURNI_LIMIT_REACHED: 2,
    NOT_IN_ROOM: 3,
    NOT_ROOM_OWNER: 4,
    GUILD_ROOM: 5,
    VISITORS_IN_ROOM: 6,
    NOT_GROUP_ADMIN: 7
} as const;

/** One of the status codes above: what `getBuilderFurniPlaceableStatus` answers. */
export type BuilderFurniPlaceableStatus = (typeof BuilderFurniPlaceableStatus)[keyof typeof BuilderFurniPlaceableStatus];
