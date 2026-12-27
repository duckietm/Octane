import { localizeWithFallback } from '../utils/localizeWithFallback';
import {
    BadgeRarityTier,
    badgeRarityColorToCss,
    formatBadgeOwnerCount,
    getBadgeRarityDisplayColor,
    getBadgeRarityLabelKey,
    isBadgeRarityStandaloneTier,
    shouldShowBadgeOwnerCount
} from './badgeRarity';

/** AIR `getBackgroundLighteningFactor`: how far each tier's colour is lightened before it tints the silver plate. */
const LIGHTENING_BY_TIER: Record<number, number> = {
    [BadgeRarityTier.UNCOMMON]: 0.25,
    [BadgeRarityTier.RARE]: 0.3,
    [BadgeRarityTier.EPIC]: 0.35,
    [BadgeRarityTier.MYTHICAL]: 0.4,
    [BadgeRarityTier.LEGENDARY]: 0.45
};

/** The plate of a badge display: gold for a unique badge, silver for any other, tinted by a rarity of its own. */
export const getBadgeDisplayPlate = (tier: number, uncommonEnabled: boolean): { color: string; tint: string | null } => {
    if (tier === BadgeRarityTier.UNIQUE) return { color: '1', tint: null };

    const factor = LIGHTENING_BY_TIER[tier];

    if (factor === undefined || !isBadgeRarityStandaloneTier(tier, uncommonEnabled)) return { color: '2', tint: null };

    const source = getBadgeRarityDisplayColor(tier, uncommonEnabled);
    const lighten = (channel: number) => channel + Math.floor((255 - channel) * factor);
    const tint = (lighten((source >> 16) & 0xff) << 16) | (lighten((source >> 8) & 0xff) << 8) | lighten(source & 0xff);

    return { color: '2', tint: badgeRarityColorToCss(tint) };
};

/** The last line of the engraving: "Rare Badge - Owned by 12 players"; the count only shows while it says something. */
export const getBadgeDisplayRarityLine = (tier: number, ownerCount: number, uncommonEnabled: boolean): string => {
    const labelKey = getBadgeRarityLabelKey(tier, uncommonEnabled);
    const labelName = labelKey.split('.').pop() ?? '';
    const label = localizeWithFallback(labelKey, labelName.charAt(0).toUpperCase() + labelName.slice(1));
    const badge = localizeWithFallback('badge.rarity.badge', '%rarity% Badge', ['rarity'], [label]);

    if (!shouldShowBadgeOwnerCount(ownerCount)) return badge;

    return `${badge} - ${localizeWithFallback('badge.owner_count', 'Owned by %count% players', ['count'], [formatBadgeOwnerCount(ownerCount)])}`;
};
