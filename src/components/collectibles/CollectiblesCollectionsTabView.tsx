import type { CollectibleCollectionData, CollectibleProductData } from '@octane/renderer';
import { type FC, useEffect, useMemo, useState } from 'react';
import { FriendlyTime, LocalizeText, localizeWithFallback } from '../../api';
import checkmarkIcon from '../../assets/images/collectibles/icon_checkmark_small.png';
import { Select } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { HtmlContent } from '../../common/HtmlContent';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../common/ToggleButton';
import {
    bonusTimer,
    chatStyleEasterEggName,
    collectionOwnedCount,
    collectionPreview,
    collectionProgressColor,
    formatCollectibleDate,
    PRODUCT_TYPE_FALLBACKS,
    productTypeKey,
    sortCollections,
    toHexColor
} from '../../hooks/collectibles/collectibles.helpers';
import { getCollectibleProductName, useCollectibles } from '../../hooks/collectibles/useCollectibles';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { CollectibleProductImageView } from './CollectibleProductImageView';
import { CollectiblesLoadingView } from './CollectiblesLoadingView';
import { HandheldCollectiblesCollectionsView, HandheldCollectiblesCollectionView } from './HandheldCollectiblesCollectionsView';

const html = (key: string, fallback: string, parameters: string[], replacements: string[]) => localizeWithFallback(key, fallback, parameters, replacements);

const collectionTitle = (collection: CollectibleCollectionData) =>
    localizeWithFallback(`collectibles.set.${collection.collectionId}`, collection.collectionName || collection.collectionId);

/** `CollectionView`: one set, its preview area (reward, bonus or the picked product) and its products. */
const CollectionDetailView: FC<{ collection: CollectibleCollectionData; onBack?: (() => void) | null }> = ({ collection, onBack = null }) => {
    const { pendingClaims = {}, claimCollection = null } = useCollectibles('pendingClaims', 'claimCollection');
    const isHandheld = useIsHandheld();
    const [selected, setSelected] = useState<CollectibleProductData>(null);
    const [picks, setPicks] = useState({ code: '', count: 0 });
    const [now, setNow] = useState(() => Date.now());
    const owned = collectionOwnedCount(collection);
    const total = collection.items.length;
    const preview = collectionPreview(collection, pendingClaims[collection.collectionId]);
    const timer = preview.kind === 'bonus' ? bonusTimer(collection.bonusStart, collection.bonusEnd, now) : null;
    const selectedItem = selected ? (collection.items.find((item) => item.productCode === selected.productCode) ?? null) : null;

    useEffect(() => setSelected(null), [collection.collectionId]);

    useEffect(() => {
        if (!timer?.visible || timer.expired) return;

        const interval = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(interval);
    }, [timer?.visible, timer?.expired]);

    const complete = owned === total && total > 0;
    const toggleItem = (item: CollectibleProductData) => {
        if (selected?.productCode === item.productCode) {
            setSelected(null);
            return;
        }

        setSelected(item);
        setPicks((current) => ({ code: item.productCode, count: current.code === item.productCode ? current.count + 1 : 1 }));
    };
    const chatName = selectedItem ? chatStyleEasterEggName(picks.count) : '';
    const claim = () => claimCollection?.(collection.collectionId, preview.kind === 'bonus');

    if (isHandheld) {
        return (
            <HandheldCollectiblesCollectionView
                chatName={chatName}
                collection={collection}
                complete={complete}
                owned={owned}
                preview={preview}
                selectedItem={selectedItem}
                timer={timer}
                title={collectionTitle(collection)}
                total={total}
                onBack={onBack}
                onClaim={claim}
                onToggleItem={toggleItem}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-collectibles-collection" data-testid="collectibles-collection">
                <div className="octane-collectibles-collection-header">
                    <span className="octane-collectibles-collection-name">{collectionTitle(collection)}</span>
                    <span className="octane-collectibles-progress-pill is-large" style={{ backgroundColor: toHexColor(collectionProgressColor(owned, total)) }}>
                        {`${owned}/${total}`}
                    </span>
                </div>
                <div className="octane-collectibles-preview">
                    <div className="octane-collectibles-preview-star" />
                    <div className="octane-collectibles-preview-image">
                        {selectedItem ? (
                            <CollectibleProductImageView chatName={chatName} product={selectedItem} />
                        ) : preview.kind === 'collection' ? (
                            <div className="octane-collectibles-collection-default" />
                        ) : (
                            <CollectibleProductImageView product={preview.product} />
                        )}
                    </div>
                    {selectedItem && (
                        <>
                            <div className="octane-collectibles-preview-name">{getCollectibleProductName(selectedItem)}</div>
                            <div className="octane-collectibles-preview-info">
                                <div>
                                    <span>{localizeWithFallback('collectibles.item.type', 'Type')}</span>
                                    <span>
                                        {localizeWithFallback(
                                            productTypeKey(selectedItem.productTypeId),
                                            PRODUCT_TYPE_FALLBACKS[productTypeKey(selectedItem.productTypeId)] ?? ''
                                        )}
                                    </span>
                                </div>
                                <div>
                                    <span>{localizeWithFallback('collectibles.item.rarity', 'Rarity')}</span>
                                    <span>{selectedItem.rarity}</span>
                                </div>
                                <div>
                                    <span>{localizeWithFallback('collectibles.item.xp', 'XP')}</span>
                                    <span>{selectedItem.score}</span>
                                </div>
                            </div>
                            <div className="octane-collectibles-preview-bar">
                                <HtmlContent
                                    html={html(
                                        selectedItem.amount > 0 ? 'collectibles.preview.product.complete' : 'collectibles.preview.product.incomplete',
                                        selectedItem.amount > 0
                                            ? 'You earned <b>%amount%</b> XP with this item!'
                                            : 'Collect this item to get <b>%amount%</b> XP',
                                        ['amount'],
                                        [`<font color="#FFC800">${selectedItem.score}</font>`]
                                    )}
                                    policy="text"
                                />
                            </div>
                        </>
                    )}
                    {!selectedItem && preview.kind !== 'collection' && (
                        <div className="octane-collectibles-completion" data-testid="collectibles-completion">
                            <div className={`octane-collectibles-completion-header${timer?.visible ? ' has-timer' : ''}`}>
                                <span>{localizeWithFallback('collectibles.preview.completion_bonus', 'Completion bonus:')}</span>
                                <span className="octane-collectibles-completion-name">{getCollectibleProductName(preview.product)}</span>
                                {timer?.visible && (
                                    <div className="octane-collectibles-timer">
                                        <div
                                            className={`octane-collectibles-timer-fill${timer.expired ? ' is-expired' : ''}`}
                                            style={{ width: `${Math.round(timer.fraction * 100)}%` }}
                                        />
                                        <span className="octane-collectibles-timer-text">
                                            {timer.expired
                                                ? localizeWithFallback(
                                                      'collectibles.preview.bonus_claim_ended',
                                                      'Bonus item claim period ended - %date%',
                                                      ['date'],
                                                      [formatCollectibleDate(collection.bonusEnd)]
                                                  )
                                                : `${localizeWithFallback('collectibles.preview.time_left', 'Claim this item')}: ${FriendlyTime.format(timer.msLeft / 1000)}`}
                                        </span>
                                    </div>
                                )}
                            </div>
                            {preview.claimable && (
                                <BaseButton
                                    className="octane-collectibles-button is-green octane-collectibles-claim-button"
                                    disabled={preview.waiting}
                                    onClick={claim}
                                >
                                    {localizeWithFallback('collectibles.claim', 'Claim reward')}
                                </BaseButton>
                            )}
                        </div>
                    )}
                    {!selectedItem && (
                        <div className="octane-collectibles-collection-progress">
                            <HtmlContent
                                html={html(
                                    'collectibles.preview.score',
                                    'My current XP for this set: <b>%progress% / %goal%</b>',
                                    ['progress', 'goal'],
                                    [`<font color="#00FF12">${collection.score}</font>`, `${collection.goal}`]
                                )}
                                policy="text"
                            />
                            <div className="octane-collectibles-preview-bar">
                                <HtmlContent
                                    html={html(
                                        complete ? 'collectibles.preview.reward_collected' : 'collectibles.preview.reward',
                                        complete
                                            ? 'You get an extra <b>%amount%</b> XP boost for this complete set!'
                                            : 'Complete the set for an extra <b>%amount%</b> XP',
                                        ['amount'],
                                        [`<font color="#FFC800">${collection.completionXp}</font>`]
                                    )}
                                    policy="text"
                                />
                            </div>
                        </div>
                    )}
                </div>
                <div className="octane-collectibles-item-grid">
                    {collection.items.map((item) => (
                        <ToggleButton
                            key={item.productCode}
                            aria-label={getCollectibleProductName(item)}
                            className={`octane-collectibles-item${selectedItem?.productCode === item.productCode ? ' is-selected' : ''}${item.amount > 0 ? ' is-owned' : ''}`}
                            pressed={selectedItem?.productCode === item.productCode}
                            onClick={() => toggleItem(item)}
                        >
                            <CollectibleProductImageView icon product={item} />
                            <span className={`octane-collectibles-item-amount${item.amount > 0 ? '' : ' is-none'}`}>{`x${item.amount}`}</span>
                            {item.amount > 0 && <img alt="" className="octane-collectibles-item-check" draggable={false} src={checkmarkIcon} />}
                        </ToggleButton>
                    ))}
                </div>
            </div>
        </NativeTextTree>
    );
};

/** `CollectionsTab`: the wallet, sort and search on the left with the sets, the picked set on the right. */
export const CollectiblesCollectionsTabView: FC = () => {
    const { collections = null } = useCollectibles('collections');
    const [sortMode, setSortMode] = useState(0);
    const [search, setSearch] = useState('');
    const [selectedId, setSelectedId] = useState<string>(null);

    const sorted = useMemo(() => (collections ? sortCollections(collections, sortMode) : []), [collections, sortMode]);
    const shown = useMemo(() => {
        const comparison = search.trim().toLowerCase();

        return comparison.length ? sorted.filter((collection) => collectionTitle(collection).toLowerCase().includes(comparison)) : sorted;
    }, [sorted, search]);
    const selected = sorted.find((collection) => collection.collectionId === selectedId) ?? sorted[0] ?? null;
    const isHandheld = useIsHandheld();

    if (collections === null) return <CollectiblesLoadingView />;

    if (isHandheld) {
        return (
            <HandheldCollectiblesCollectionsView
                renderDetail={(onBack) => (selected ? <CollectionDetailView collection={selected} onBack={onBack} /> : null)}
                search={search}
                selectedId={selected?.collectionId ?? null}
                shown={shown}
                sortMode={sortMode}
                title={collectionTitle}
                total={sorted.length}
                onSearch={setSearch}
                onSelect={setSelectedId}
                onSort={setSortMode}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-collectibles-split" data-testid="collectibles-collections">
                <div className="octane-collectibles-side">
                    <Select aria-label={LocalizeText('collectibles.selected_wallet')} className="octane-collectibles-select" disabled value="collector">
                        <option value="collector">{localizeWithFallback('collectibles.collector.wallet', 'Collector Wallet')}</option>
                    </Select>
                    <Select
                        aria-label={localizeWithFallback('collectibles.sort.default', 'Default')}
                        className="octane-collectibles-select"
                        value={String(sortMode)}
                        onChange={(event) => setSortMode(Number(event.target.value))}
                    >
                        <option value="0">{localizeWithFallback('collectibles.sort.default', 'Default')}</option>
                        <option value="1">{localizeWithFallback('collectibles.sort.progress', 'Progress')}</option>
                        <option value="2">{localizeWithFallback('collectibles.sort.score', 'Score')}</option>
                    </Select>
                    <div className="octane-collectibles-search-box">
                        <input
                            aria-label={localizeWithFallback('generic.search', 'Search')}
                            className="octane-collectibles-search"
                            placeholder={localizeWithFallback('generic.search', 'Search')}
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                        {search.length > 0 && (
                            <BaseButton
                                aria-label={localizeWithFallback('generic.clear', 'Clear')}
                                className="octane-collectibles-search-clear"
                                onClick={() => setSearch('')}
                            />
                        )}
                    </div>
                    <div className="octane-collectibles-navigation">
                        {shown.map((collection) => {
                            const owned = collectionOwnedCount(collection);
                            const total = collection.items.length;

                            return (
                                <ToggleButton
                                    key={collection.collectionId}
                                    className={`octane-collectibles-navigation-item${selected?.collectionId === collection.collectionId ? ' is-active' : ''}`}
                                    pressed={selected?.collectionId === collection.collectionId}
                                    onClick={() => setSelectedId(collection.collectionId)}
                                >
                                    {owned > 0 && (
                                        <span
                                            className="octane-collectibles-navigation-hint"
                                            style={{ backgroundColor: toHexColor(collectionProgressColor(owned, total)) }}
                                        />
                                    )}
                                    <span className="octane-collectibles-navigation-title">{collectionTitle(collection)}</span>
                                    {owned > 0 && (
                                        <span
                                            className="octane-collectibles-progress-pill"
                                            style={{ backgroundColor: toHexColor(collectionProgressColor(owned, total)) }}
                                        >
                                            {`${total ? Math.floor((owned * 100) / total) : 0}%`}
                                        </span>
                                    )}
                                </ToggleButton>
                            );
                        })}
                    </div>
                </div>
                {selected ? (
                    <CollectionDetailView collection={selected} />
                ) : (
                    <div className="octane-collectibles-empty">{localizeWithFallback('collectibles.collections.empty', 'There are no collections yet.')}</div>
                )}
            </div>
        </NativeTextTree>
    );
};
