import { localizeWithFallback } from '../utils/localizeWithFallback';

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

/**
 * The line an opened present shows, as AIR's `PresentFurniWidget.updateGiftOpenedText`: what went to the account is just
 * named, anything else is named inside the sentence, and a floor, wallpaper or landscape has a sentence of its own.
 * A hotel text without `%product%` leaves the name to a line below it.
 */
export const getPresentOpenedMessage = (itemType: string | null, product: string | null, isSpaces: boolean): { message: string; name: string | null } => {
    if (isAccountRewardPresent(itemType)) return { message: product ?? '', name: null };

    const message = isSpaces
        ? localizeWithFallback(
              'widget.furni.present.spaces.message_opened',
              'You found a %product% in your gift! You can find it in your inventory.',
              ['product'],
              [product ?? '']
          )
        : localizeWithFallback('widget.furni.present.message_opened', 'You open the gift and find: %product%!', ['product'], [product ?? '']);

    return { message, name: product && !message.includes(product) ? product : null };
};
