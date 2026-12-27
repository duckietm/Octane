import type { FC } from 'react';
import { GetConfigurationValue, localizeWithFallback } from '../../../../api';
import { getBadgeDisplayPlate, getBadgeDisplayRarityLine } from '../../../../api/badges/badgeDisplayPlate';
import { LayoutTrophyView } from '../../../../common';
import { useFurnitureBadgeDisplayWidget } from '../../../../hooks';
import '../../../../css/room/FurniWindowsAAir.css';

export const FurnitureBadgeDisplayView: FC = () => {
    const {
        objectId = -1,
        badgeName = '',
        badgeDesc = '',
        date = '',
        senderName = '',
        isResolution = false,
        rarity = null,
        onClose = null
    } = useFurnitureBadgeDisplayWidget();

    if (objectId === -1) return null;

    if (isResolution) {
        return (
            <LayoutTrophyView
                color="1"
                date={date}
                message={localizeWithFallback(
                    'resolution.engraving.text',
                    'For completing the resolution %badgename%.%badgedesc%',
                    ['badgename', 'badgedesc'],
                    [` ${badgeName}`, badgeDesc ? `\n${badgeDesc}` : '']
                ).replace(/ {2,}/g, ' ')}
                senderName={senderName}
                onCloseClick={onClose}
            />
        );
    }

    const uncommonEnabled = GetConfigurationValue<boolean>('badge_rarity.uncommon', false) === true;
    const { color, tint } = getBadgeDisplayPlate(rarity?.tier ?? 0, uncommonEnabled);

    return (
        <LayoutTrophyView
            color={color}
            customTitle={badgeName}
            date={date}
            message={rarity ? `${badgeDesc}\n\n${getBadgeDisplayRarityLine(rarity.tier, rarity.ownerCount, uncommonEnabled)}` : badgeDesc}
            senderName={senderName}
            tint={tint}
            title={localizeWithFallback('widget.furni.badge_display.title', 'Badge Display')}
            onCloseClick={onClose}
        />
    );
};
