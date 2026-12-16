import { GetConfigurationValue } from '../octane';
import { LocalizeText } from '../utils/LocalizeText';
import { localizeWithFallback } from '../utils/localizeWithFallback';

/** What the server's NotEnoughBalanceMessageEvent says: which balance was too low. */
export interface NotEnoughBalance {
    notEnoughCredits: boolean;
    activityPointType: number;
}

/** The title and text of the alert for a purchase the server refused for balance (credits, or an activity point). */
export const notEnoughBalanceAlert = (balance: NotEnoughBalance): { title: string; message: string } => {
    if (balance.notEnoughCredits) {
        return {
            title: LocalizeText('catalog.alert.notenough.title'),
            message: LocalizeText('catalog.alert.notenough.credits.description')
        };
    }

    const type = balance.activityPointType;
    const currencyKey = GetConfigurationValue<string>(`activitypoint.name.${type}`, type === 0 ? 'tooltip.duckets' : '');
    const currencyName = currencyKey ? LocalizeText(currencyKey) : localizeWithFallback('catalog.alert.notenough.currency', 'currency');

    return {
        title: LocalizeText('catalog.alert.notenough.activitypoints.title', ['currencyname'], [currencyName]),
        message: LocalizeText('catalog.alert.notenough.activitypoints.description', ['currencyname'], [currencyName])
    };
};
