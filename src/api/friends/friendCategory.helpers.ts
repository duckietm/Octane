import type { FriendCategoryData } from '@octane/renderer';
import { MessengerSettings } from './MessengerSettings';

export const withUpdatedFriendCategories = (settings: MessengerSettings, categories: FriendCategoryData[]): MessengerSettings => {
    if (!settings) return settings;

    return new MessengerSettings(settings.userFriendLimit, settings.normalFriendLimit, settings.extendedFriendLimit, [...(categories ?? [])]);
};
