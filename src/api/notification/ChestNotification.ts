import donationIcon from '../../assets/images/chest/icon_chest_donation.png';
import emptyIcon from '../../assets/images/chest/icon_chest_empty.png';
import fullIcon from '../../assets/images/chest/icon_chest_full.png';
import wiredTransactionIcon from '../../assets/images/chest/icon_chest_wired_transaction.png';
import withdrawIcon from '../../assets/images/chest/icon_chest_withdraw.png';
import { LocalizeText } from '../utils/LocalizeText';
import { localizeWithFallback } from '../utils/localizeWithFallback';
import { EscapeHtml } from '../utils/SanitizeHtml';

interface ChestNotificationKind {
    key: string;
    fallback: string;
    iconUrl: string;
}

const kind = (name: string, fallback: string, iconUrl: string): ChestNotificationKind => ({
    key: `notification.wired_chests.${name}.message`,
    fallback,
    iconUrl
});

/** What a chest tells its owner, in the order the server numbers the reasons, with the official client's icons. */
const CHEST_NOTIFICATIONS: ChestNotificationKind[] = [
    kind('chest_full', '%chest_name% is now full!', fullIcon),
    kind('donation', '%user_name% donated to %chest_name%', donationIcon),
    kind('someone_withdraws', '%user_name% withdrew items from %chest_name%', withdrawIcon),
    kind('chest_empty', '%chest_name% has just been emptied!', emptyIcon),
    kind('chest_wired_transaction', 'A wired transaction changed the contents of %chest_name%', wiredTransactionIcon)
];

/** The bubble's text is HTML, so the names of the chest and the player go in escaped. */
export const chestNotificationText = (key: string, chestName: string, actorName: string, fallback = ''): string =>
    localizeWithFallback(
        key,
        fallback,
        ['chest_name', 'user_name'],
        [EscapeHtml(chestName || LocalizeText('wiredchests.notification.unnamed')), EscapeHtml(actorName)]
    );

/** The bubble for a chest notification, whose click goes to the chest's room; null for a reason this client does not know. */
export const getChestNotification = (reason: number, chestName: string, actorName: string, roomId: number) => {
    const notification = CHEST_NOTIFICATIONS[reason];

    if (!notification) return null;

    return {
        message: chestNotificationText(notification.key, chestName, actorName, notification.fallback),
        iconUrl: notification.iconUrl,
        linkUrl: roomId > 0 ? `navigator/goto/${roomId}` : null
    };
};
