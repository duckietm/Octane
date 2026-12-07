import { localizeWithFallback } from '../utils/localizeWithFallback';

/** The purse's type of a present's currency: credits, duckets, or the number of another currency. */
export const PRESENT_CREDITS = -1;
export const PRESENT_DUCKETS = 0;

/**
 * The name an opened present of currency shows, as the official client picks it by product code: the purse's word
 * for credits, the duckets' own name, and the present's plain title for anything else. With the amount our server
 * adds it reads "500 Credits".
 */
export const getPresentCurrencyName = (productCode: string, currencyType: number, amount: number = 0): string => {
    let name: string;

    if (productCode === 'Credits') name = localizeWithFallback('purse_coins', 'Credits');
    else if (productCode === 'Duckets') name = localizeWithFallback('achievements.activitypoint.0', 'Duckets');
    else name = localizeWithFallback(`achievements.activitypoint.${currencyType}`, localizeWithFallback('widget.furni.present.title', 'Gift'));

    return amount > 0 ? `${amount} ${name}` : name;
};

/**
 * A present that went straight to the account (club days, currency): there is nothing to place in the room or to
 * find in the inventory, so the opened present offers neither.
 */
export const isAccountRewardPresent = (itemType: string | null): boolean => itemType === 'h' || itemType === 'c';
