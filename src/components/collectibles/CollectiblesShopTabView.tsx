import type { CollectibleShopOfferData } from '@octane/renderer';
import { type FC, useMemo, useState } from 'react';
import { collectiblesMarketplaceText, localizeWithFallback } from '../../api';
import stampIcon from '../../assets/images/collectibles/collectables_icon_curator_stamp_small.png';
import emeraldMidIcon from '../../assets/images/collectibles/pursearea_mid_emerald_icon.png';
import emeraldIcon from '../../assets/images/collectibles/pursearea_tiny_emerald_icon.png';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../common/ToggleButton';
import { chatStyleEasterEggName, groupShopOffers, SHOP_CATEGORY_FALLBACKS } from '../../hooks/collectibles/collectibles.helpers';
import { getCollectibleProductName, getEmeraldType, useCollectibles } from '../../hooks/collectibles/useCollectibles';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { useNotificationActions } from '../../hooks/notification';
import { CollectibleProductImageView } from './CollectibleProductImageView';
import { CollectiblePurchaseConfirmView } from './CollectiblePurchaseConfirmView';
import { CollectiblesLoadingView } from './CollectiblesLoadingView';
import { HandheldCollectiblesShopView } from './HandheldCollectiblesShopView';

/** An offer still has mints left (or no limit). */
const isAvailable = (offer: CollectibleShopOfferData): boolean => offer.mintLimit === -1 || offer.mintedCount < offer.mintLimit;

/** `ShopTab`: the shop's categories, the offers of the picked one, and the picked offer's preview and price. */
export const CollectiblesShopTabView: FC = () => {
    const {
        shopOffers = null,
        emeralds = 0,
        purchase = null,
        purchasePending = false
    } = useCollectibles('shopOffers', 'emeralds', 'purchase', 'purchasePending');
    const { simpleAlert = null } = useNotificationActions();
    const [categoryKey, setCategoryKey] = useState<string>(null);
    const [selectedCode, setSelectedCode] = useState<string>(null);
    const [picks, setPicks] = useState(1);
    const [confirming, setConfirming] = useState<CollectibleShopOfferData | null>(null);
    const groups = useMemo(() => groupShopOffers(shopOffers ?? []), [shopOffers]);
    const group = groups.find((entry) => entry.categoryKey === categoryKey) ?? groups[0] ?? null;
    const offer: CollectibleShopOfferData = group?.offers.find((entry) => entry.productCode === selectedCode) ?? group?.offers[0] ?? null;
    const isHandheld = useIsHandheld();

    if (shopOffers === null) return <CollectiblesLoadingView />;

    if (!groups.length) {
        return <div className="octane-collectibles-empty">{localizeWithFallback('collectibles.shop.empty', 'There is nothing for sale right now.')}</div>;
    }

    /** `ShopTab.onClickBuy`: too few emeralds is an alert, otherwise the purchase is confirmed first. */
    const buy = () => {
        if (!offer) return;

        if (emeralds < offer.emeraldPrice) {
            const currency = collectiblesMarketplaceText('inventory.marketplace.currency.emeralds');

            simpleAlert?.(
                localizeWithFallback(
                    'catalog.alert.notenough.activitypoints.description',
                    'You do not have enough %currencyname%.',
                    ['currencyname'],
                    [currency]
                ),
                null,
                null,
                null,
                localizeWithFallback('catalog.alert.notenough.activitypoints.title', 'Not enough %currencyname%', ['currencyname'], [currency])
            );
            return;
        }

        setConfirming(offer);
    };

    const pick = (productCode: string) => {
        setPicks((current) => (productCode === offer?.productCode ? current + 1 : 1));
        setSelectedCode(productCode);
    };
    const pickCategory = (key: string) => {
        setPicks(1);
        setCategoryKey(key);
        setSelectedCode(null);
    };
    const chatName = chatStyleEasterEggName(picks);
    const confirmation = confirming && (
        <CollectiblePurchaseConfirmView
            amount={confirming.emeraldPrice}
            currencyIcon={emeraldMidIcon}
            currencyType={getEmeraldType()}
            name={getCollectibleProductName(confirming.product)}
            preview={<CollectibleProductImageView product={confirming.product} />}
            uniqueKey="collectibles-shop-confirm"
            onCancel={() => setConfirming(null)}
            onConfirm={() => {
                purchase?.(confirming);
                setConfirming(null);
            }}
        />
    );

    if (isHandheld) {
        return (
            <>
                <HandheldCollectiblesShopView
                    chatName={chatName}
                    categoryKey={group?.categoryKey ?? null}
                    groups={groups}
                    isAvailable={isAvailable}
                    offer={offer}
                    purchasePending={purchasePending}
                    onBuy={buy}
                    onCategory={pickCategory}
                    onSelect={pick}
                />
                {confirmation}
            </>
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-collectibles-split" data-testid="collectibles-shop">
                <div className="octane-collectibles-side">
                    <div className="octane-collectibles-navigation is-tall">
                        {groups.map((entry) => (
                            <ToggleButton
                                key={entry.categoryKey}
                                className={`octane-collectibles-navigation-item${group?.categoryKey === entry.categoryKey ? ' is-active' : ''}`}
                                pressed={group?.categoryKey === entry.categoryKey}
                                onClick={() => pickCategory(entry.categoryKey)}
                            >
                                <span className="octane-collectibles-navigation-title">
                                    {localizeWithFallback(entry.categoryKey, SHOP_CATEGORY_FALLBACKS[entry.categoryKey] ?? entry.categoryKey)}
                                </span>
                            </ToggleButton>
                        ))}
                    </div>
                </div>
                <div className="octane-collectibles-collection">
                    <div className="octane-collectibles-preview is-shop">
                        <div className="octane-collectibles-preview-star" />
                        <div className="octane-collectibles-preview-image">
                            {offer && <CollectibleProductImageView chatName={chatName} product={offer.product} />}
                        </div>
                        {offer && (
                            <>
                                <div className="octane-collectibles-preview-name" data-testid="collectibles-shop-name">
                                    {getCollectibleProductName(offer.product)}
                                </div>
                                <div className="octane-collectibles-buy-bar">
                                    {offer.mintLimit > 0 && (
                                        <span className="octane-collectibles-mint-limit" data-testid="collectibles-mint-limit">
                                            {`${offer.mintedCount}/${offer.mintLimit}`}
                                            <img alt="" draggable={false} src={stampIcon} />
                                        </span>
                                    )}
                                    <span className="octane-collectibles-price">
                                        {offer.emeraldPrice}
                                        <img alt="" draggable={false} src={emeraldMidIcon} />
                                    </span>
                                    <BaseButton className="octane-collectibles-button is-green" disabled={!isAvailable(offer) || purchasePending} onClick={buy}>
                                        {localizeWithFallback('generic.buy', 'Buy')}
                                    </BaseButton>
                                </div>
                            </>
                        )}
                    </div>
                    <div className="octane-collectibles-item-grid">
                        {group?.offers.map((entry) => (
                            <ToggleButton
                                key={entry.productCode}
                                aria-label={getCollectibleProductName(entry.product)}
                                className={`octane-collectibles-item${offer?.productCode === entry.productCode ? ' is-selected' : ''}`}
                                pressed={offer?.productCode === entry.productCode}
                                onClick={() => pick(entry.productCode)}
                            >
                                <CollectibleProductImageView icon product={entry.product} />
                                <span className="octane-collectibles-item-price">
                                    {entry.emeraldPrice}
                                    <img alt="" draggable={false} src={emeraldIcon} />
                                </span>
                            </ToggleButton>
                        ))}
                    </div>
                </div>
                {confirmation}
            </div>
        </NativeTextTree>
    );
};
