import { type FC, useEffect, useEffectEvent, useMemo, useState } from 'react';
import { FaSearch } from 'react-icons/fa';
import { getMentionDateGroup, type IMentionEntry, LocalizeText, localizeWithFallback, type MentionDateGroup, MentionType } from '../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../common/ToggleButton';
import { requestMentions, requestMoreMentions, useMentionActions, useMentionsSnapshot } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { setMentionsPanelOpen } from '../../hooks/mentions/mentionsStore';
import { useUserDataSnapshot } from '../../hooks/session/useSessionSnapshots';
import { HandheldMentionsView } from './HandheldMentionsView';
import { MentionRowView } from './MentionRowView';

interface MentionsViewProps {
    onClose: () => void;
}

type MentionFilter = 'all' | 'unread' | 'direct' | 'room';

const FILTERS: ReadonlyArray<{ key: MentionFilter; label: string }> = [
    { key: 'all', label: 'mentions.filter.all' },
    { key: 'unread', label: 'mentions.filter.unread' },
    { key: 'direct', label: 'mentions.filter.direct' },
    { key: 'room', label: 'mentions.filter.room' }
];

const GROUP_ORDER: ReadonlyArray<MentionDateGroup> = ['today', 'yesterday', 'older'];
const GROUP_LABEL: Record<MentionDateGroup, string> = {
    today: 'mentions.group.today',
    yesterday: 'mentions.group.yesterday',
    older: 'mentions.group.older'
};

const matchesFilter = (mention: IMentionEntry, filter: MentionFilter): boolean => {
    switch (filter) {
        case 'unread':
            return !mention.read;
        case 'direct':
            return mention.mentionType === MentionType.DIRECT;
        case 'room':
            return mention.mentionType === MentionType.ROOM;
        default:
            return true;
    }
};

const matchesQuery = (mention: IMentionEntry, query: string): boolean => {
    if (!query) return true;

    const q = query.toLowerCase();

    return (
        (mention.senderUsername || '').toLowerCase().includes(q) ||
        (mention.roomName || '').toLowerCase().includes(q) ||
        (mention.message || '').toLowerCase().includes(q)
    );
};

export const MentionsView: FC<MentionsViewProps> = (props) => {
    const { onClose } = props;
    const { mentions, unreadCount, status, hasMore, loadingMore } = useMentionsSnapshot();
    const { userName: ownUsername = '' } = useUserDataSnapshot();
    const { open, goto, remove, markAll } = useMentionActions();
    const [filter, setFilter] = useState<MentionFilter>('all');
    const [query, setQuery] = useState('');
    const isHandheld = useIsHandheld();

    // While the panel is open a new mention lands in the list, so it needs no toast.
    useEffect(() => {
        setMentionsPanelOpen(true);

        return () => setMentionsPanelOpen(false);
    }, []);

    // The list is asked for once at startup; opening the panel only asks again when that never worked.
    const onMount = useEffectEvent(() => {
        if (status === 'idle' || status === 'error') requestMentions();
        // Only the state at the moment it opens matters here.
    });

    useEffect(() => onMount(), []);

    const groups = useMemo(() => {
        const buckets: Record<MentionDateGroup, IMentionEntry[]> = { today: [], yesterday: [], older: [] };

        for (const mention of mentions) {
            if (!matchesFilter(mention, filter)) continue;
            if (!matchesQuery(mention, query)) continue;
            buckets[getMentionDateGroup(mention.timestamp)].push(mention);
        }

        return GROUP_ORDER.map((key) => ({ key, items: buckets[key] })).filter((group) => group.items.length > 0);
    }, [mentions, filter, query]);

    const isLoading = status === 'loading';
    const hasAny = groups.length > 0;
    const isFiltering = filter !== 'all' || query.length > 0;
    const title = `${LocalizeText('mentions.window.title')}${unreadCount > 0 ? ` (${unreadCount})` : ''}`;

    const clearFilters = () => {
        setFilter('all');
        setQuery('');
    };

    if (isHandheld) {
        const empty = hasAny
            ? null
            : isLoading && mentions.length === 0
              ? 'loading'
              : status === 'error' && mentions.length === 0
                ? 'error'
                : mentions.length > 0 && isFiltering
                  ? 'noresults'
                  : 'empty';

        return (
            <HandheldMentionsView
                empty={empty}
                filter={filter}
                filters={FILTERS.map(({ key, label }) => ({ key, label: LocalizeText(label) }))}
                groups={groups.map((group) => ({ ...group, label: LocalizeText(GROUP_LABEL[group.key]) }))}
                hasMore={hasMore}
                isLoading={isLoading}
                loadingMore={loadingMore}
                ownUsername={ownUsername}
                query={query}
                title={title}
                unreadCount={unreadCount}
                onClearFilters={clearFilters}
                onClose={onClose}
                onFilter={(key) => setFilter(key as MentionFilter)}
                onGoto={goto}
                onLoadMore={requestMoreMentions}
                onMarkAll={markAll}
                onOpen={open}
                onQuery={setQuery}
                onRefresh={requestMentions}
                onRemove={remove}
            />
        );
    }

    const renderEmpty = () => {
        if (isLoading && mentions.length === 0) {
            return <span className="mentions-empty-text">{localizeWithFallback('mentions.window.loading', 'Loading mentions...')}</span>;
        }

        if (status === 'error' && mentions.length === 0) {
            return (
                <NativeTextTree>
                    <span className="mentions-empty-text">{localizeWithFallback('mentions.window.error', 'The mentions could not be loaded.')}</span>
                    <BaseButton type="button" className="mentions-filter is-active" onClick={requestMentions}>
                        {localizeWithFallback('mentions.window.retry', 'Try again')}
                    </BaseButton>
                </NativeTextTree>
            );
        }

        if (mentions.length > 0 && isFiltering) {
            return (
                <NativeTextTree>
                    <span className="mentions-empty-text">{localizeWithFallback('mentions.window.noresults', 'No mention matches.')}</span>
                    <BaseButton type="button" className="mentions-filter is-active" onClick={clearFilters}>
                        {localizeWithFallback('mentions.filter.clear', 'Clear the filters')}
                    </BaseButton>
                </NativeTextTree>
            );
        }

        return <span className="mentions-empty-text">{LocalizeText('mentions.window.empty')}</span>;
    };

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                className="mentions-window min-w-0 w-[min(360px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)] has-classic-scrollbar"
                theme="primary-slim"
                uniqueKey="mentions"
            >
                <OctaneCardHeaderView headerText={title} onCloseClick={onClose} />
                <OctaneCardContentView gap={1}>
                    <div className="mentions-search">
                        <FaSearch className="mentions-search-icon" />
                        <input
                            type="text"
                            value={query}
                            aria-label={LocalizeText('generic.search')}
                            placeholder={LocalizeText('generic.search')}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </div>
                    <div className="mentions-toolbar">
                        <fieldset className="mentions-filters min-w-auto" aria-label={LocalizeText('mentions.window.title')}>
                            {FILTERS.map(({ key, label }) => {
                                const active = filter === key;
                                const showCount = key === 'unread' && unreadCount > 0;

                                return (
                                    <ToggleButton
                                        key={key}
                                        type="button"
                                        pressed={active}
                                        className={`mentions-filter ${active ? 'is-active' : ''}`}
                                        onClick={() => setFilter(key)}
                                    >
                                        {LocalizeText(label)}
                                        {showCount ? ` ${unreadCount}` : ''}
                                    </ToggleButton>
                                );
                            })}
                        </fieldset>
                        <BaseButton type="button" className="mentions-refresh" disabled={isLoading} aria-busy={isLoading} onClick={requestMentions}>
                            {localizeWithFallback('mentions.action.refresh', 'Refresh')}
                        </BaseButton>
                    </div>
                    {/* biome-ignore lint/a11y/useSemanticElements: the list holds an empty state and the day groups between itself and its rows, which a ul cannot */}
                    <div className="mentions-list" role="list" aria-busy={isLoading}>
                        {!hasAny && (
                            <div className="mentions-empty">
                                <span className="mentions-empty-glyph" aria-hidden />
                                {renderEmpty()}
                            </div>
                        )}
                        {hasAny &&
                            groups.map((group) => (
                                <div key={group.key} className="mentions-group">
                                    <div className="mentions-group-label">{LocalizeText(GROUP_LABEL[group.key])}</div>
                                    {group.items.map((mention) => (
                                        <MentionRowView
                                            key={`${mention.mentionId}-${mention.timestamp}`}
                                            mention={mention}
                                            onGoto={goto}
                                            onOpen={open}
                                            onRemove={remove}
                                            ownUsername={ownUsername}
                                        />
                                    ))}
                                </div>
                            ))}
                    </div>
                    {hasMore && (
                        <BaseButton type="button" className="mentions-refresh" disabled={loadingMore} aria-busy={loadingMore} onClick={requestMoreMentions}>
                            {loadingMore
                                ? localizeWithFallback('mentions.window.loadingmore', 'Loading...')
                                : localizeWithFallback('mentions.window.loadmore', 'Load older mentions')}
                        </BaseButton>
                    )}
                    {unreadCount > 0 && (
                        <Button className="mentions-markall" variant="primary" onClick={markAll}>
                            {LocalizeText('mentions.window.markall')}
                        </Button>
                    )}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
