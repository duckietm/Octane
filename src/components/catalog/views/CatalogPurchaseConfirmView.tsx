import type { IObjectData } from '@octane/renderer';
import { type FC, type MutableRefObject, type ReactNode, useEffect, useState } from 'react';
import { GetConfigurationValue, type IPurchasableOffer, LocalizeText, ProductTypeEnum } from '../../../api';
import { getCatalogBundlePrice, type ICatalogBundleDiscountRuleset } from '../../../api/catalog/CatalogBundleDiscount';
import { localizeWithFallback } from '../../../api/utils/localizeWithFallback';
import {
    LayoutAvatarImageView,
    LayoutChatStyleImageView,
    LayoutCurrencyIcon,
    LayoutFurniImageView,
    LayoutHabbiconImageView,
    OctaneCardContentView,
    OctaneCardHeaderView,
    OctaneCardView
} from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { Checkbox } from '../../../common/Checkbox';
import { InlineDialog } from '../../../common/InlineDialog';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { CatalogPurchasedEvent } from '../../../events';
import { useLimitedItemsLeft } from '../../../hooks/catalog/useCatalog';
import { useUiEvent } from '../../../hooks/events';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { flyPurchaseToToolbar } from './flyPurchaseToToolbar';
import { HandheldCatalogPurchaseConfirmView } from './handheld/HandheldShopConfirmViews';

interface CatalogPurchaseConfirmViewProps {
    offer: IPurchasableOffer;
    quantity: number;
    bundleDiscountRuleset?: ICatalogBundleDiscountRuleset;
    isGift?: boolean;
    isSubmitting?: boolean;
    /** AIR PurchaseConfirmationDialog.ltdRaffleEnded: the server put this LTD purchase into a raffle. */
    isRaffling?: boolean;
    /**
     * AIR PurchaseConfirmationDialog.showOffer stuff data: the data the furni is drawn with, e.g. the badge and
     * colours of the group picked for a group furni.
     */
    previewStuffData?: IObjectData;
    /** The picture of the offer, for a product that has no icon of its own (a pet). */
    preview?: ReactNode;
    /** False for a furni bought by dropping it in the room: it is already where it belongs. */
    flyToInventory?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

const PREVIEW_SELECTOR = '.octane-catalog-purchase-confirm-preview, .octane-handheld-shop-dialog__picture';
const RAFFLE_DOT_INTERVAL = 150;
const RAFFLE_MAX_DOTS = 14;

export const nextRaffleDots = (dots: number): number => (dots >= RAFFLE_MAX_DOTS ? 1 : dots + 1);

// AIR updateDots: the raffling line with one to fourteen dots behind it, one more every 150 ms.
const CatalogPurchaseRaffleText: FC = () => {
    const [dots, setDots] = useState(1);

    useEffect(() => {
        const interval = setInterval(() => setDots((value) => nextRaffleDots(value)), RAFFLE_DOT_INTERVAL);

        return () => clearInterval(interval);
    }, []);

    return (
        <NativeTextTree>
            <span className="octane-catalog-purchase-confirm-raffle-text">
                {localizeWithFallback('catalog.purchase.confirmation.dialog.raffling', 'We are processing your LTD purchase. Please wait')}
                {'.'.repeat(dots)}
            </span>
        </NativeTextTree>
    );
};

export const CatalogPurchaseConfirmView: FC<CatalogPurchaseConfirmViewProps> = (props) => {
    const {
        offer = null,
        quantity = 1,
        bundleDiscountRuleset = null,
        isGift = false,
        isSubmitting = false,
        isRaffling = false,
        previewStuffData = null,
        preview: customPreview = null,
        flyToInventory = true,
        onConfirm = null,
        onCancel = null
    } = props;
    const spendingDisclaimerEnabled = GetConfigurationValue<boolean>('disclaimer.credit_spending.enabled', false) === true;
    const [spendingDisclaimerAccepted, setSpendingDisclaimerAccepted] = useState(!spendingDisclaimerEnabled);
    const isHandheld = useIsHandheld();
    const limitedItemsLeft = useLimitedItemsLeft(offer);

    useUiEvent<CatalogPurchasedEvent>(CatalogPurchasedEvent.PURCHASE_SUCCESS, () => {
        if (!isSubmitting || isGift || !flyToInventory) return;

        flyPurchaseToToolbar(document.querySelector(PREVIEW_SELECTOR), offer?.product?.productType === ProductTypeEnum.EFFECT);
    });

    if (!offer) return null;

    const credits = getCatalogBundlePrice(offer.priceInCredits, quantity, offer.bundlePurchaseAllowed, bundleDiscountRuleset).price;
    const activityPoints = getCatalogBundlePrice(offer.priceInActivityPoints, quantity, offer.bundlePurchaseAllowed, bundleDiscountRuleset).price;
    const freeItemCount = offer.bundlePurchaseAllowed ? getCatalogBundlePrice(1, quantity, true, bundleDiscountRuleset).freeItemCount : 0;
    const hasCredits = credits > 0;
    const hasActivityPoints = activityPoints > 0;
    const title = LocalizeText(isGift ? 'catalog.purchase_confirmation.gift.title' : 'catalog.purchase_confirmation.title');
    const iconUrl = typeof offer.product?.getIconUrl === 'function' ? offer.product.getIconUrl(offer) : null;
    const isFurniture = offer.product?.productType === ProductTypeEnum.FLOOR || offer.product?.productType === ProductTypeEnum.WALL;
    const isLimited = !!offer.product?.isUniqueLimitedItem;
    const contentClassNames = [
        'octane-catalog-purchase-confirm-content',
        spendingDisclaimerEnabled ? 'has-disclaimer' : '',
        isLimited ? 'has-limited' : ''
    ].filter(Boolean);

    const confirmLabel = LocalizeText(isGift ? 'catalog.purchase_confirmation.gift' : `catalog.purchase_confirmation.${offer.isRentOffer ? 'rent' : 'buy'}`);
    // Official PurchaseConfirmationDialog.setImage: the picture at its own size, centred in the 126x152 box and cut off at its edge.
    const preview = customPreview ? (
        customPreview
    ) : isFurniture ? (
        <LayoutFurniImageView
            aria-label={offer.localizationName}
            direction={90}
            extraData={offer.product.extraParam}
            objectData={previewStuffData}
            productClassId={offer.product.productClassId}
            productType={offer.product.productType}
            role="img"
        />
    ) : offer.product?.productType === ProductTypeEnum.CHAT_STYLE ? (
        <LayoutChatStyleImageView styleId={offer.product.extraParam} />
    ) : offer.product?.productType === ProductTypeEnum.HABBICON ? (
        // A habbicon has no icon file either: it is drawn as on its catalogue tile.
        <LayoutHabbiconImageView id={offer.product.productClassId} />
    ) : offer.product?.productType === ProductTypeEnum.ROBOT ? (
        // A bot has no icon: it is shown as on its catalogue tile, by its figure.
        <LayoutAvatarImageView direction={2} figure={offer.product.extraParam} />
    ) : (
        !!iconUrl && <img alt={offer.localizationName} src={iconUrl} />
    );

    if (isHandheld) {
        const price = [
            ...(hasCredits ? [{ amount: credits, type: -1 }] : []),
            ...(hasActivityPoints ? [{ amount: activityPoints, type: offer.activityPointType }] : []),
            ...(!hasCredits && !hasActivityPoints ? [{ amount: 0, type: -1 }] : [])
        ];

        return (
            <HandheldCatalogPurchaseConfirmView
                confirmLabel={confirmLabel}
                disclaimer={spendingDisclaimerEnabled ? { accepted: spendingDisclaimerAccepted, onChange: setSpendingDisclaimerAccepted } : null}
                freeItemCount={freeItemCount}
                isSubmitting={isSubmitting}
                limited={isLimited ? { left: limitedItemsLeft, size: offer.product.uniqueLimitedItemSeriesSize } : null}
                name={offer.localizationName}
                preview={preview}
                price={price}
                quantity={quantity}
                raffle={isRaffling ? <CatalogPurchaseRaffleText /> : null}
                title={title}
                onCancel={onCancel}
                onConfirm={onConfirm}
            />
        );
    }

    return (
        <NativeTextTree>
            <InlineDialog
                aria-label={title}
                aria-modal="true"
                modal="trap-focus"
                render={({ ref, ...popupProps }) => (
                    <OctaneCardView
                        {...popupProps}
                        innerRef={ref as MutableRefObject<HTMLDivElement>}
                        classNames={['octane-catalog-purchase-confirm']}
                        frameStyle={3}
                        isResizable={false}
                        theme="primary-slim"
                    />
                )}
                onClose={onCancel}
            >
                <OctaneCardHeaderView headerText={title} onCloseClick={onCancel} />
                <OctaneCardContentView classNames={contentClassNames} overflow="hidden">
                    <div className="octane-catalog-purchase-confirm-preview">{preview}</div>
                    <div className="octane-catalog-purchase-confirm-properties">
                        <strong className="octane-catalog-purchase-confirm-product">{offer.localizationName}</strong>
                        {quantity > 1 && <strong className="octane-catalog-purchase-confirm-quantity">X {quantity}</strong>}
                        {freeItemCount > 0 && (
                            <strong className="octane-catalog-purchase-confirm-free-quantity">
                                {LocalizeText('shop.bonus.items.count', ['amount'], [freeItemCount.toString()])}
                            </strong>
                        )}
                        <div className="octane-catalog-purchase-confirm-summary">
                            <span>{LocalizeText('catalog.purchase.confirmation.dialog.cost')}</span>
                            <span className="octane-catalog-purchase-confirm-cost">
                                {hasCredits && (
                                    <span className="octane-catalog-purchase-confirm-price" data-currency-type="-1">
                                        <strong>{credits}</strong>
                                        <LayoutCurrencyIcon type={-1} />
                                    </span>
                                )}
                                {hasActivityPoints && (
                                    <span className="octane-catalog-purchase-confirm-price" data-currency-type={offer.activityPointType}>
                                        <strong>{hasCredits ? `+ ${activityPoints}` : activityPoints}</strong>
                                        <LayoutCurrencyIcon type={offer.activityPointType} />
                                    </span>
                                )}
                                {!hasCredits && !hasActivityPoints && (
                                    <span className="octane-catalog-purchase-confirm-price" data-currency-type="-1">
                                        <strong>0</strong>
                                        <LayoutCurrencyIcon type={-1} />
                                    </span>
                                )}
                            </span>
                        </div>
                    </div>
                    {spendingDisclaimerEnabled && (
                        <label className="octane-catalog-purchase-confirm-disclaimer">
                            <Checkbox checked={spendingDisclaimerAccepted} onCheckedChange={(nextChecked) => setSpendingDisclaimerAccepted(nextChecked)} />
                            <span>{LocalizeText('disclaimer.credit_spending')}</span>
                        </label>
                    )}
                    {isRaffling && (
                        <div className="octane-catalog-purchase-confirm-limited is-raffling" role="status">
                            <CatalogPurchaseRaffleText />
                        </div>
                    )}
                    {isLimited && !isRaffling && (
                        <div className="octane-catalog-purchase-confirm-limited" role="status">
                            <span>
                                {LocalizeText('unique.items.left')} <strong>{limitedItemsLeft}</strong>
                                {' / '}
                                {LocalizeText('unique.items.number.sold')} <strong>{offer.product.uniqueLimitedItemSeriesSize}</strong>
                            </span>
                        </div>
                    )}
                    <div className="octane-catalog-purchase-confirm-actions">
                        <BaseButton className="octane-catalog-purchase-confirm-button is-cancel" disabled={isSubmitting} type="button" onClick={onCancel}>
                            {LocalizeText('catalog.purchase_confirmation.cancel')}
                        </BaseButton>
                        <BaseButton
                            className="octane-catalog-purchase-confirm-button is-buy"
                            disabled={isSubmitting || !spendingDisclaimerAccepted}
                            type="button"
                            onClick={onConfirm}
                        >
                            {confirmLabel}
                        </BaseButton>
                    </div>
                </OctaneCardContentView>
            </InlineDialog>
        </NativeTextTree>
    );
};
