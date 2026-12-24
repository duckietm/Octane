import { GetConfigurationValue } from '../octane';
import { getCachedBadgeRarityStat } from './BadgeLeaderboardApi';
import { BadgeRarityTier, getBadgeRarityFromPacket, getBadgeRarityTier, isBadgeRarityStandaloneTier } from './badgeRarity';

/** The rarity group the badge filter puts a badge in: rare and higher stand alone, the rest is common. */
export const badgeRarityGroup = (badgeCode: string): number => {
    const tier = getBadgeRarityFromPacket(badgeCode)?.tier ?? getBadgeRarityTier(getCachedBadgeRarityStat(badgeCode)?.rarity);

    return isBadgeRarityStandaloneTier(tier, GetConfigurationValue<boolean>('badge_rarity.uncommon', false) === true) ? tier : BadgeRarityTier.COMMON;
};

/** AIR BadgesView.getAvailableBadgeRarityFilterIds: only the groups the user has a badge of. */
export const ownedBadgeRarityGroups = (badgeCodes: readonly string[]): number[] => [...new Set(badgeCodes.map(badgeRarityGroup))].sort((a, b) => a - b);
