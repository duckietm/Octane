import {
    GetTargetedOfferComposer,
    NotEnoughBalanceMessageEvent,
    PurchaseTargetedOfferComposer,
    SetTargetedOfferStateComposer,
    type TargetedOfferData,
    TargetedOfferEvent,
    TargetedOfferNotFoundEvent
} from '@octane/renderer';
import { useEffect, useRef, useState } from 'react';
import { clampTargetedOfferQuantity, getTargetedOfferSecondsLeft, SendMessageComposer, TargetedOfferTrackingState } from '../../../../api';
import { CatalogPurchaseFailureEvent, CatalogPurchaseNotAllowedEvent, CatalogPurchaseSoldOutEvent } from '../../../../events';
import { createCatalogPurchaseAlerts } from '../../../../hooks/catalog/catalogPurchaseAlerts';
import { useMessageEvent, useUiEvent } from '../../../../hooks/events';
import { useNotificationActions } from '../../../../hooks/notification';
import { OfferBubbleView } from './OfferBubbleView';
import { OfferPurchaseConfirmView } from './OfferPurchaseConfirmView';
import { OfferWindowView } from './OfferWindowView';

/** How long a refusal may still belong to the offer just bought; the server sends nothing but the furni on success. */
const PURCHASE_ANSWER_MS = 15000;

export const OfferView = () => {
    // Primary visible content: plain event subscription (see the useOctaneQuery fragility note in CLAUDE.md).
    // Also picks up server pushes of a new offer, which the one-shot query ignored.
    const [offer, setOffer] = useState<TargetedOfferData | null>(null);
    const [quantity, setQuantity] = useState(1);
    const [isConfirming, setIsConfirming] = useState(false);
    const boughtAtRef = useRef(0);
    const { showConfirm = null, simpleAlert = null } = useNotificationActions();
    const alerts = createCatalogPurchaseAlerts({ showConfirm, simpleAlert });

    useMessageEvent<TargetedOfferEvent>(TargetedOfferEvent, (event) => setOffer(event.getParser()?.data ?? null));
    useMessageEvent<TargetedOfferNotFoundEvent>(TargetedOfferNotFoundEvent, () => setOffer(null));

    const refused = (tell: () => void) => {
        if (!boughtAtRef.current || Date.now() - boughtAtRef.current > PURCHASE_ANSWER_MS) return;

        boughtAtRef.current = 0;
        tell();
    };

    useUiEvent<CatalogPurchaseFailureEvent>(CatalogPurchaseFailureEvent.PURCHASE_FAILED, (event) => refused(() => alerts.failed(event.code)));
    useUiEvent<CatalogPurchaseNotAllowedEvent>(CatalogPurchaseNotAllowedEvent.NOT_ALLOWED, (event) => refused(() => alerts.notAllowed(event.code)));
    useUiEvent<CatalogPurchaseSoldOutEvent>(CatalogPurchaseSoldOutEvent.SOLD_OUT, () => refused(alerts.soldOut));
    useMessageEvent<NotEnoughBalanceMessageEvent>(NotEnoughBalanceMessageEvent, (event) => refused(() => alerts.notEnoughBalance(event.getParser())));

    useEffect(() => {
        SendMessageComposer(new GetTargetedOfferComposer());
    }, []);

    // null follows the state the server remembered: open unless the user minimized it last time.
    const [opened, setOpened] = useState<boolean>(null);
    const [now, setNow] = useState(() => Date.now());
    const hasExpiration = (offer?.expirationTime ?? 0) > 0;

    useEffect(() => {
        if (!hasExpiration) return;

        const interval = setInterval(() => setNow(Date.now()), 1000);

        return () => clearInterval(interval);
    }, [hasExpiration]);

    if (!offer || offer.trackingState === TargetedOfferTrackingState.REJECTED || offer.purchaseLimit <= 0) return null;

    const secondsLeft = getTargetedOfferSecondsLeft(offer.expirationTime, now);

    if (secondsLeft === 0) return null;

    const isOpen = opened ?? offer.trackingState !== TargetedOfferTrackingState.MINIMIZED;

    const setOpen = (open: boolean) => {
        setOpened(open);
        SendMessageComposer(new SetTargetedOfferStateComposer(offer.id, open ? TargetedOfferTrackingState.MAXIMIZED : TargetedOfferTrackingState.MINIMIZED));
    };

    const amount = clampTargetedOfferQuantity(quantity, offer.purchaseLimit);

    const purchase = () => {
        boughtAtRef.current = Date.now();
        setIsConfirming(false);
        setQuantity(1);
        SendMessageComposer(new PurchaseTargetedOfferComposer(offer.id, amount));
        setOpen(false);
        SendMessageComposer(new GetTargetedOfferComposer());
    };

    if (isConfirming) return <OfferPurchaseConfirmView offer={offer} quantity={amount} onCancel={() => setIsConfirming(false)} onConfirm={purchase} />;

    return isOpen ? (
        <OfferWindowView
            offer={offer}
            quantity={quantity}
            secondsLeft={secondsLeft}
            onBuy={() => setIsConfirming(true)}
            onMinimize={() => setOpen(false)}
            onQuantityChange={setQuantity}
        />
    ) : (
        <OfferBubbleView offer={offer} secondsLeft={secondsLeft} onOpen={() => setOpen(true)} />
    );
};
