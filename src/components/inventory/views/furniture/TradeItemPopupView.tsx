import type { ComponentProps, FC } from 'react';
import { FurniCategory, type GroupItem, LocalizeText, localizeWithFallback } from '../../../../api';
import { getInventoryPhoto, isPhotoItem } from '../../../../api/inventory/InventoryPhoto';
import { LayoutFurniImageView, LayoutLimitedEditionCompactPlateView } from '../../../../common';
import { Hint } from '../../../../common/Tooltip';
import { useDiscSong } from '../../../../hooks/inventory/useDiscSong';

const TradeItemPopupContent: FC<{ group: GroupItem }> = ({ group }) => {
    const song = useDiscSong(group);
    const item = group.getLastItem();
    const stuffData = group.stuffData;
    const photoUrl = isPhotoItem(item) ? getInventoryPhoto(item).url : '';
    let name = group.name;

    if (song) name = localizeWithFallback('songdisc.info', `${song.name} by ${song.creator}`, ['name', 'author'], [song.name, song.creator]);

    if (group.category === FurniCategory.ECOTRON_BOX && item?.creationYear > 0) {
        name = `${name} ${new Date(item.creationYear, item.creationMonth - 1, item.creationDay).toLocaleDateString()}`;
    }

    return (
        <div className="octane-trade-popup">
            <div className="octane-trade-popup__name">{name}</div>
            {!!stuffData?.chestName && <div className="octane-trade-popup__chest">{stuffData.chestName}</div>}
            {photoUrl ? (
                <img alt="" className="octane-trade-popup__photo" src={photoUrl} />
            ) : (
                <LayoutFurniImageView
                    className="octane-trade-popup__image"
                    extraData={group.isWallItem ? (stuffData?.getLegacyString() ?? '') : String(group.extra)}
                    objectData={group.isWallItem ? null : stuffData}
                    productClassId={group.type}
                    productType={group.isWallItem ? 'i' : 's'}
                />
            )}
            {stuffData?.uniqueNumber > 0 && (
                <LayoutLimitedEditionCompactPlateView uniqueNumber={stuffData.uniqueNumber} uniqueSeries={stuffData.uniqueSeries} />
            )}
        </div>
    );
};

/** AIR ItemPopupCtrl: the name and the large picture of a furni on the trade table while the mouse is on it. */
export const TradeItemPopupView: FC<{ group: GroupItem; children: ComponentProps<typeof Hint>['children'] }> = ({ group, children }) => (
    <Hint className="octane-trade-popup-bubble" content={<TradeItemPopupContent group={group} />}>
        {children}
    </Hint>
);

/** The popup of the coins that credit furni are worth to the one who receives them (AIR CreditTradingItem). */
export const TradeCoinsPopupView: FC<{ children: ComponentProps<typeof Hint>['children'] }> = ({ children }) => (
    <Hint content={LocalizeText('purse_coins')}>{children}</Hint>
);
