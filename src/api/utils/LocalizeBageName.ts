import { GetLocalizationManager } from '@octane/renderer';

export const LocalizeBadgeName = (key: string) => {
    let badgeName = GetLocalizationManager().getBadgeName(key);

    if (!badgeName?.length) badgeName = `badge_name_${key}`;

    return badgeName;
};
