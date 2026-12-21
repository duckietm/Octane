import { GetTargetedOfferComposer, PurchaseTargetedOfferComposer, type TargetedOfferData } from '@octane/renderer';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
    clampTargetedOfferQuantity,
    FriendlyTime,
    GetConfigurationValue,
    getTargetedOfferPurchaseBlock,
    LocalizeText,
    localizeWithFallback,
    SanitizeHotelHtml,
    SendMessageComposer
} from '../../../../api';
import { Button, Column, Flex, LayoutCurrencyIcon, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { usePurse } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldOfferWindowView } from '../handheld/HandheldShopSheetViews';

export const OfferWindowView = (props: { offer: TargetedOfferData; secondsLeft: number | null; onMinimize: () => void }) => {
    const { offer = null, secondsLeft = null, onMinimize = null } = props;

    const { getCurrencyAmount } = usePurse('getCurrencyAmount');
    const isHandheld = useIsHandheld();

    const [chosenAmount, setAmount] = useState<number>(1);
    // Held inside 1..purchaseLimit: an emptied field (NaN) or a value past the limit was sent as typed.
    const amount = clampTargetedOfferQuantity(chosenAmount, offer?.purchaseLimit ?? 1);

    // An offer priced only in activity points needs no credits; the price is per offer, so it scales with the amount.
    const purchaseBlock = useMemo(
        () => (offer ? getTargetedOfferPurchaseBlock(offer, getCurrencyAmount(-1), getCurrencyAmount(offer.activityPointType), amount) : 'limit'),
        [offer, getCurrencyAmount, amount]
    );

    // A purchase waits for the refreshed offer the request below brings back. The guard was a module flag released
    // after five seconds whatever the server did, so on a slower server a second click was a second purchase.
    const buyingRef = useRef(false);
    const [buying, setBuying] = useState(false);

    useEffect(() => {
        buyingRef.current = false;
        setBuying(false);
    }, [offer]);

    useEffect(() => {
        if (!buying) return;

        const timeout = setTimeout(() => {
            buyingRef.current = false;
            setBuying(false);
        }, 15000);

        return () => clearTimeout(timeout);
    }, [buying]);

    const buyOffer = () => {
        if (buyingRef.current || purchaseBlock !== null) return;

        buyingRef.current = true;
        setBuying(true);

        SendMessageComposer(new PurchaseTargetedOfferComposer(offer.id, amount));
        SendMessageComposer(new GetTargetedOfferComposer());
    };

    if (!offer) return;

    const warning =
        purchaseBlock === 'credits'
            ? localizeWithFallback('catalog.alert.notenough.credits.description', 'You do not have enough credits for this offer.')
            : purchaseBlock === 'points'
              ? localizeWithFallback('catalog.alert.notenough.activitypoints.description', 'You do not have enough points for this offer.')
              : null;

    if (isHandheld)
        return (
            <HandheldOfferWindowView
                buyDisabled={buying || purchaseBlock !== null}
                buyLabel={LocalizeText('targeted.offer.button.buy')}
                descriptionHtml={{ __html: SanitizeHotelHtml(offer.description) }}
                imageUrl={GetConfigurationValue('image.library.url') + offer.imageUrl}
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
                title={LocalizeText(offer.title)}
                warning={warning}
                onBuy={buyOffer}
                onMinimize={() => onMinimize()}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView className="octane-targeted-offer" theme="primary-slim" uniqueKey="targeted-offer">
                <OctaneCardHeaderView headerText={LocalizeText(offer.title)} onCloseClick={() => onMinimize()} />
                {secondsLeft !== null && (
                    <div className="container-fluid p-1 relative justify-center items-center cursor-pointer gap-3 bg-danger">
                        {LocalizeText('targeted.offer.timeleft', ['timeleft'], [FriendlyTime.format(secondsLeft)])}
                    </div>
                )}
                <OctaneCardContentView gap={1}>
                    <Flex fullHeight gap={1}>
                        <Flex column className="w-75 text-black" gap={1}>
                            <Column fullHeight className="bg-warning p-2">
                                <h4>{LocalizeText(offer.title)}</h4>
                                <div dangerouslySetInnerHTML={{ __html: SanitizeHotelHtml(offer.description) }} />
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
                                <Button
                                    className="octane-targeted-offer__buy"
                                    disabled={buying || purchaseBlock !== null}
                                    variant="primary"
                                    onClick={() => buyOffer()}
                                >
                                    {LocalizeText('targeted.offer.button.buy')}
                                </Button>
                            </Flex>
                            {warning && (
                                <Text center small variant="danger">
                                    {warning}
                                </Text>
                            )}
                        </Flex>
                        <div
                            className="w-50 h-full"
                            style={{ background: `url(${GetConfigurationValue('image.library.url') + offer.imageUrl}) no-repeat center` }}
                        />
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
