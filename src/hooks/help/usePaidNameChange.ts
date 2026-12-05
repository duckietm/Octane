import { BuyNameChangeComposer, GetNameChangeOfferComposer, NameChangeBoughtEvent, NameChangeOfferEvent } from '@octane/renderer';
import { useCallback, useEffect, useState } from 'react';
import { DispatchUiEvent, GetConfigurationValue, localizeWithFallback, SendMessageComposer } from '../../api';
import { HelpNameChangeEvent } from '../../events';
import { useMessageEvent } from '../events';

/** The paid name change offer as the server last sent it; credits -1 while the hotel does not offer it. */
export interface PaidNameChangeOffer {
    credits: number;
    daysLeft: number;
    allowed: boolean;
}

/** The text for a refused purchase (NameChangeBoughtParser codes); empty for one that went through. */
export const paidNameChangeErrorText = (result: number): string => {
    switch (result) {
        case 0:
            return '';
        case 1:
            return localizeWithFallback('namechange.paid.error.disabled', 'Name changes cannot be bought right now.');
        case 2:
            return localizeWithFallback('namechange.paid.error.cooldown', 'You changed your name recently. Please wait a little longer.');
        case 3:
            return localizeWithFallback('namechange.paid.error.credits', 'You do not have enough credits for a name change.');
        case 4:
            return localizeWithFallback('namechange.paid.error.allowed', 'You can already change your name.');
        default:
            return localizeWithFallback('namechange.paid.error.failed', 'The name change could not be bought. Your credits were not taken.');
    }
};

/** Opens the usual name change window, where the new name is picked and checked. */
export const openNameChangeWindow = () => DispatchUiEvent(new HelpNameChangeEvent(HelpNameChangeEvent.INIT));

/**
 * Buying a name change with credits (`namechange.paid.enabled`): the offer is asked for while `active`, a purchase
 * that goes through opens the name change window, a refused one is reported through `onFailed`.
 */
export const usePaidNameChange = (active: boolean, onFailed: (text: string) => void) => {
    const enabled = GetConfigurationValue<boolean>('namechange.paid.enabled', false);
    const [offer, setOffer] = useState<PaidNameChangeOffer>(null);
    const [pending, setPending] = useState(false);

    useEffect(() => {
        if (enabled && active) SendMessageComposer(new GetNameChangeOfferComposer());
    }, [enabled, active]);

    useMessageEvent<NameChangeOfferEvent>(NameChangeOfferEvent, (event) => {
        const parser = event.getParser();

        if (!enabled || !parser) return;

        setOffer({ credits: parser.credits, daysLeft: parser.daysLeft, allowed: parser.allowed });
    });

    useMessageEvent<NameChangeBoughtEvent>(NameChangeBoughtEvent, (event) => {
        if (!pending) return;

        setPending(false);

        const result = event.getParser()?.result ?? -1;
        const text = paidNameChangeErrorText(result);

        if (text) onFailed(text);
        else openNameChangeWindow();

        SendMessageComposer(new GetNameChangeOfferComposer());
    });

    const buy = useCallback(() => {
        setPending(true);
        SendMessageComposer(new BuyNameChangeComposer());
    }, []);

    return { offer: enabled && offer && (offer.credits >= 0 || offer.allowed) ? offer : null, pending, buy };
};
