import { WiredRewardResultMessageEvent, WiredTradeErrorEvent, WiredTransactionFailEvent, WiredTransactionSuccessEvent } from '@octane/renderer';
import { LocalizeText, NotificationAlertType, NotificationBubbleType } from '../../api';
import {
    WIRED_TRADE_ERROR_ICON,
    WIRED_TRANSACTION_FAIL_ICON,
    WIRED_TRANSACTION_SUCCESS_ICON,
    wiredTradeErrorMessage,
    wiredTransactionFailReason
} from '../../api/inventory/WiredTradingUtilities';
import { wiredRewardResultAlert } from '../../api/wired/WiredRewardResult';
import { useMessageEvent } from '../events';
import { receiveWiredReward } from '../rooms/widgets/wiredRewardStore';

type SimpleAlert = (message: string, type?: string, clickUrl?: string, clickUrlText?: string, title?: string) => void;
type ShowSingleBubble = (message: string, type: string, imageUrl?: string, internalLink?: string) => void;

/** The bubbles and alerts of the wired transactions, trades and rewards. */
export const useWiredTransactionNotifications = (simpleAlert: SimpleAlert, showSingleBubble: ShowSingleBubble) => {
    useMessageEvent<WiredTransactionFailEvent>(WiredTransactionFailEvent, (event) => {
        const reasonText = wiredTransactionFailReason(event.getParser().failureReason);
        const message = LocalizeText('wired_transactions.notification.fail', ['reason'], [reasonText]);

        showSingleBubble(message, NotificationBubbleType.INFO, WIRED_TRANSACTION_FAIL_ICON);
    });

    // WiredTradeError: a refused trade action, with AIR's trading error icon (e.g. 5, more than the requirements ask).
    useMessageEvent<WiredTradeErrorEvent>(WiredTradeErrorEvent, (event) => {
        const parser = event.getParser();

        showSingleBubble(wiredTradeErrorMessage(parser.tradeErrorId, LocalizeText), NotificationBubbleType.INFO, WIRED_TRADE_ERROR_ICON);
    });

    // WiredTransactionSuccess. AIR RewardNotificationController keeps every reward under its own id: one that opens by
    // itself opens its popup (FurnitureWiredChestRewardView) now, the others get the click-to-popup text whose link
    // opens that reward, not whichever came last.
    useMessageEvent<WiredTransactionSuccessEvent>(WiredTransactionSuccessEvent, (event) => {
        const parser = event.getParser();
        const rewardLink = receiveWiredReward(parser);
        const key = `wired_transactions.notification.success.${parser.successType}`;

        showSingleBubble(LocalizeText(rewardLink ? `${key}.click_to_popup` : key), NotificationBubbleType.INFO, WIRED_TRANSACTION_SUCCESS_ICON, rewardLink);
    });

    useMessageEvent<WiredRewardResultMessageEvent>(WiredRewardResultMessageEvent, (event) => {
        // Official: a product, a badge, or a refusal with its reason; no reason is dropped.
        const { titleKey, bodyKey } = wiredRewardResultAlert(event.getParser().reason);

        simpleAlert(LocalizeText(bodyKey), NotificationAlertType.DEFAULT, null, null, LocalizeText(titleKey));
    });
};
