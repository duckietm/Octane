import { RoomModerationSettings } from '@octane/renderer';

export type ModerationAction = 'mute' | 'kick' | 'ban';

/** AIR RoomSettingsCtrl: who may mute, kick and ban. Everyone is a choice for kicking only, the group's admins for a group room. */
export const moderationOptions = (action: ModerationAction, isGroupRoom: boolean): [number, string][] => {
    const options: [number, string][] = [
        [RoomModerationSettings.MODERATION_LEVEL_NONE, 'navigator.roomsettings.moderation.none'],
        [RoomModerationSettings.MODERATION_LEVEL_USER_WITH_RIGHTS, 'navigator.roomsettings.moderation.rights']
    ];

    if (action === 'kick') options.push([RoomModerationSettings.MODERATION_LEVEL_ALL, 'navigator.roomsettings.moderation.all']);

    if (isGroupRoom)
        options.push(
            [RoomModerationSettings.MODERATION_LEVEL_GROUP_ADMINS, 'navigator.roomsettings.moderation.group_admins'],
            [RoomModerationSettings.MODERATION_LEVEL_GROUP_ADMINS_AND_RIGHTS, 'navigator.roomsettings.moderation.group_admins_and_rights']
        );

    return options;
};

/** A room whose group is gone still holds a group choice: it shows as the same one without the admins, as the server saves it. */
export const shownModerationOption = (value: number, isGroupRoom: boolean): number => {
    if (isGroupRoom) return value;
    if (value === RoomModerationSettings.MODERATION_LEVEL_GROUP_ADMINS) return RoomModerationSettings.MODERATION_LEVEL_NONE;
    if (value === RoomModerationSettings.MODERATION_LEVEL_GROUP_ADMINS_AND_RIGHTS) return RoomModerationSettings.MODERATION_LEVEL_USER_WITH_RIGHTS;

    return value;
};
