import { MouseEventType } from '@octane/renderer';
import { type FC, type KeyboardEvent, type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CatalogType, GetConfigurationValue, GetProductIconUrl, type IPurchasableOffer, Offer, ProductTypeEnum } from '../../../../../api';
import { LayoutAvatarImageView, LayoutChatStyleImageView, LayoutGridItem, type LayoutGridItemProps, LayoutHabbiconImageView } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../../common/Tooltip';
import { useLimitedItemsLeft } from '../../../../../hooks/catalog/useCatalog';
import { isAirBaseCatalogOffer } from './catalogAirGrid.helpers';

export interface CatalogOfferTileViewProps extends LayoutGridItemProps {
    offer: IPurchasableOffer;
    selectOffer: (offer: IPurchasableOffer) => void;
    requestOfferToMover?: (offer: IPurchasableOffer) => void;
    currentType?: string;
    readOnly?: boolean;
    tintColor?: string;
    showTechnicalDetails?: boolean;
    showPrices?: boolean;
    /** Page-level AIR template, from `catalogPageUsesAirBaseTemplate`. Left out, the tile decides on its own offer. */
    pageUsesBaseTemplate?: boolean;
}

export const CatalogOfferTileView: FC<CatalogOfferTileViewProps> = (props) => {
    const {
        offer = null,
        selectOffer = null,
        requestOfferToMover = null,
        currentType = CatalogType.NORMAL,
        readOnly = false,
        itemActive = false,
        tintColor = null,
        showTechnicalDetails = false,
        showPrices = true,
        pageUsesBaseTemplate = undefined,
        ...rest
    } = props;
    const limitedItemsLeft = useLimitedItemsLeft(offer);
    const [isMouseDown, setMouseDown] = useState(false);
    const tileRef = useRef<HTMLDivElement>(null);
    const [iconVisible, setIconVisible] = useState(false);

    useEffect(() => {
        const element = tileRef.current;
        if (!element) return;
        if (typeof IntersectionObserver === 'undefined') {
            setIconVisible(true);
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setIconVisible(true);
                    observer.disconnect();
                }
            },
            { root: element.closest('.octane-catalog-default-layout, .octane-catalog-window') ?? null, rootMargin: '120px' }
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [offer?.offerId]);

    const resolvedIconUrl = useMemo(() => {
        if (!offer || offer.pricingModel === Offer.PRICING_MODEL_BUNDLE) return null;

        return GetProductIconUrl(offer.product, offer);
    }, [offer]);

    const prices = useMemo(() => {
        if (!offer) return [];
        const values: { amount: number; type: number }[] = [];
        if (offer.priceInCredits > 0) values.push({ amount: offer.priceInCredits, type: -1 });
        if (offer.priceInActivityPoints > 0) values.push({ amount: offer.priceInActivityPoints, type: offer.activityPointType });
        return values;
    }, [offer]);

    const getCurrencyIconUrl = (type: number) => (GetConfigurationValue<string>('currency.asset.icon.url', '') || '').replace('%type%', type.toString());
    // The 36x36 base box belongs to a whole page, so the grid passes its verdict down. On its own
    // (the layouts that render a tile outside the AIR grid) the tile still reads its own offer.
    const usesBaseTemplate = pageUsesBaseTemplate ?? isAirBaseCatalogOffer(offer, currentType);
    const priceTemplateClassName = usesBaseTemplate
        ? 'uses-base-grid-template'
        : prices.length > 1
          ? 'uses-multi-price-template'
          : 'uses-single-price-template';

    const onMouseEvent = (event: MouseEvent) => {
        switch (event.type) {
            case MouseEventType.MOUSE_DOWN:
                selectOffer?.(offer);
                setMouseDown(true);
                return;
            case MouseEventType.MOUSE_UP:
                setMouseDown(false);
                return;
            case MouseEventType.ROLL_OUT:
                if (!isMouseDown || event.currentTarget.contains(event.relatedTarget as Node | null)) return;

                setMouseDown(false);

                if (readOnly || !itemActive || currentType === CatalogType.BUILDER || !(event.buttons & 1)) return;

                requestOfferToMover?.(offer);
                return;
        }
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;

        event.preventDefault();
        selectOffer?.(offer);
    };

    if (!offer?.product) return null;
    const product = offer.product;
    const iconUrl = iconVisible ? resolvedIconUrl : null;

    return (
        <NativeTextTree>
            <div
                ref={tileRef}
                aria-label={offer.localizationName || product.furnitureData?.name || ''}
                aria-selected={itemActive}
                role="option"
                tabIndex={0}
                title={showTechnicalDetails ? `ID: ${product.productClassId} | Offer: ${offer.offerId}` : offer.localizationName}
                onKeyDown={onKeyDown}
            >
                <LayoutGridItem
                    component="div"
                    className={`group/tile relative ${itemActive ? 'is-active' : ''} ${priceTemplateClassName}`.trim()}
                    gap={1}
                    itemCount={offer.pricingModel === Offer.PRICING_MODEL_MULTI ? product.productCount : 1}
                    itemUniqueNumber={product.uniqueLimitedItemSeriesSize}
                    itemUniqueSoldout={!!product.uniqueLimitedItemSeriesSize && !limitedItemsLeft}
                    onMouseDown={onMouseEvent}
                    onMouseOut={onMouseEvent}
                    onMouseUp={onMouseEvent}
                    {...rest}
                >
                    {iconUrl && product.productType !== ProductTypeEnum.HABBICON && product.productType !== ProductTypeEnum.ROBOT && (
                        <img
                            alt=""
                            className="octane-catalog-grid-offer-icon"
                            src={iconUrl}
                            draggable={false}
                            style={tintColor ? { filter: 'url(#guild-furni-recolor)', transform: 'translateZ(0)' } : undefined}
                            onError={(event) => {
                                const fallbackIconUrl = typeof product.getIconUrl === 'function' ? product.getIconUrl(offer) : null;
                                if (fallbackIconUrl && event.currentTarget.src !== fallbackIconUrl) event.currentTarget.src = fallbackIconUrl;
                            }}
                        />
                    )}
                    {product.productType === ProductTypeEnum.HABBICON && (
                        <LayoutHabbiconImageView className="octane-catalog-grid-habbicon-icon" id={product.productClassId} />
                    )}
                    {product.productType === ProductTypeEnum.ROBOT && <LayoutAvatarImageView direction={2} figure={product.extraParam} fit />}
                    {product.productType === ProductTypeEnum.CHAT_STYLE && (
                        <LayoutChatStyleImageView className="octane-catalog-grid-chat-style-icon" styleId={product.extraParam} />
                    )}
                    {offer.clubLevel > 0 && (
                        <Hint content="Habbo Club">
                            <span aria-label="Habbo Club" className="octane-catalog-grid-club-level" role="img">
                                <i aria-hidden="true" className="octane-icon icon-catalogue-hc_small" />
                            </span>
                        </Hint>
                    )}
                    {/* An offer with no price keeps an empty plate: dropping the node instead would
                        re-centre the icon and leave this tile a different shape from its neighbours. */}
                    {showPrices && currentType !== CatalogType.BUILDER && !usesBaseTemplate && (
                        <span
                            className={`octane-catalog-grid-price ${prices.length > 1 ? 'is-multi-price' : 'is-single-price'}${prices.length ? '' : ' is-empty-price'}`}
                        >
                            {prices.map((price, index) => (
                                // biome-ignore lint/suspicious/noArrayIndexKey: a price is credits then points, in that order, and the points type is whatever the hotel sends.
                                <span key={`${price.type}-${index}`} className="octane-catalog-grid-price-entry">
                                    {index > 0 && <span className="octane-catalog-grid-price-plus">+</span>}
                                    <span className="octane-catalog-grid-price-amount">{price.amount}</span>
                                    {!!getCurrencyIconUrl(price.type) && (
                                        <img alt="" className="octane-catalog-grid-price-currency" src={getCurrencyIconUrl(price.type)} draggable={false} />
                                    )}
                                </span>
                            ))}
                        </span>
                    )}
                </LayoutGridItem>
            </div>
        </NativeTextTree>
    );
};
