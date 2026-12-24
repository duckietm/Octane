import { GetConfigurationValue, LocalizeText, OpenUrl } from '../../api';
import type { useNotificationActions } from '../notification';

/** What the server's NotEnoughBalanceMessageEvent says about the balance. */
export interface CatalogShortBalance {
    notEnoughCredits?: boolean;
    notEnoughActivityPoints?: boolean;
    activityPointType: number;
}

/**
 * PurchaseNotAllowed code of a purchase the server has already explained to the player in an alert of its own: the
 * purchase ends without a second message. An older client shows its general text for it.
 */
export const PURCHASE_REFUSAL_ALREADY_TOLD = 2;

type NotificationActions = ReturnType<typeof useNotificationActions>;

export interface CatalogPurchaseAlertDeps {
    simpleAlert?: NotificationActions['simpleAlert'] | null;
    showConfirm?: NotificationActions['showConfirm'] | null;
    /** Runs when the player closes the offer to get more credits: the furni waiting in the room goes back. */
    settle?: (() => void) | null;
}

/** The hotel's own name of an activity point type (0 duckets, 5 diamonds, ...), or empty when it has none. */
export const getActivityPointName = (type: number): string => {
    const key = GetConfigurationValue<string>(`activitypoint.name.${type}`, type === 0 ? 'tooltip.duckets' : '');

    return key ? LocalizeText(key) : '';
};

/**
 * Why a catalogue purchase did not go through, in AIR's words (HabboCatalog.onPurchaseError, onPurchaseNotAllowed,
 * onLimitedEditionSoldOut, showNotEnoughCreditsAlert). Every purchase path uses these, so none ends without a reason.
 */
export const createCatalogPurchaseAlerts = ({ simpleAlert = null, showConfirm = null, settle = null }: CatalogPurchaseAlertDeps) => {
    const alert = (message: string, title: string) => simpleAlert?.(message, null, null, null, title);

    const offerToGetMore = (message: string, title: string, urlKey: string) => {
        if (!showConfirm) {
            alert(message, title);

            return;
        }

        showConfirm(
            message,
            () => {
                settle?.();

                const url = GetConfigurationValue<string>(urlKey, '');

                if (url) OpenUrl(url);
            },
            () => settle?.(),
            null,
            null,
            title
        );
    };

    const notEnoughCredits = () =>
        offerToGetMore(LocalizeText('catalog.alert.notenough.credits.description'), LocalizeText('catalog.alert.notenough.title'), 'web.shop.relativeUrl');

    const notEnoughActivityPoints = (type: number) => {
        const currencyName = getActivityPointName(type);

        if (!currencyName) {
            alert(LocalizeText('catalog.alert.notenough.activitypoints.description'), LocalizeText(`catalog.alert.notenough.activitypoints.title.${type}`));

            return;
        }

        const message = LocalizeText('catalog.alert.notenough.activitypoints.description', ['currencyname'], [currencyName]);
        const title = LocalizeText('catalog.alert.notenough.activitypoints.title', ['currencyname'], [currencyName]);

        if (type === 0) offerToGetMore(message, title, 'link.format.duckets');
        else alert(message, title);
    };

    return {
        notEnoughCredits,
        notEnoughActivityPoints,

        notEnoughBalance: (balance: CatalogShortBalance | null | undefined) => {
            if (!balance) return;

            if (balance.notEnoughCredits) notEnoughCredits();
            else if (balance.notEnoughActivityPoints) notEnoughActivityPoints(balance.activityPointType);
        },

        failed: (code: number) =>
            alert(
                LocalizeText(code > 0 ? `catalog.alert.purchaseerror.description.${code}` : 'catalog.alert.purchaseerror.description'),
                LocalizeText('catalog.alert.purchaseerror.title')
            ),

        notAllowed: (code: number) => {
            if (code === PURCHASE_REFUSAL_ALREADY_TOLD) return;

            alert(
                LocalizeText(code === 1 ? 'catalog.alert.purchasenotallowed.hc.description' : 'catalog.alert.purchasenotallowed.unknown.description'),
                LocalizeText('catalog.alert.purchasenotallowed.title')
            );
        },

        soldOut: () => alert(LocalizeText('catalog.alert.limited_edition_sold_out.message'), LocalizeText('catalog.alert.limited_edition_sold_out.title'))
    };
};
