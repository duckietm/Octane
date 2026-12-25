import type { TargetedOfferData } from '@octane/renderer';
import { useMemo } from 'react';
import {
    clampTargetedOfferQuantity,
    FriendlyTime,
    GetConfigurationValue,
    getTargetedOfferPurchaseBlock,
    LocalizeText,
    localizeWithFallback,
    OpenUrl,
    SanitizeHotelHtml
} from '../../../../api';
import { getTargetedOfferImage, getTargetedOfferText } from '../../../../api/catalog/TargetedOfferText';
import { Button, Column, Flex, LayoutCurrencyIcon, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { usePurse } from '../../../../hooks';
import { getActivityPointName } from '../../../../hooks/catalog/catalogPurchaseAlerts';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldOfferWindowView } from '../handheld/HandheldShopSheetViews';

interface OfferWindowViewProps {
    offer: TargetedOfferData;
    secondsLeft: number | null;
    quantity: number;
    onQuantityChange: (quantity: number) => void;
    onBuy: () => void;
    onMinimize: () => void;
}

export const OfferWindowView = (props: OfferWindowViewProps) => {
    const { offer = null, secondsLeft = null, quantity: chosenAmount, onQuantityChange: setAmount, onBuy, onMinimize } = props;

    const { getCurrencyAmount } = usePurse('getCurrencyAmount');
    const isHandheld = useIsHandheld();

    // Held inside 1..purchaseLimit: an emptied field (NaN) or a value past the limit was sent as typed.
    const amount = clampTargetedOfferQuantity(chosenAmount, offer?.purchaseLimit ?? 1);

    // An offer priced only in activity points needs no credits; the price is per offer, so it scales with the amount.
    const purchaseBlock = useMemo(
        () => (offer ? getTargetedOfferPurchaseBlock(offer, getCurrencyAmount(-1), getCurrencyAmount(offer.activityPointType), amount) : 'limit'),
        [offer, getCurrencyAmount, amount]
    );

    const buyOffer = () => {
        if (purchaseBlock === null) onBuy();
    };

    if (!offer) return null;

    const title = getTargetedOfferText(offer, offer.title);
    const creditsUrl = GetConfigurationValue<string>('web.shop.relativeUrl', '');
    /** TargetedOfferDialogView.updateButtonStates: a purse that is short gets the way to the credits page. */
    const getCredits = creditsUrl && (purchaseBlock === 'credits' || purchaseBlock === 'points') ? () => OpenUrl(creditsUrl) : null;

    const warning =
        purchaseBlock === 'credits'
            ? localizeWithFallback('catalog.alert.notenough.credits.description', 'You do not have enough credits for this offer.')
            : purchaseBlock === 'points'
              ? localizeWithFallback(
                    'catalog.alert.notenough.activitypoints.description',
                    'You do not have enough points for this offer.',
                    ['currencyname'],
                    [getActivityPointName(offer.activityPointType) || localizeWithFallback('targeted.offer.price.diamonds', 'points')]
                )
              : null;

    if (isHandheld)
        return (
            <HandheldOfferWindowView
                buyDisabled={purchaseBlock !== null}
                creditsButton={getCredits ? { label: localizeWithFallback('targeted.offer.button.credits', 'Get credits'), onClick: getCredits } : null}
                buyLabel={LocalizeText('targeted.offer.button.buy')}
                descriptionHtml={{ __html: SanitizeHotelHtml(getTargetedOfferText(offer, offer.description)) }}
                imageUrl={getTargetedOfferImage(offer)}
                price={[
                    ...(offer.priceInCredits > 0 ? [{ amount: offer.priceInCredits * amount, type: -1 }] : []),
                    ...(offer.priceInActivityPoints > 0 ? [{ amount: offer.priceInActivityPoints * amount, type: offer.activityPointType }] : [])
                ]}
                priceLabel={LocalizeText('targeted.offer.price.label')}
                quantity={
                    offer.purchaseLimit > 1
                        ? { label: LocalizeText('catalog.bundlewidget.quantity'), value: amount, max: offer.purchaseLimit, onChange: setAmount }
                        : null
                }
                timeLeft={secondsLeft !== null ? LocalizeText('targeted.offer.timeleft', ['timeleft'], [FriendlyTime.format(secondsLeft)]) : null}
                title={title}
                warning={warning}
                onBuy={buyOffer}
                onMinimize={() => onMinimize()}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView className="octane-targeted-offer" theme="primary-slim" uniqueKey="targeted-offer">
                <OctaneCardHeaderView headerText={title} onCloseClick={() => onMinimize()} />
                {secondsLeft !== null && (
                    <div className="container-fluid p-1 relative justify-center items-center cursor-pointer gap-3 bg-danger">
                        {LocalizeText('targeted.offer.timeleft', ['timeleft'], [FriendlyTime.format(secondsLeft)])}
                    </div>
                )}
                <OctaneCardContentView gap={1}>
                    <Flex fullHeight gap={1}>
                        <Flex column className="w-75 text-black" gap={1}>
                            <Column fullHeight className="bg-warning p-2">
                                <h4>{title}</h4>
                                <div dangerouslySetInnerHTML={{ __html: SanitizeHotelHtml(getTargetedOfferText(offer, offer.description)) }} />
                            </Column>
                            <Flex alignItems="center" alignSelf="center" gap={2} justifyContent="center">
                                {offer.purchaseLimit > 1 && (
                                    <div className="flex gap-1">
                                        <Text variant="muted">{LocalizeText('catalog.bundlewidget.quantity')}</Text>
                                        <NumberInput
                                            max={offer.purchaseLimit}
                                            min={1}
                                            value={amount}
                                            onChange={(evt) => setAmount(parseInt(evt.target.value, 10))}
                                        />
                                    </div>
                                )}
                                {getCredits && (
                                    <Button className="octane-targeted-offer__credits" variant="success" onClick={getCredits}>
                                        {localizeWithFallback('targeted.offer.button.credits', 'Get credits')}
                                    </Button>
                                )}
                                <Button className="octane-targeted-offer__buy" disabled={purchaseBlock !== null} variant="primary" onClick={() => buyOffer()}>
                                    {LocalizeText('targeted.offer.button.buy')}
                                </Button>
                            </Flex>
                            {warning && (
                                <Text center small variant="danger">
                                    {warning}
                                </Text>
                            )}
                        </Flex>
                        <div className="w-50 h-full" style={{ background: `url(${getTargetedOfferImage(offer)}) no-repeat center` }} />
                    </Flex>
                    <Flex column alignItems="center" className="price-ray absolute" justifyContent="center">
                        <Text>{LocalizeText('targeted.offer.price.label')}</Text>
                        {offer.priceInCredits > 0 && (
                            <div className="flex gap-1">
                                <Text variant="light">{offer.priceInCredits * amount}</Text>
                                <LayoutCurrencyIcon type={-1} />
                            </div>
                        )}
                        {offer.priceInActivityPoints > 0 && (
                            <div className="flex gap-1">
                                <Text className="ubuntu-bold" variant="light">
                                    +{offer.priceInActivityPoints * amount}
                                </Text>{' '}
                                <LayoutCurrencyIcon type={offer.activityPointType} />
                            </div>
                        )}
                    </Flex>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
