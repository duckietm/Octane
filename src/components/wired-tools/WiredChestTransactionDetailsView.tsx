import { FurnitureType, type IWiredChestTransactionDetailItem, type IWiredChestTransactionRow } from '@octane/renderer';
import { type FC, useState } from 'react';
import { localizeWithFallback, ProductImageUtility } from '../../api';
import { HANDHELD_MIN_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { wiredItemTypeName } from '../../api/inventory/WiredTradingUtilities';
import coinsIcon from '../../assets/images/inventory/air/furni-icon-credits.png';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { HtmlContent } from '../../common/HtmlContent';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { HandheldWiredButton, HandheldWiredCard, HandheldWiredPage, HandheldWiredPair } from './handheld/HandheldWiredParts';
import { chestTransactionMethodText, missingTransactionFurni } from './WiredChestTransactions.helpers';

export interface WiredChestTransactionDetails {
    transaction: IWiredChestTransactionRow;
    chestIds: number[];
    withdrawn: IWiredChestTransactionDetailItem[];
    deposited: IWiredChestTransactionDetailItem[];
    incomplete: boolean;
}

interface WiredChestTransactionDetailsViewProps {
    details: WiredChestTransactionDetails;
    onClose: () => void;
}

/**
 * AIR TransactionOverviewView: the coins and the furni one side of a transaction moved as tiles (TransactionItemView:
 * the picture, its count only above one, its name on hover), then "+N" for furni the lines do not name, or "Nothing".
 * With `named` the names stand in the tiles, for a phone that has no hover.
 */
const TransactionSide: FC<{
    title: string;
    coins: number;
    furniCount: number;
    items: IWiredChestTransactionDetailItem[];
    incomplete: boolean;
    named?: boolean;
}> = ({ title, coins, furniCount, items, incomplete, named = false }) => {
    const missing = missingTransactionFurni(incomplete, furniCount, items);
    const coinsName = localizeWithFallback('wiredcontracts.element.type.0', 'Coins');
    const missingText = localizeWithFallback('wiredchests.log_details.incomplete_data', 'More furni that are not shown');

    return (
        <div className="octane-chest-log__side">
            <b>{title}</b>
            {coins <= 0 && furniCount <= 0 && <div>{localizeWithFallback('wiredchests.log_details.transactions.none_placeholder', 'Nothing')}</div>}
            {(coins > 0 || !!items.length || missing > 0) && (
                <div className="octane-chest-log__items">
                    {coins > 0 && (
                        <Hint content={coinsName}>
                            <div className="octane-chest-log__item is-coins">
                                <img alt={coinsName} src={coinsIcon} />
                                {coins > 1 && <span>{coins}</span>}
                                {named && <small>{coinsName}</small>}
                            </div>
                        </Hint>
                    )}
                    {items.map((item) => {
                        const name = wiredItemTypeName(item.wallItem, item.typeId, item.posterId);

                        return (
                            <Hint key={`${item.wallItem ? 'w' : 'f'}${item.typeId}:${item.posterId}`} content={name}>
                                <div className="octane-chest-log__item">
                                    <img
                                        alt={name}
                                        src={ProductImageUtility.getProductImageUrl(
                                            item.wallItem ? FurnitureType.WALL : FurnitureType.FLOOR,
                                            item.typeId,
                                            item.posterId
                                        )}
                                    />
                                    {item.quantity > 1 && <span>{item.quantity}</span>}
                                    {named && <small>{name}</small>}
                                </div>
                            </Hint>
                        );
                    })}
                    {missing > 0 && (
                        <Hint content={missingText}>
                            <div className="octane-chest-log__item is-missing">
                                <b>+{missing}</b>
                                {named && <small>{missingText}</small>}
                            </div>
                        </Hint>
                    )}
                </div>
            )}
        </div>
    );
};

/**
 * AIR WiredTransactionDetailsView on transaction_details (400 wide): the method, time, room, chests, user and extra
 * info as key / value lines, then what was withdrawn and what was deposited.
 */
export const WiredChestTransactionDetailsView: FC<WiredChestTransactionDetailsViewProps> = ({ details, onClose }) => {
    const [extraInfoOpen, setExtraInfoOpen] = useState(false);
    const { transaction, chestIds, withdrawn, deposited, incomplete } = details;
    const isHandheld = useIsHandheld();

    // Phone: a page beside the log on its side (over it upright), the lines as a card, each side of the transaction as a card of its own.
    if (isHandheld)
        return (
            <HandheldWiredPage
                side
                title={localizeWithFallback('wiredchests.log_details.title', 'Transaction details')}
                uniqueKey="chest-transaction-details"
                onClose={onClose}
            >
                <HandheldWiredCard>
                    <HandheldWiredPair
                        label={localizeWithFallback('wiredchests.log_details.type', 'Transaction method:')}
                        value={chestTransactionMethodText(transaction.method)}
                    />
                    <HandheldWiredPair
                        label={localizeWithFallback('wiredchests.log_details.timestamp', 'Timestamp:')}
                        value={transaction.readableTimestamp || '-'}
                    />
                    <HandheldWiredPair label={localizeWithFallback('wiredchests.log_details.room_id', 'Room id:')} value={transaction.roomId} />
                    <HandheldWiredPair label={localizeWithFallback('wiredchests.log_details.chest_ids', 'Chest id(s):')} value={chestIds.join(', ') || '-'} />
                    <HandheldWiredPair label={localizeWithFallback('wiredchests.log_details.username', 'Username:')} value={transaction.userName || '-'} />
                    <HandheldWiredPair label={localizeWithFallback('wiredchests.log_details.extra', 'Extra:')} value={transaction.definitionInfo || '-'} />
                    <HandheldWiredButton pressed={extraInfoOpen} testId="wired-chest-extra" onClick={() => setExtraInfoOpen((open) => !open)}>
                        {localizeWithFallback('wiredchests.log_details.extra.title', 'Extra information')}
                    </HandheldWiredButton>
                    {extraInfoOpen && (
                        <div className="octane-handheld-wired__note">
                            <div>
                                {localizeWithFallback(
                                    'wiredchests.log_details.extra.desc.1',
                                    'This can hold additional information relevant to the wired transaction.'
                                )}
                            </div>
                            <HtmlContent
                                html={localizeWithFallback(
                                    'wiredchests.log_details.extra.desc.2',
                                    '<b>1. </b>For <b>WIRED</b> transactions: the furni id of the wired action and the amount of items / currency.'
                                )}
                                policy="text"
                                render={<div />}
                            />
                            <HtmlContent
                                html={localizeWithFallback(
                                    'wiredchests.log_details.extra.desc.3',
                                    '<b>2. </b>For <b>CONTRACT</b> transactions: the contract id and the multiplier used.'
                                )}
                                policy="text"
                                render={<div />}
                            />
                        </div>
                    )}
                </HandheldWiredCard>
                <div className="octane-handheld-wired__heading">{localizeWithFallback('wiredchests.log_details.transactions', 'Transactions:')}</div>
                <div className="octane-handheld-wired__sides">
                    <TransactionSide
                        named
                        coins={transaction.withdrawnCoins}
                        furniCount={transaction.withdrawnFurni}
                        incomplete={incomplete}
                        items={withdrawn}
                        title={localizeWithFallback('wiredchests.log_details.transactions.withdrawn', 'Withdrawals')}
                    />
                    <TransactionSide
                        named
                        coins={transaction.depositedCoins}
                        furniCount={transaction.depositedFurni}
                        incomplete={incomplete}
                        items={deposited}
                        title={localizeWithFallback('wiredchests.log_details.transactions.deposit', 'Deposits')}
                    />
                </div>
            </HandheldWiredPage>
        );

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_MIN_FRAME_SCALE}
                className="octane-widget-chest-log octane-chest-log-details"
                theme="primary-slim"
                uniqueKey="chest-transaction-details"
            >
                <OctaneCardHeaderView headerText={localizeWithFallback('wiredchests.log_details.title', 'Transaction details')} onCloseClick={onClose} />
                <OctaneCardContentView>
                    <div className="octane-chest-log__detail">
                        <div>
                            <b>{localizeWithFallback('wiredchests.log_details.type', 'Transaction method:')}</b>{' '}
                            <span>{chestTransactionMethodText(transaction.method)}</span>
                        </div>
                        <div>
                            <b>{localizeWithFallback('wiredchests.log_details.timestamp', 'Timestamp:')}</b> <span>{transaction.readableTimestamp || '-'}</span>
                        </div>
                        <div>
                            <b>{localizeWithFallback('wiredchests.log_details.room_id', 'Room id:')}</b> <span>{transaction.roomId}</span>
                        </div>
                        <div>
                            <b>{localizeWithFallback('wiredchests.log_details.chest_ids', 'Chest id(s):')}</b> <span>{chestIds.join(', ') || '-'}</span>
                        </div>
                        <div>
                            <b>{localizeWithFallback('wiredchests.log_details.username', 'Username:')}</b> <span>{transaction.userName || '-'}</span>
                        </div>
                        <div className="octane-chest-log__extra">
                            <b>{localizeWithFallback('wiredchests.log_details.extra', 'Extra:')}</b> <span>{transaction.definitionInfo || '-'}</span>
                            <BaseButton
                                aria-expanded={extraInfoOpen}
                                aria-label={localizeWithFallback('wiredchests.log_details.extra.title', 'Extra information')}
                                className="octane-chest-log__extra-button"
                                type="button"
                                onClick={() => setExtraInfoOpen((open) => !open)}
                            >
                                ?
                            </BaseButton>
                        </div>
                        {extraInfoOpen && (
                            <div className="octane-chest-log__extra-info">
                                <b>{localizeWithFallback('wiredchests.log_details.extra.title', 'Extra information')}</b>
                                <div>
                                    {localizeWithFallback(
                                        'wiredchests.log_details.extra.desc.1',
                                        'This can hold additional information relevant to the wired transaction.'
                                    )}
                                </div>
                                <HtmlContent
                                    html={localizeWithFallback(
                                        'wiredchests.log_details.extra.desc.2',
                                        '<b>1. </b>For <b>WIRED</b> transactions: the furni id of the wired action and the amount of items / currency.'
                                    )}
                                    policy="text"
                                    render={<div />}
                                />
                                <HtmlContent
                                    html={localizeWithFallback(
                                        'wiredchests.log_details.extra.desc.3',
                                        '<b>2. </b>For <b>CONTRACT</b> transactions: the contract id and the multiplier used.'
                                    )}
                                    policy="text"
                                    render={<div />}
                                />
                            </div>
                        )}
                        <b>{localizeWithFallback('wiredchests.log_details.transactions', 'Transactions:')}</b>
                        <TransactionSide
                            coins={transaction.withdrawnCoins}
                            furniCount={transaction.withdrawnFurni}
                            incomplete={incomplete}
                            items={withdrawn}
                            title={localizeWithFallback('wiredchests.log_details.transactions.withdrawn', 'Withdrawals')}
                        />
                        <TransactionSide
                            coins={transaction.depositedCoins}
                            furniCount={transaction.depositedFurni}
                            incomplete={incomplete}
                            items={deposited}
                            title={localizeWithFallback('wiredchests.log_details.transactions.deposit', 'Deposits')}
                        />
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
