import {
    AdvancedMap,
    GetSessionDataManager,
    TradingAcceptComposer,
    TradingAcceptEvent,
    TradingCancelComposer,
    TradingCloseComposer,
    TradingCloseEvent,
    TradingCloseParser,
    TradingCompletedEvent,
    TradingConfirmationComposer,
    TradingConfirmationEvent,
    TradingListItemEvent,
    TradingListItemRemoveComposer,
    TradingNotOpenEvent,
    TradingOpenEvent,
    TradingOpenFailedEvent,
    TradingOtherNotAllowedEvent,
    TradingUnacceptComposer,
    TradingYouAreNotAllowedEvent
} from '@octane/renderer';
import { useEffect, useRef, useState } from 'react';
import { createSharedFieldsHook, registerSharedHook } from '@/state/useSharedHook';
import {
    CloneObject,
    GetRoomSession,
    type GroupItem,
    LocalizeText,
    parseTradeItems,
    SendMessageComposer,
    TradeState,
    TradeUserData,
    TradingNotificationType
} from '../../api';
import { reopenedTradeState } from '../../api/inventory/TradeReopen';
import { useMessageEvent } from '../events';
import { useNotificationActions } from '../notification';
import { useInventoryFurni } from './useInventoryFurni';

/**
 * Gives the inventory back every item a trade had locked.
 *
 * Offering an item locks it so it cannot be placed, sold or recycled while the trade
 * holds it. Nothing released that lock: on a cancelled trade the server returns the
 * items and sends no inventory packet at all, so a rare that was offered and then taken
 * back stayed locked - Place disabled, no sale, no recycle - until the inventory was
 * reloaded.
 */
export const unlockAllGroups = (groupItems: GroupItem[]): GroupItem[] =>
    groupItems.map((groupItem) => {
        const copy = groupItem.clone();

        copy.unlockAllItems();

        return copy;
    });

/**
 * Locks the items of the own offer and unlocks those the trade locked before and no longer offers. Every changed
 * group is a copy, as at the other lock sites, and a lock the trade did not set (the recycler's) is kept.
 */
export const lockTradeOfferedItems = (groupItems: GroupItem[], tradeRefs: readonly number[], previousTradeRefs: ReadonlySet<number>): GroupItem[] => {
    let changed = false;

    const next = groupItems.map((groupItem) => {
        const keptRefs = groupItem.items.filter((item) => item.locked && !previousTradeRefs.has(item.ref)).map((item) => item.ref);
        const copy = groupItem.clone();

        if (!copy.lockItemIds([...tradeRefs, ...keptRefs])) return groupItem;

        changed = true;

        return copy;
    });

    return changed ? next : groupItems;
};

/** How long both sides look at the offers before they can confirm; it runs on when the window is minimised. */
const TRADE_COUNTDOWN_SECONDS = 3;

const useInventoryTradeState = () => {
    const [ownUser, setOwnUser] = useState<TradeUserData>(null);
    const ownUserRef = useRef<TradeUserData>(null);
    // The refs the own offer locked last, so a later offer unlocks only what it no longer holds.
    const tradeLockedRefsRef = useRef<ReadonlySet<number>>(new Set());
    ownUserRef.current = ownUser;
    const [otherUser, setOtherUser] = useState<TradeUserData>(null);
    const [tradeState, setTradeState] = useState(TradeState.TRADING_STATE_READY);
    const [countdown, setCountdown] = useState(0);
    const {
        groupItems = [],
        setGroupItems = null,
        activate = null,
        deactivate = null
    } = useInventoryFurni('groupItems', 'setGroupItems', 'activate', 'deactivate');
    const { simpleAlert = null, showTradeAlert = null } = useNotificationActions();
    const isTrading = tradeState >= TradeState.TRADING_STATE_RUNNING;

    const progressTrade = () => {
        switch (tradeState) {
            case TradeState.TRADING_STATE_RUNNING:
                if (!otherUser.itemCount && !ownUser.accepts) {
                    simpleAlert(LocalizeText('inventory.trading.warning.other_not_offering'), null, null, null);
                }

                if (ownUser.accepts) {
                    SendMessageComposer(new TradingUnacceptComposer());
                } else {
                    SendMessageComposer(new TradingAcceptComposer());
                }
                return;
            case TradeState.TRADING_STATE_CONFIRMING:
                SendMessageComposer(new TradingConfirmationComposer());

                setTradeState(TradeState.TRADING_STATE_CONFIRMED);
                return;
        }
    };

    const removeItem = (group: GroupItem) => {
        const item = group.getLastItem();

        if (!item) return;

        SendMessageComposer(new TradingListItemRemoveComposer(item.id));
    };

    const unlockOfferedItems = () => {
        tradeLockedRefsRef.current = new Set();
        setGroupItems(unlockAllGroups);
    };

    const stopTrading = () => {
        if (!isTrading) return;

        switch (tradeState) {
            case TradeState.TRADING_STATE_RUNNING:
                SendMessageComposer(new TradingCloseComposer());
                return;
            default:
                SendMessageComposer(new TradingCancelComposer());
                return;
        }
    };

    useMessageEvent<TradingAcceptEvent>(TradingAcceptEvent, (event) => {
        const parser = event.getParser();

        if (!ownUser || !otherUser) return;

        if (ownUser.userId === parser.userID) {
            setOwnUser((prevValue) => {
                const newValue = CloneObject(prevValue);

                newValue.accepts = parser.userAccepts;

                return newValue;
            });
        } else if (otherUser.userId === parser.userID) {
            setOtherUser((prevValue) => {
                const newValue = CloneObject(prevValue);

                newValue.accepts = parser.userAccepts;

                return newValue;
            });
        }

        // A side taking back its acceptance during the countdown stops it, as on the server.
        if (!parser.userAccepts) setTradeState(reopenedTradeState);
    });

    useMessageEvent<TradingCloseEvent>(TradingCloseEvent, (event) => {
        const parser = event.getParser();

        if (parser.reason === TradingCloseParser.ERROR_WHILE_COMMIT) {
            showTradeAlert(TradingNotificationType.ERROR_WHILE_COMMIT);
        } else {
            if (ownUser && parser.userID !== ownUser.userId) {
                showTradeAlert(TradingNotificationType.THEY_CANCELLED);
            }
        }

        unlockOfferedItems();

        setOwnUser(null);
        setOtherUser(null);
        setTradeState(TradeState.TRADING_STATE_READY);
    });

    useMessageEvent<TradingCompletedEvent>(TradingCompletedEvent, () => {
        unlockOfferedItems();

        setOwnUser(null);
        setOtherUser(null);
        setTradeState(TradeState.TRADING_STATE_READY);
    });

    useMessageEvent<TradingConfirmationEvent>(TradingConfirmationEvent, () => {
        setCountdown(TRADE_COUNTDOWN_SECONDS);
        setTradeState(TradeState.TRADING_STATE_COUNTDOWN);
    });

    useEffect(() => {
        if (tradeState !== TradeState.TRADING_STATE_COUNTDOWN) return;

        const handle = window.setTimeout(() => {
            setCountdown((value) => value - 1);
            if (countdown <= 1) setTradeState(TradeState.TRADING_STATE_CONFIRMING);
        }, 1000);

        return () => window.clearTimeout(handle);
    }, [tradeState, countdown]);

    useMessageEvent<TradingListItemEvent>(TradingListItemEvent, (event) => {
        const parser = event.getParser();
        const firstUserItems = parseTradeItems(parser.firstUserItemArray);
        const secondUserItems = parseTradeItems(parser.secondUserItemArray);

        // A list that arrives with no trade open has nobody to apply to.
        setOwnUser((prevValue) => {
            if (!prevValue) return prevValue;

            const newValue = CloneObject(prevValue);

            if (newValue.userId === parser.firstUserID) {
                newValue.creditsCount = parser.firstUserNumCredits;
                newValue.itemCount = parser.firstUserNumItems;
                newValue.userItems = firstUserItems;
            } else {
                newValue.creditsCount = parser.secondUserNumCredits;
                newValue.itemCount = parser.secondUserNumItems;
                newValue.userItems = secondUserItems;
            }

            // Every change to the offer clears both acceptances on the server, which does not say so.
            newValue.accepts = false;

            return newValue;
        });

        // The own offer locks its items in the inventory. Worked out here, not inside the updater above: a state
        // update inside another updater runs again whenever that updater does.
        const ownItems = ownUserRef.current?.userId === parser.firstUserID ? firstUserItems : secondUserItems;
        const tradeIds: number[] = [];

        for (const groupItem of ownItems.getValues()) {
            for (const item of groupItem.items) tradeIds.push(item.ref);
        }

        const previousTradeRefs = tradeLockedRefsRef.current;

        tradeLockedRefsRef.current = new Set(tradeIds);
        setGroupItems((prevValue) => lockTradeOfferedItems(prevValue, tradeIds, previousTradeRefs));

        setOtherUser((prevValue) => {
            if (!prevValue) return prevValue;

            const newValue = CloneObject(prevValue);

            if (newValue.userId === parser.firstUserID) {
                newValue.creditsCount = parser.firstUserNumCredits;
                newValue.itemCount = parser.firstUserNumItems;
                newValue.userItems = firstUserItems;
            } else {
                newValue.creditsCount = parser.secondUserNumCredits;
                newValue.itemCount = parser.secondUserNumItems;
                newValue.userItems = secondUserItems;
            }

            newValue.accepts = false;

            return newValue;
        });

        setTradeState(reopenedTradeState);
    });

    useMessageEvent<TradingNotOpenEvent>(TradingNotOpenEvent, () => {
        // Nothing to do: the trade simply never opened.
    });

    useMessageEvent<TradingOpenEvent>(TradingOpenEvent, (event) => {
        const parser = event.getParser();

        // The ids come from the packet: the room may not list one of the two users (yet), and then only the name is missing.
        const ownUserId = GetSessionDataManager().userId;
        const userDataManager = GetRoomSession()?.userDataManager;
        const firstUserName = userDataManager?.getUserData(parser.userID)?.name ?? '';
        const secondUserName = userDataManager?.getUserData(parser.otherUserID)?.name ?? '';

        const firstUser = new TradeUserData();

        firstUser.userItems = new AdvancedMap();

        const secondUser = new TradeUserData();

        secondUser.userItems = new AdvancedMap();

        if (parser.userID === ownUserId) {
            firstUser.userId = parser.userID;
            firstUser.userName = firstUserName;
            firstUser.canTrade = parser.userCanTrade;

            secondUser.userId = parser.otherUserID;
            secondUser.userName = secondUserName;
            secondUser.canTrade = parser.otherUserCanTrade;
        } else if (parser.otherUserID === ownUserId) {
            firstUser.userId = parser.otherUserID;
            firstUser.userName = secondUserName;
            firstUser.canTrade = parser.otherUserCanTrade;

            secondUser.userId = parser.userID;
            secondUser.userName = firstUserName;
            secondUser.canTrade = parser.userCanTrade;
        }

        ownUserRef.current = firstUser;
        setOwnUser(firstUser);
        setOtherUser(secondUser);
        setTradeState(TradeState.TRADING_STATE_RUNNING);
    });

    useMessageEvent<TradingOpenFailedEvent>(TradingOpenFailedEvent, (event) => {
        const parser = event.getParser();

        showTradeAlert(parser.reason, parser.otherUserName);
    });

    useMessageEvent<TradingOtherNotAllowedEvent>(TradingOtherNotAllowedEvent, () => {
        showTradeAlert(TradingNotificationType.THEY_NOT_ALLOWED);
    });

    useMessageEvent<TradingYouAreNotAllowedEvent>(TradingYouAreNotAllowedEvent, () => {
        showTradeAlert(TradingNotificationType.YOU_NOT_ALLOWED);
    });

    useEffect(() => {
        if (tradeState === TradeState.TRADING_STATE_READY) return;

        const id = activate();

        return () => deactivate(id);
    }, [tradeState, activate, deactivate]);

    return { ownUser, otherUser, tradeState, countdown, isTrading, groupItems, progressTrade, removeItem, stopTrading };
};

export const useInventoryTrade = createSharedFieldsHook(useInventoryTradeState);

registerSharedHook(useInventoryTradeState);
