import type { FC } from 'react';
import { localizeWithFallback } from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { openNameChangeWindow, useNotificationActions, usePaidNameChange } from '../../hooks';

/**
 * "Change name" on the player's own profile (namechange.paid.enabled): opens the name change window when a change is
 * already allowed, and otherwise offers to buy one for the server's price after a confirm.
 */
export const ProfileChangeNameLink: FC<{ className: string }> = ({ className }) => {
    const { simpleAlert = null, showConfirm = null } = useNotificationActions();
    const title = localizeWithFallback('namechange.paid.title', 'Change name');
    const { offer, pending, buy } = usePaidNameChange(true, (text) => simpleAlert?.(text, null, null, null, title));

    if (!offer) return null;

    if (offer.allowed) {
        return (
            <BaseButton className={className} type="button" onClick={openNameChangeWindow}>
                {title}
            </BaseButton>
        );
    }

    if (offer.daysLeft > 0) {
        return (
            <BaseButton disabled className={className} type="button">
                {localizeWithFallback('namechange.paid.cooldown', `Change name in ${offer.daysLeft} days`, ['days'], [String(offer.daysLeft)])}
            </BaseButton>
        );
    }

    const confirmBuy = () =>
        showConfirm(
            offer.credits > 0
                ? localizeWithFallback(
                      'namechange.paid.confirm.price',
                      `Buy a name change for ${offer.credits} credits? You pick the new name next.`,
                      ['price'],
                      [String(offer.credits)]
                  )
                : localizeWithFallback('namechange.paid.confirm', 'Change your name? You pick the new name next.'),
            buy,
            null,
            null,
            null,
            title
        );

    return (
        <BaseButton className={className} disabled={pending} type="button" onClick={confirmBuy}>
            {offer.credits > 0
                ? localizeWithFallback('namechange.paid.button', `${title} (${offer.credits} credits)`, ['price'], [String(offer.credits)])
                : title}
        </BaseButton>
    );
};
