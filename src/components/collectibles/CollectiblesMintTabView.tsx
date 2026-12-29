import { type CollectibleMintableData, type CollectibleMintTokenOfferData, GetSessionDataManager } from '@octane/renderer';
import { type FC, useEffect, useMemo, useState } from 'react';
import { FriendlyTime, localizeWithFallback, ProductTypeEnum } from '../../api';
import stampLarge from '../../assets/images/collectibles/collectables_icon_curator_stamp_large.png';
import stampSmall from '../../assets/images/collectibles/collectables_icon_curator_stamp_small.png';
import lockClosed from '../../assets/images/collectibles/collectables_lock_closed.png';
import lockOpen from '../../assets/images/collectibles/collectables_lock_open.png';
import tokenLarge from '../../assets/images/collectibles/minting_token_large.png';
import silverIcon from '../../assets/images/collectibles/pursearea_mid_silver_icon.png';
import { LayoutFurniIconImageView, LayoutFurniImageView, Select } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../common/ToggleButton';
import { canMint, mintableKey } from '../../hooks/collectibles/collectibles.helpers';
import { getSilverType, useCollectibles } from '../../hooks/collectibles/useCollectibles';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { useInventoryFurni } from '../../hooks/inventory/useInventoryFurni';
import { useNotificationActions } from '../../hooks/notification';
import { CollectiblePurchaseConfirmView } from './CollectiblePurchaseConfirmView';
import { CollectiblesLoadingView } from './CollectiblesLoadingView';
import { HandheldCollectiblesMintView } from './HandheldCollectiblesMintView';

const furniName = (mintable: CollectibleMintableData): string => {
    const data =
        mintable.itemType === 'i'
            ? GetSessionDataManager().getWallItemData(mintable.itemTypeId)
            : GetSessionDataManager().getFloorItemData(mintable.itemTypeId);

    return data?.name ?? `${mintable.itemTypeId}`;
};

/**
 * `MintInventoryListTab` ("Relics"): furni of the inventory that can be turned into a collectible, the
 * stamps they cost and the stamp packs sold for silver.
 */
export const CollectiblesMintTabView: FC = () => {
    const {
        mintables = null,
        mintTokens = null,
        mintTokenOffers = [],
        mintingEnabled = false,
        mintPending = false,
        purchasePending = false,
        activeWallet = null,
        silver = 0,
        buyMintTokens = null,
        mint = null
    } = useCollectibles(
        'mintables',
        'mintTokens',
        'mintTokenOffers',
        'mintingEnabled',
        'mintPending',
        'purchasePending',
        'activeWallet',
        'silver',
        'buyMintTokens',
        'mint'
    );
    const { groupItems = [], activate = null, deactivate = null } = useInventoryFurni('groupItems', 'activate', 'deactivate');
    const { showConfirm = null } = useNotificationActions();
    const [selectedKey, setSelectedKey] = useState('');
    const [confirming, setConfirming] = useState<CollectibleMintTokenOfferData | null>(null);
    const [offerIndex, setOfferIndex] = useState(0);
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const id = activate?.();

        return () => deactivate?.(id);
    }, [activate, deactivate]);

    useEffect(() => {
        const interval = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(interval);
    }, []);

    /** `_r39d569dc247ac7`: the inventory furni of the relic's type. */
    const ownedIds = useMemo(() => {
        const ids = new Map<string, number[]>();

        for (const group of groupItems) {
            const key = `${group.isWallItem ? 'i' : 's'}:${group.type}`;
            const list = ids.get(key) ?? [];

            for (const item of group.items) if (!item.rentable) list.push(item.id);

            ids.set(key, list);
        }

        return ids;
    }, [groupItems]);
    const isHandheld = useIsHandheld();

    if (mintables === null || mintTokens === null) return <CollectiblesLoadingView />;

    const idsOf = (mintable: CollectibleMintableData) => ownedIds.get(mintableKey(mintable)) ?? [];
    const selected = mintables.find((mintable) => mintableKey(mintable) === selectedKey) ?? mintables[0] ?? null;
    const offer = mintTokenOffers[offerIndex] ?? mintTokenOffers[0] ?? null;
    const owned = selected ? idsOf(selected).length : 0;
    const enabled = selected
        ? canMint({
              hasWallet: !!activeWallet,
              furniOwned: owned,
              tokens: mintTokens,
              price: selected.price,
              endTime: selected.endTime,
              mintingEnabled,
              pending: mintPending,
              now
          })
        : false;
    const timeLeft = selected && selected.startTime > 0 && selected.endTime > 0 ? Math.max(0, selected.endTime * 1000 - now) : null;
    const timeFraction = timeLeft === null ? 0 : Math.min(1, timeLeft / Math.max(1, (selected.endTime - selected.startTime) * 1000));

    const onCollect = () => {
        if (!selected) return;

        showConfirm?.(
            localizeWithFallback('shop.minting.confirm.description', 'Click below to add this relic to your inventory.'),
            () => {
                const ids = idsOf(selected);

                if (ids.length) mint?.(ids[0]);
            },
            null,
            localizeWithFallback('shop.minting.confirm.yes', 'Collect'),
            null,
            localizeWithFallback('shop.minting.confirm.title', 'Confirm you want to collect')
        );
    };

    const canBuyTokens = !!offer && offer.silverPrice <= silver && !purchasePending;

    const confirmation = confirming && (
        <CollectiblePurchaseConfirmView
            amount={confirming.silverPrice}
            currencyIcon={silverIcon}
            currencyType={getSilverType()}
            name={`${confirming.amount} ${localizeWithFallback('shop.minting.tokens', 'Stamps')}`}
            preview={<img alt="" draggable={false} src={tokenLarge} />}
            uniqueKey="collectibles-stamps-confirm"
            onCancel={() => setConfirming(null)}
            onConfirm={() => {
                buyMintTokens?.(confirming);
                setConfirming(null);
            }}
        />
    );

    if (isHandheld) {
        return (
            <>
                <HandheldCollectiblesMintView
                    canBuyTokens={canBuyTokens}
                    canCollect={enabled}
                    furniName={furniName}
                    mintables={mintables}
                    offerIndex={offerIndex}
                    ownedCount={(mintable) => idsOf(mintable).length}
                    selected={selected}
                    timeFraction={timeFraction}
                    timeLeft={timeLeft}
                    tokenOffer={offer}
                    tokenOffers={mintTokenOffers}
                    tokens={mintTokens}
                    onBuyTokens={() => setConfirming(offer)}
                    onCollect={onCollect}
                    onOfferIndex={setOfferIndex}
                    onSelect={setSelectedKey}
                />
                {confirmation}
            </>
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-collectibles-mint" data-testid="collectibles-mint">
                <div className="octane-collectibles-mint-header">
                    <span className="octane-collectibles-mint-title">{localizeWithFallback('shop.minting.info.title', 'Relics')}</span>
                    <span>
                        {localizeWithFallback(
                            'shop.minting.info.description',
                            'Below you will find items you can turn into relics. We rotate the available relics regularly.'
                        )}
                    </span>
                </div>
                <div className="octane-collectibles-mint-body">
                    <div className="octane-collectibles-mint-grid">
                        {mintables.map((mintable) => (
                            <ToggleButton
                                key={mintableKey(mintable)}
                                aria-label={furniName(mintable)}
                                className={`octane-collectibles-item${selected === mintable ? ' is-selected' : ''}`}
                                pressed={selected === mintable}
                                onClick={() => setSelectedKey(mintableKey(mintable))}
                            >
                                <LayoutFurniIconImageView
                                    productClassId={mintable.itemTypeId}
                                    productType={mintable.itemType === 'i' ? ProductTypeEnum.WALL : ProductTypeEnum.FLOOR}
                                />
                                <span className={`octane-collectibles-item-amount${idsOf(mintable).length ? '' : ' is-none'}`}>
                                    {idsOf(mintable).length ? `x${idsOf(mintable).length}` : '-'}
                                </span>
                            </ToggleButton>
                        ))}
                    </div>
                    {selected && (
                        <div className="octane-collectibles-mint-preview">
                            <div className="octane-collectibles-preview is-mint">
                                <div className="octane-collectibles-preview-star" />
                                <div className="octane-collectibles-preview-image">
                                    <LayoutFurniImageView
                                        direction={2}
                                        productClassId={selected.itemTypeId}
                                        productType={selected.itemType === 'i' ? ProductTypeEnum.WALL : ProductTypeEnum.FLOOR}
                                    />
                                </div>
                                <div className="octane-collectibles-preview-name">{furniName(selected)}</div>
                                {owned === 0 && (
                                    <div className="octane-collectibles-mint-nofurni">
                                        <span>{localizeWithFallback('shop.minting.no_furni', "You don't have any relics to collect yet.")}</span>
                                    </div>
                                )}
                                <div className="octane-collectibles-buy-bar is-collect">
                                    <span className="octane-collectibles-price">
                                        {selected.price}
                                        <img alt="" draggable={false} src={stampSmall} />
                                    </span>
                                    <BaseButton className="octane-collectibles-button is-green" disabled={!enabled} onClick={onCollect}>
                                        {localizeWithFallback('collectibles.collect', 'Collect')}
                                    </BaseButton>
                                </div>
                                <div className="octane-collectibles-mint-lock">
                                    <img alt="" draggable={false} src={selected.regionLocked ? lockClosed : lockOpen} />
                                    <span>
                                        {selected.regionLocked
                                            ? localizeWithFallback('shop.minting.region_locked', 'This relic is locked.')
                                            : localizeWithFallback('shop.minting.region_unlocked', 'This relic can be collected.')}
                                    </span>
                                    {timeLeft !== null && (
                                        <div className="octane-collectibles-timer">
                                            <div className="octane-collectibles-timer-fill" style={{ width: `${Math.round(timeFraction * 100)}%` }} />
                                            <span className="octane-collectibles-timer-text">
                                                {timeLeft <= 0
                                                    ? localizeWithFallback('shop.minting.time_ended', 'Minting period ended')
                                                    : `${localizeWithFallback('shop.minting.time_left', 'Time left')}: ${FriendlyTime.format(timeLeft / 1000)}`}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
                <div className="octane-collectibles-stamps">
                    <div className="octane-collectibles-stamps-box">
                        <img alt="" className="octane-collectibles-stamps-icon" draggable={false} src={stampLarge} />
                        <div className="octane-collectibles-stamps-balance">
                            <span>{localizeWithFallback('shop.minting.tokens', 'Stamps')}</span>
                            <span className="octane-collectibles-stamps-value" data-testid="collectibles-stamps">
                                {mintTokens}
                            </span>
                        </div>
                    </div>
                    {mintTokenOffers.length > 0 && (
                        <div className="octane-collectibles-stamps-box is-buy">
                            <div className="octane-collectibles-stamps-row">
                                <span>{localizeWithFallback('collectibles.buy.mint.tokens', 'Buy more stamps')}</span>
                                <Select
                                    aria-label={localizeWithFallback('collectibles.buy.mint.tokens', 'Buy more stamps')}
                                    className="octane-collectibles-select is-small"
                                    value={String(offerIndex)}
                                    onChange={(event) => setOfferIndex(Number(event.target.value))}
                                >
                                    {mintTokenOffers.map((entry, index) => (
                                        <option key={entry.offerId} value={String(index)}>
                                            {entry.amount}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                            <div className="octane-collectibles-stamps-row">
                                <span className="octane-collectibles-price">
                                    {offer?.silverPrice ?? 0}
                                    <img alt="" draggable={false} src={silverIcon} />
                                </span>
                                <BaseButton className="octane-collectibles-button is-blue" disabled={!canBuyTokens} onClick={() => setConfirming(offer)}>
                                    {localizeWithFallback('generic.buy', 'Buy')}
                                </BaseButton>
                            </div>
                        </div>
                    )}
                </div>
                {confirmation}
            </div>
        </NativeTextTree>
    );
};
