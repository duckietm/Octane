import { TradingListAddItemComposer, TradingListAddItemsComposer } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { FaChevronLeft, FaChevronRight, FaLock, FaUnlock } from 'react-icons/fa';
import {
    GetConfigurationValue,
    type GroupItem,
    getGroupItemKey,
    getTradeItemKey,
    getTradeOfferSummary,
    type IFurnitureItem,
    isTradeOfferingCredits,
    LocalizeText,
    localizeWithFallback,
    NotificationAlertType,
    SendMessageComposer,
    TradeState
} from '../../../../api';
import { isPhotoItem } from '../../../../api/inventory/InventoryPhoto';
import { getTradeInfoText, otherOfferText, ownOfferTitle } from '../../../../api/inventory/TradeDisplay';
import { clampTradeQuantity } from '../../../../api/inventory/TradeQuantity';
import coinsIcon from '../../../../assets/images/catalog/air/currency-credit-big.png';
import { AutoGrid, BaseButton, Button, Column, Flex, Grid, LayoutGridItem, Text } from '../../../../common';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useInventoryTrade, useNotificationActions } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { InventoryFurnitureSearchView } from './InventoryFurnitureSearchView';
import { InventoryItemPlaquesView } from './InventoryItemPlaquesView';
import { TradeCoinsPopupView, TradeItemPopupView } from './TradeItemPopupView';

/** What a stack can still put on the table: an untradeable furni shows, greyed out. */
const tradableCount = (group: GroupItem | null): number => group?.getTradeItems(Number.MAX_SAFE_INTEGER).length ?? 0;

interface InventoryTradeViewProps {
    cancelTrade: () => void;
}

const MAX_ITEMS_TO_TRADE: number = 9;

/** The most items one side can offer in a trade (the server's RoomTrade.MAX_OFFERED_ITEMS, as in AIR). */
const MAX_OFFERED_ITEMS = 1500;

export const InventoryTradeView: FC<InventoryTradeViewProps> = (props) => {
    const { cancelTrade = null } = props;
    const [groupItem, setGroupItem] = useState<GroupItem>(null);
    const [ownGroupItem, setOwnGroupItem] = useState<GroupItem>(null);
    const [otherGroupItem, setOtherGroupItem] = useState<GroupItem>(null);
    const [filteredGroupItems, setFilteredGroupItems] = useState<GroupItem[]>(null);
    const [quantity, setQuantity] = useState<number>(1);
    const {
        ownUser = null,
        otherUser = null,
        groupItems = [],
        tradeState = TradeState.TRADING_STATE_READY,
        progressTrade = null,
        removeItem = null,
        countdown = 0
    } = useInventoryTrade('ownUser', 'otherUser', 'groupItems', 'tradeState', 'progressTrade', 'removeItem', 'countdown');
    const isHandheld = useIsHandheld();
    const { simpleAlert = null } = useNotificationActions();

    const canTradeItem = (item: IFurnitureItem) => {
        if (!ownUser || ownUser.accepts || !ownUser.userItems) return false;

        if (ownUser.userItems.length < MAX_ITEMS_TO_TRADE) return true;

        return !!ownUser.userItems.getValue(getTradeItemKey(item, isPhotoItem(item)));
    };

    // The stack to offer from is passed in by a double-click: the selection may still be another stack.
    const attemptItemOffer = (count: number, target: GroupItem = groupItem) => {
        if (!target) return;

        const tradeItems = target.getTradeItems(count);

        if (!tradeItems?.length) return;

        let coreItem: IFurnitureItem = null;
        const itemIds: number[] = [];

        for (const item of tradeItems) {
            itemIds.push(item.id);

            if (!coreItem) coreItem = item;
        }

        // The server takes at most 1500 items in one offer (RoomTrade.MAX_OFFERED_ITEMS) and drops a larger batch without a
        // word; the count is of items, not of the different stacks.
        if ((ownUser.itemCount ?? 0) + itemIds.length <= MAX_OFFERED_ITEMS) {
            if (!coreItem.isGroupable && itemIds.length) {
                // The same check as a stack: no change after accepting, and the cap on different item types.
                if (!canTradeItem(coreItem)) return;

                SendMessageComposer(new TradingListAddItemComposer(itemIds.pop()));
            } else {
                const tradeIds: number[] = [];

                for (const itemId of itemIds) {
                    if (canTradeItem(coreItem)) {
                        tradeIds.push(itemId);
                    }
                }

                if (tradeIds.length) {
                    if (tradeIds.length === 1) {
                        SendMessageComposer(new TradingListAddItemComposer(tradeIds.pop()));
                    } else {
                        SendMessageComposer(new TradingListAddItemsComposer(...tradeIds));
                    }
                }
            }
        } else {
            simpleAlert(
                LocalizeText('trading.items.too_many_items.desc'),
                NotificationAlertType.DEFAULT,
                null,
                null,
                LocalizeText('trading.items.too_many_items.title')
            );
        }
    };

    const getLockIcon = (accepts: boolean) => {
        if (accepts) {
            return <FaLock className="text-success fa-icon" />;
        } else {
            return <FaUnlock className="text-danger fa-icon" />;
        }
    };

    const changeCount = (totalItemCount: number) => {
        // Offer the amount once checked: the raw field could be NaN, which offered the whole stack.
        const count = clampTradeQuantity(quantity, totalItemCount);

        if (count <= 0) return;

        setQuantity(count);
        attemptItemOffer(count);
    };

    useEffect(() => {
        setQuantity(1);
    }, [groupItem]);

    // An offer replaces the changed groups with new copies: the selection kept the old copy, lost its highlight and
    // offered items that were already in the trade.
    useEffect(() => {
        setGroupItem((prevValue) => {
            if (!prevValue) return prevValue;

            const key = getGroupItemKey(prevValue);

            return groupItems.find((group) => getGroupItemKey(group) === key) ?? null;
        });
    }, [groupItems]);

    if (tradeState === TradeState.TRADING_STATE_READY || !ownUser || !otherUser) return null;

    // The server says when an account may not trade; without this the trade just never completes.
    let tradeBlockedWarning: string = null;

    if (!ownUser.canTrade && !otherUser.canTrade)
        tradeBlockedWarning = localizeWithFallback('inventory.trading.warning.both_accounts_disabled', 'Neither of you can trade right now.');
    else if (!ownUser.canTrade)
        tradeBlockedWarning = localizeWithFallback('inventory.trading.warning.own_account_disabled', 'Your account can not trade right now.');
    else if (!otherUser.canTrade)
        tradeBlockedWarning = localizeWithFallback(
            'inventory.trading.warning.others_account_disabled',
            `${otherUser.userName} can not trade right now.`,
            ['otherusername'],
            [otherUser.userName]
        );

    // AIR TradingView.showOfferInfo / updateActionState: with trading.warning.enabled each side shows its item count and
    // credit value, and an orange line warns that credit furni turns into wallet credits once either side offers some.
    const tradeWarningEnabled = GetConfigurationValue<boolean>('trading.warning.enabled', true) !== false;
    const offerSummary = (user: typeof ownUser) => {
        if (!tradeWarningEnabled) return null;

        const summary = getTradeOfferSummary(user);

        return (
            <NativeTextTree>
                <div className="octane-trade-offer-summary flex flex-col text-xs text-black">
                    <span className="is-items">{summary.items}</span>
                    <span className="is-credits">{summary.credits}</span>
                </div>
            </NativeTextTree>
        );
    };
    const ownTitle = ownOfferTitle(LocalizeText('inventory.trading.you'), LocalizeText('inventory.trading.areoffering'));
    const showsCoins = tradeWarningEnabled && otherUser.creditsCount > 0;
    const creditWarning =
        tradeWarningEnabled && isTradeOfferingCredits(ownUser, otherUser)
            ? localizeWithFallback('inventory.trading.warning.credits', 'Credit furni will be converted to credits in your purse')
            : null;

    return (
        <NativeTextTree>
            {tradeBlockedWarning && <div className="mb-1 rounded bg-[#ffe6b3] px-2 py-1 text-xs text-black">{tradeBlockedWarning}</div>}
            <Grid>
                <Column overflow="hidden" size={4}>
                    <InventoryFurnitureSearchView groupItems={groupItems} setGroupItems={setFilteredGroupItems} />
                    <Flex column fullHeight gap={2} justifyContent="between" overflow="hidden">
                        <AutoGrid columnCount={3}>
                            {filteredGroupItems &&
                                filteredGroupItems.length > 0 &&
                                filteredGroupItems.map((item, index) => {
                                    const count = tradableCount(item);
                                    const unlocked = item.getUnlockedCount();

                                    return (
                                        <LayoutGridItem
                                            // biome-ignore lint/suspicious/noArrayIndexKey: a stack has no id, its furni and data are not guaranteed unique among the stacks, and the tile keeps no state
                                            key={index}
                                            className={!count ? 'opacity-50 ' : ''}
                                            component="div"
                                            itemActive={groupItem === item}
                                            itemCount={unlocked}
                                            itemImage={item.iconUrl}
                                            itemUniqueNumber={item.stuffData.uniqueNumber}
                                            onClick={() => count && setGroupItem(item)}
                                            onDoubleClick={() => {
                                                // A stack with every item locked offers nothing, not the one selected before.
                                                if (!count) return;

                                                setGroupItem(item);
                                                attemptItemOffer(1, item);
                                            }}
                                        >
                                            {count > 0 && groupItem === item && (
                                                <Button
                                                    className="bottom-1 inset-e-1 z-5 min-h-0 text-[8px] px-0.5 py-px"
                                                    position="absolute"
                                                    variant="success"
                                                    onClick={() => attemptItemOffer(1)}
                                                >
                                                    <FaChevronRight className="fa-icon" />
                                                </Button>
                                            )}
                                        </LayoutGridItem>
                                    );
                                })}
                        </AutoGrid>
                        <Column alignItems="end" gap={1}>
                            <Grid overflow="hidden">
                                <Column overflow="hidden" size={6}>
                                    <NumberInput
                                        className="w-12.25 min-h-[calc(1.5em+ .5rem+2px)] px-2 py-1 rounded-[.2rem] form-control-sm"
                                        disabled={!tradableCount(groupItem)}
                                        placeholder={LocalizeText('catalog.bundlewidget.spinner.select.amount')}
                                        value={quantity}
                                        onChange={(event) => setQuantity(event.target.valueAsNumber)}
                                    />
                                </Column>
                                <Column overflow="hidden" size={6}>
                                    <Button
                                        className="octane-trade-button"
                                        disabled={!tradableCount(groupItem)}
                                        variant="secondary"
                                        onClick={() => changeCount(tradableCount(groupItem))}
                                    >
                                        {localizeWithFallback('inventory.trading.offer', 'Offer')}
                                    </Button>
                                </Column>
                            </Grid>
                            <div className="badge bg-muted w-full">{groupItem ? groupItem.name : LocalizeText('catalog_selectproduct')}</div>
                        </Column>
                    </Flex>
                </Column>
                <Column overflow="hidden" size={8}>
                    <Grid overflow="hidden">
                        <Column overflow="hidden" size={6}>
                            <div className="flex justify-between items-center">
                                <Text className="octane-trade-offer-title">
                                    <span className="octane-trade-offer-user">{ownTitle.user}</span> {ownTitle.text}
                                </Text>
                                {getLockIcon(ownUser.accepts)}
                            </div>
                            <AutoGrid columnCount={3}>
                                {Array.from(Array(MAX_ITEMS_TO_TRADE), (_, i) => {
                                    const item = ownUser.userItems.getWithIndex(i) || null;

                                    // biome-ignore lint/suspicious/noArrayIndexKey: the nine slots are positions of the trade grid, empty ones included
                                    if (!item) return <LayoutGridItem key={i} />;

                                    return (
                                        // biome-ignore lint/suspicious/noArrayIndexKey: the nine slots are positions of the trade grid, empty ones included
                                        <TradeItemPopupView key={i} group={item}>
                                            <LayoutGridItem
                                                component="div"
                                                itemActive={isHandheld && ownGroupItem === item}
                                                itemCount={item.getTotalCount()}
                                                itemImage={item.iconUrl}
                                                itemUniqueNumber={item.stuffData.uniqueNumber}
                                                onClick={() => (isHandheld ? setOwnGroupItem(item) : removeItem(item))}
                                                onDoubleClick={() => isHandheld && removeItem(item)}
                                            >
                                                <InventoryItemPlaquesView groupItem={item} />
                                                {isHandheld && ownGroupItem === item && (
                                                    <Button
                                                        className="bottom-1 inset-s-1 z-5 min-h-0 text-[8px] px-0.5 py-px"
                                                        position="absolute"
                                                        variant="danger"
                                                        onClick={() => removeItem(item)}
                                                    >
                                                        <FaChevronLeft className="fa-icon" />
                                                    </Button>
                                                )}
                                            </LayoutGridItem>
                                        </TradeItemPopupView>
                                    );
                                })}
                            </AutoGrid>
                            {isHandheld && (
                                <div className="badge bg-muted w-full">{ownGroupItem ? ownGroupItem.name : LocalizeText('catalog_selectproduct')}</div>
                            )}
                            {offerSummary(ownUser)}
                        </Column>
                        <Column overflow="hidden" size={6}>
                            <div className="flex justify-between items-center">
                                <Text className="octane-trade-offer-title">
                                    <span className="octane-trade-offer-user">{otherUser.userName}</span>{' '}
                                    {otherOfferText(LocalizeText('inventory.trading.isoffering'))}
                                </Text>
                                {getLockIcon(otherUser.accepts)}
                            </div>
                            <AutoGrid columnCount={3}>
                                {Array.from(Array(MAX_ITEMS_TO_TRADE), (_, i) => {
                                    const item = otherUser.userItems.getWithIndex(i) || null;

                                    if (!item && showsCoins && i === otherUser.userItems.length) {
                                        return (
                                            // biome-ignore lint/suspicious/noArrayIndexKey: the nine slots are positions of the trade grid, empty ones included
                                            <TradeCoinsPopupView key={i}>
                                                <LayoutGridItem itemCount={otherUser.creditsCount} itemCountMinimum={0} itemImage={coinsIcon} />
                                            </TradeCoinsPopupView>
                                        );
                                    }

                                    // biome-ignore lint/suspicious/noArrayIndexKey: the nine slots are positions of the trade grid, empty ones included
                                    if (!item) return <LayoutGridItem key={i} />;

                                    return (
                                        // biome-ignore lint/suspicious/noArrayIndexKey: the nine slots are positions of the trade grid, empty ones included
                                        <TradeItemPopupView key={i} group={item}>
                                            <LayoutGridItem
                                                aria-pressed={otherGroupItem === item}
                                                component={BaseButton}
                                                itemActive={otherGroupItem === item}
                                                itemCount={item.getTotalCount()}
                                                itemImage={item.iconUrl}
                                                itemUniqueNumber={item.stuffData.uniqueNumber}
                                                onClick={() => setOtherGroupItem(item)}
                                            >
                                                <InventoryItemPlaquesView groupItem={item} />
                                            </LayoutGridItem>
                                        </TradeItemPopupView>
                                    );
                                })}
                            </AutoGrid>
                            <div className="badge bg-muted w-full">{otherGroupItem ? otherGroupItem.name : LocalizeText('catalog_selectproduct')}</div>
                            {offerSummary(otherUser)}
                        </Column>
                    </Grid>
                    {creditWarning && (
                        <div
                            className="octane-trade-credit-warning mb-1 rounded border border-[#fc9228] bg-[#fc9228] px-1.25 py-1.25 text-xs text-black"
                            role="status"
                        >
                            {creditWarning}
                        </div>
                    )}
                    <div className="octane-trade-info-text" role="status">
                        {getTradeInfoText(tradeState)}
                    </div>
                    <div className="flex grow! justify-between">
                        <Button className="octane-trade-button" variant="secondary" onClick={cancelTrade}>
                            {LocalizeText('generic.cancel')}
                        </Button>
                        {tradeState === TradeState.TRADING_STATE_READY && (
                            <Button
                                className="octane-trade-button"
                                disabled={!ownUser.itemCount && !otherUser.itemCount}
                                variant="secondary"
                                onClick={progressTrade}
                            >
                                {LocalizeText('inventory.trading.accept')}
                            </Button>
                        )}
                        {tradeState === TradeState.TRADING_STATE_RUNNING && (
                            <Button
                                className="octane-trade-button"
                                disabled={!ownUser.itemCount && !otherUser.itemCount}
                                variant="secondary"
                                onClick={progressTrade}
                            >
                                {LocalizeText(ownUser.accepts ? 'inventory.trading.modify' : 'inventory.trading.accept')}
                            </Button>
                        )}
                        {tradeState === TradeState.TRADING_STATE_COUNTDOWN && (
                            <Button className="octane-trade-button" disabled variant="secondary">
                                {LocalizeText('inventory.trading.countdown', ['counter'], [countdown.toString()])}
                            </Button>
                        )}
                        {tradeState === TradeState.TRADING_STATE_CONFIRMING && (
                            <Button className="octane-trade-button" variant="secondary" onClick={progressTrade}>
                                {LocalizeText('inventory.trading.confirm')}
                            </Button>
                        )}
                        {tradeState === TradeState.TRADING_STATE_CONFIRMED && (
                            <Button className="octane-trade-button" disabled variant="secondary">
                                {LocalizeText('inventory.trading.confirm')}
                            </Button>
                        )}
                    </div>
                </Column>
            </Grid>
        </NativeTextTree>
    );
};
