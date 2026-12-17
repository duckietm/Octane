/** The emulator refuses a group name that is blank or longer than this (GuildInputLimits). */
export const GROUP_NAME_MAX_LENGTH = 29;
/** The emulator refuses a group description longer than this. */
export const GROUP_DESCRIPTION_MAX_LENGTH = 254;

export const isBlankGroupName = (name: string | null | undefined): boolean => !(name ?? '').trim().length;

export const isGroupNameTooLong = (name: string | null | undefined): boolean => (name ?? '').length > GROUP_NAME_MAX_LENGTH;

export const isGroupDescriptionTooLong = (description: string | null | undefined): boolean => (description ?? '').length > GROUP_DESCRIPTION_MAX_LENGTH;
