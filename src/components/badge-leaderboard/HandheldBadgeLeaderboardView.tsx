import type { FC } from 'react';
import { type BadgeLeaderboardEntry, formatLeaderboardRank, LocalizeText } from '../../api';
import { LayoutAvatarImageView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { DraggableWindow } from '../../common/draggable-window';
import { HandheldActionBar, HandheldPageButton } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

export interface HandheldBadgeLeaderboardCategory {
    key: string;
    /** The board's name in the menu (the tab's pill). */
    option: string;
}

export interface HandheldBadgeLeaderboardRow {
    entry: BadgeLeaderboardEntry;
    isCurrentUser: boolean;
    /** The viewer's own row below the page, when they are not on the page in view. */
    isViewerExtra?: boolean;
}

export interface HandheldBadgeLeaderboardViewProps {
    categories: HandheldBadgeLeaderboardCategory[];
    activeKey: string;
    onCategory: (key: string) => void;
    /** The board's title (the desktop's drop-down trigger). */
    title: string;
    /** What the board ranks; null until the boards are there. */
    info: string | null;
    emblem: string | null;
    rows: HandheldBadgeLeaderboardRow[];
    /** "Loading" or the error, shown while there is no board yet. */
    state: { text: string; isError: boolean } | null;
    pageIndex: number;
    totalPages: number;
    onPrevious: () => void;
    onNext: () => void;
    /** A row was tapped: that player's profile. */
    onOpenProfile: (userId: number) => void;
    onClose: () => void;
}

/**
 * The badge leaderboard on a phone: a sheet in the Octane handheld look (HandheldRoomTools.css) with the boards as pill
 * tabs, what the board ranks as a card, the ranking as rows (rank, head, name, score; the viewer highlighted) and the
 * pages in a bar at the bottom. BadgeLeaderboardView keeps the link, the request and the paging.
 */
export const HandheldBadgeLeaderboardView: FC<HandheldBadgeLeaderboardViewProps> = (props) => {
    const { categories, activeKey, onCategory, title, info, emblem, rows, state, pageIndex, totalPages, onPrevious, onNext, onOpenProfile, onClose } = props;
    const activeOption = categories.find((category) => category.key === activeKey)?.option ?? '';

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet uniqueKey="badge-leaderboard">
                <HandheldSheetFrame
                    activeTab={activeKey || null}
                    className="octane-handheld-page octane-handheld-leaderboard"
                    icon="icon-progression"
                    tabs={categories.map((category) => ({ id: category.key, label: category.option }))}
                    tabsLabel={LocalizeText('badge_leaderboard.title.total_badges')}
                    title={title}
                    onClose={onClose}
                    onTab={onCategory}
                >
                    <div className="octane-handheld-page__detail" data-testid="handheld-badge-leaderboard">
                        <div className="octane-handheld-page__scroll octane-handheld-leaderboard__scroll">
                            {state && (
                                <div
                                    className={`octane-handheld-leaderboard__state${state.isError ? ' is-error' : ''}`}
                                    role={state.isError ? 'alert' : 'status'}
                                >
                                    {state.text}
                                </div>
                            )}
                            {info !== null && (
                                <div className="octane-handheld-leaderboard__info">
                                    {emblem && <img alt="" className="octane-handheld-leaderboard__info-emblem" src={emblem} />}
                                    <span className="octane-handheld-leaderboard__info-text">{info}</span>
                                </div>
                            )}
                            {info !== null && (
                                <ol aria-label={title} className="octane-handheld-leaderboard__list">
                                    {rows.map(({ entry, isCurrentUser, isViewerExtra = false }) => (
                                        <li key={`${activeKey}-${entry.userId}-${isViewerExtra ? 'viewer' : 'rank'}`}>
                                            <BaseButton
                                                aria-current={isCurrentUser ? 'true' : undefined}
                                                className={`octane-handheld-leaderboard__row${isCurrentUser ? ' is-current-user' : ''}${isViewerExtra ? ' is-viewer-extra' : ''}`}
                                                data-rank={entry.rank > 0 && entry.rank <= 3 ? entry.rank : undefined}
                                                onClick={() => onOpenProfile(entry.userId)}
                                            >
                                                <span className="octane-handheld-leaderboard__rank">{formatLeaderboardRank(entry.rank)}</span>
                                                <span aria-hidden="true" className="octane-handheld-leaderboard__avatar">
                                                    <LayoutAvatarImageView direction={2} figure={entry.figure} headOnly />
                                                </span>
                                                <span className="octane-handheld-leaderboard__name">{entry.username}</span>
                                                <span className="octane-handheld-leaderboard__score">{entry.score}</span>
                                                {emblem && <img alt="" className="octane-handheld-leaderboard__emblem" src={emblem} />}
                                            </BaseButton>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </div>
                        {info !== null && (
                            <HandheldActionBar className="octane-handheld-leaderboard__pager">
                                <HandheldPageButton disabled={pageIndex <= 0} testId="leaderboard-previous" onClick={onPrevious}>
                                    {LocalizeText('badge_leaderboard.previous')}
                                </HandheldPageButton>
                                <span aria-live="polite" className="octane-handheld-leaderboard__page">
                                    <span className="octane-handheld-leaderboard__page-name">{activeOption}</span>
                                    <span className="octane-handheld-leaderboard__page-count">{`${pageIndex + 1} / ${totalPages}`}</span>
                                </span>
                                <HandheldPageButton disabled={pageIndex >= totalPages - 1} testId="leaderboard-next" onClick={onNext}>
                                    {LocalizeText('badge_leaderboard.next')}
                                </HandheldPageButton>
                            </HandheldActionBar>
                        )}
                    </div>
                </HandheldSheetFrame>
            </DraggableWindow>
        </NativeTextTree>
    );
};
