import type { FriendCategoryData } from '@octane/renderer';

export class MessengerSettings {
    constructor(
        public userFriendLimit: number = 0,
        public normalFriendLimit: number = 0,
        public extendedFriendLimit: number = 0,
        public categories: FriendCategoryData[] = []
    ) {}
}

/**
 * The limits after Habbo Club started or ended while the player is online. The hotel sends them once, at sign-in, so a
 * new member's list stayed full at the normal limit until the next one.
 */
export const withClubFriendLimit = (settings: MessengerSettings, isClub: boolean): MessengerSettings => {
    if (!settings) return settings;

    const { userFriendLimit, normalFriendLimit, extendedFriendLimit, categories } = settings;
    let limit = userFriendLimit;

    if (isClub) limit = Math.max(userFriendLimit, extendedFriendLimit);
    else if (userFriendLimit === extendedFriendLimit) limit = normalFriendLimit;

    return limit === userFriendLimit ? settings : new MessengerSettings(limit, normalFriendLimit, extendedFriendLimit, categories);
};
