import { type IObjectData, LtdRaffleEnteredMessageEvent, LtdRaffleResultMessageEvent, NotEnoughBalanceMessageEvent } from '@octane/renderer';
import { type FC, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { type IPurchasableOffer, NotificationBubbleType } from '../../../api';
import { getCatalogBundlePrice } from '../../../api/catalog/CatalogBundleDiscount';
import { localizeWithFallback } from '../../../api/utils/localizeWithFallback';
import { CatalogPurchasedEvent, CatalogPurchaseFailureEvent, CatalogPurchaseNotAllowedEvent, CatalogPurchaseSoldOutEvent } from '../../../events';
import { useCatalogBundleDiscountRuleset, useMessageEvent, useNotificationActions, usePurse, useUiEvent } from '../../../hooks';
import { createCatalogPurchaseAlerts } from '../../../hooks/catalog/catalogPurchaseAlerts';
import { CatalogPurchaseConfirmView } from './CatalogPurchaseConfirmView';

export type CatalogPurchaseOutcome = 'bought' | 'refused' | 'cancelled';

interface CatalogConfirmedPurchaseViewProps {
    offer: IPurchasableOffer;
    quantity?: number;
    previewStuffData?: IObjectData | null;
    preview?: ReactNode;
    /** The player turned purchase confirmations off: the purchase is sent at once, without the dialog. */
    skipConfirmation?: boolean;
    /** False when the bought product does not go to the inventory. */
    flyToInventory?: boolean;
    /** Sends the purchase packet. */
    onSend: () => void;
    onOutcome: (outcome: CatalogPurchaseOutcome) => void;
}

/**
 * One purchase from question to answer, for the places that have no buy button of their own to hold it (a furni
 * dropped in the room, a pet, a room event): checks the balance, asks, sends, waits for the server and says why it
 * was refused. Mount it to start a purchase; it reports its outcome once.
 */
export const CatalogConfirmedPurchaseView: FC<CatalogConfirmedPurchaseViewProps> = (props) => {
    const { offer, quantity = 1, previewStuffData = null, preview = null, skipConfirmation = false, flyToInventory = true, onSend, onOutcome } = props;
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isRaffling, setIsRaffling] = useState(false);
    const submittedRef = useRef(false);
    const rafflingRef = useRef(false);
    const doneRef = useRef(false);
    const startedRef = useRef(false);
    const { data: bundleDiscountRuleset = null } = useCatalogBundleDiscountRuleset();
    const { getCurrencyAmount = null } = usePurse('getCurrencyAmount');
    const { showConfirm = null, showSingleBubble = null, simpleAlert = null } = useNotificationActions();
    const alerts = createCatalogPurchaseAlerts({ showConfirm, simpleAlert });

    const finish = (outcome: CatalogPurchaseOutcome) => {
        if (doneRef.current) return;

        doneRef.current = true;
        onOutcome(outcome);
    };

    const isShort = (): boolean => {
        if (!getCurrencyAmount) return false;

        const priceOf = (price: number) => getCatalogBundlePrice(price, quantity, offer.bundlePurchaseAllowed, bundleDiscountRuleset).price;
        const notEnoughCredits = priceOf(offer.priceInCredits) > getCurrencyAmount(-1);
        const notEnoughActivityPoints = priceOf(offer.priceInActivityPoints) > getCurrencyAmount(offer.activityPointType);

        if (!notEnoughCredits && !notEnoughActivityPoints) return false;

        alerts.notEnoughBalance({ notEnoughCredits, notEnoughActivityPoints, activityPointType: offer.activityPointType });

        return true;
    };

    const submit = () => {
        if (submittedRef.current || doneRef.current) return;

        if (isShort()) {
            finish('refused');

            return;
        }

        submittedRef.current = true;
        setIsSubmitting(true);
        onSend();
    };

    const start = () => {
        if (skipConfirmation) submit();
        else if (isShort()) finish('refused');
    };
    const startRef = useRef(start);

    startRef.current = start;

    useEffect(() => {
        if (startedRef.current) return;

        startedRef.current = true;
        startRef.current();
    }, []);

    const refuse = (tell: () => void) => {
        if (!submittedRef.current || doneRef.current) return;

        tell();
        finish('refused');
    };

    useUiEvent<CatalogPurchasedEvent>(CatalogPurchasedEvent.PURCHASE_SUCCESS, () => {
        if (submittedRef.current) finish('bought');
    });
    useUiEvent<CatalogPurchaseFailureEvent>(CatalogPurchaseFailureEvent.PURCHASE_FAILED, (event) => refuse(() => alerts.failed(event.code)));
    useUiEvent<CatalogPurchaseNotAllowedEvent>(CatalogPurchaseNotAllowedEvent.NOT_ALLOWED, (event) => refuse(() => alerts.notAllowed(event.code)));
    useUiEvent<CatalogPurchaseSoldOutEvent>(CatalogPurchaseSoldOutEvent.SOLD_OUT, () => refuse(alerts.soldOut));
    useMessageEvent<NotEnoughBalanceMessageEvent>(NotEnoughBalanceMessageEvent, (event) => refuse(() => alerts.notEnoughBalance(event.getParser())));

    useMessageEvent<LtdRaffleEnteredMessageEvent>(LtdRaffleEnteredMessageEvent, () => {
        if (!submittedRef.current || doneRef.current) return;

        rafflingRef.current = true;
        setIsRaffling(true);
    });

    useMessageEvent<LtdRaffleResultMessageEvent>(LtdRaffleResultMessageEvent, (event) => {
        if (rafflingRef.current) finish(event.getParser()?.hasWon ? 'bought' : 'refused');
    });

    const cancel = useCallback(() => {
        if (doneRef.current) return;

        if (rafflingRef.current)
            showSingleBubble?.(
                localizeWithFallback('notification.raffle.ongoing', 'This LTD purchase has not been processed yet!'),
                NotificationBubbleType.LTD
            );

        doneRef.current = true;
        onOutcome('cancelled');
    }, [onOutcome, showSingleBubble]);

    if (skipConfirmation && !isRaffling) return null;

    return (
        <CatalogPurchaseConfirmView
            bundleDiscountRuleset={bundleDiscountRuleset}
            flyToInventory={flyToInventory}
            isRaffling={isRaffling}
            isSubmitting={isSubmitting}
            offer={offer}
            preview={preview}
            previewStuffData={previewStuffData}
            quantity={quantity}
            onCancel={cancel}
            onConfirm={submit}
        />
    );
};
