import { AddLinkEventTracker, GetSessionDataManager, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { type CSSProperties, type FC, useEffect, useMemo, useRef, useState } from 'react';
import {
    BADGE_LEADERBOARD_STALE_MS,
    type BadgeLeaderboardBoard,
    type BadgeLeaderboardEntry,
    type BadgeLeaderboardLinkTarget,
    type BadgeLeaderboardResponse,
    type BadgeRarityKey,
    fetchBadgeLeaderboard,
    fetchBadgeLeaderboardEntries,
    formatLeaderboardRank,
    GetUserProfile,
    getCachedBadgeLeaderboard,
    isBadgeLeaderboardStale,
    LocalizeText,
    localizeWithFallback,
    parseBadgeLeaderboardLink
} from '../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import {
    badgeEmblemAchievement,
    badgeEmblemDefault,
    badgeEmblemEpic,
    badgeEmblemLegendary,
    badgeEmblemMythical,
    badgeEmblemRare,
    badgeEmblemUnique,
    frameLeaderboardAchievement,
    frameLeaderboardRarityEpic,
    frameLeaderboardRarityLegendary,
    frameLeaderboardRarityMythical,
    frameLeaderboardRarityRare,
    frameLeaderboardRarityUnique,
    frameLeaderboardTotal,
    leaderboardButtonCloseSwf,
    leaderboardDivider,
    leaderboardDropdownOpener
} from '../../assets/images/leaderboard_badge';
import { Column, DraggableWindow, DraggableWindowPosition, Flex, LayoutAvatarImageView, ListSelect, Text } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { HandheldBadgeLeaderboardView } from './HandheldBadgeLeaderboardView';

/** AIR ranks no common badges. */
type RankedRarityKey = Exclude<BadgeRarityKey, 'common'>;

type LeaderboardPage =
    | { key: 'totalBadges'; board: BadgeLeaderboardBoard; frame: string; emblem: string; title: () => string; info: () => string; option: () => string }
    | { key: 'achievementLevel'; board: BadgeLeaderboardBoard; frame: string; emblem: string; title: () => string; info: () => string; option: () => string }
    | {
          key: `rarity-${RankedRarityKey}`;
          rarity: RankedRarityKey;
          board: BadgeLeaderboardBoard;
          frame: string;
          emblem: string;
          title: () => string;
          info: () => string;
          option: () => string;
      };

const RARITY_ASSETS: Record<RankedRarityKey, { frame: string; emblem: string }> = {
    rare: { frame: frameLeaderboardRarityRare, emblem: badgeEmblemRare },
    epic: { frame: frameLeaderboardRarityEpic, emblem: badgeEmblemEpic },
    legendary: { frame: frameLeaderboardRarityLegendary, emblem: badgeEmblemLegendary },
    mythical: { frame: frameLeaderboardRarityMythical, emblem: badgeEmblemMythical },
    unique: { frame: frameLeaderboardRarityUnique, emblem: badgeEmblemUnique }
};

/** AIR's order: the rarer, the lower. */
const RARITY_ORDER: RankedRarityKey[] = ['rare', 'epic', 'mythical', 'legendary', 'unique'];
const PAGE_SIZE = 10;

const countRankedPlayers = (board: BadgeLeaderboardBoard | undefined): number =>
    Math.max(board?.rankedPlayers ?? board?.totalPlayers ?? 0, board?.entries?.length ?? 0);

const countPages = (board: BadgeLeaderboardBoard | undefined): number => Math.max(1, Math.ceil(countRankedPlayers(board) / PAGE_SIZE));

/** The board's name for the server's `board` argument. */
const serverBoardKey = (page: LeaderboardPage): string => ('rarity' in page ? page.rarity : page.key);

export const BadgeLeaderboardView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [loadError, setLoadError] = useState<string>(null);
    const [version, setVersion] = useState(0);
    const [categoryIndex, setCategoryIndex] = useState(0);
    const [entryPageIndex, setEntryPageIndex] = useState(0);
    const [linkTarget, setLinkTarget] = useState<BadgeLeaderboardLinkTarget | null>(null);
    const [linkPage, setLinkPage] = useState<number | null>(null);
    // Held in state and filled from the reply itself: the module cache drops a reply that arrives after the session
    // user changed, and reading it during render left the window blank with nothing to say why.
    const [leaderboard, setLeaderboard] = useState<BadgeLeaderboardResponse>(() => getCachedBadgeLeaderboard());

    const loadedVersionRef = useRef(0);
    /** The pages past the entries the boards carry, for as long as those boards are shown. */
    const [laterEntries, setLaterEntries] = useState<{ source: BadgeLeaderboardResponse | null; chunks: ReadonlyMap<string, BadgeLeaderboardEntry[]> }>({
        source: null,
        chunks: new Map()
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        // Official link arguments: list type, rarity tier and page; without them the board opens as it was.
                        if (parts.length > 2) setLinkTarget(parseBadgeLeaderboardLink(parts.slice(2)));

                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((value) => !value);
                        return;
                    case 'refresh':
                        setVersion((value) => value + 1);
                        return;
                }
            },
            eventUrlPrefix: 'badge-leaderboard/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        let cancelled = false;

        const isRefresh = version !== loadedVersionRef.current;

        if (!isRefresh && !isBadgeLeaderboardStale(getCachedBadgeLeaderboard())) {
            setLeaderboard(getCachedBadgeLeaderboard());
            setIsLoading(false);

            return;
        }

        setIsLoading(true);
        setLoadError(null);

        fetchBadgeLeaderboard(isRefresh, BADGE_LEADERBOARD_STALE_MS)
            .then((payload) => {
                if (cancelled) return;

                loadedVersionRef.current = version;

                if (payload?.leaderboards?.totalBadges) setLeaderboard(payload);
                else setLoadError(localizeWithFallback('octane.badge_leaderboard.unavailable', 'The leaderboard is not available right now.'));

                setIsLoading(false);
            })
            .catch((error) => {
                if (cancelled) return;

                setLoadError(String((error as Error)?.message || error));
                setIsLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [isVisible, version, categoryIndex, entryPageIndex]);

    const pages = useMemo<LeaderboardPage[]>(() => {
        if (!leaderboard) return [];

        const built: LeaderboardPage[] = [
            {
                key: 'totalBadges',
                board: leaderboard.leaderboards.totalBadges,
                frame: frameLeaderboardTotal,
                emblem: badgeEmblemDefault,
                title: () => LocalizeText('badge_leaderboard.title.total_badges'),
                info: () => LocalizeText('badge_leaderboard.info.total_badges'),
                option: () => LocalizeText('badge_leaderboard.option.total_badges')
            },
            {
                key: 'achievementLevel',
                board: leaderboard.leaderboards.achievementLevel,
                frame: frameLeaderboardAchievement,
                emblem: badgeEmblemAchievement,
                title: () => LocalizeText('badge_leaderboard.title.achievement_level'),
                info: () => LocalizeText('badge_leaderboard.info.achievement_level'),
                option: () => LocalizeText('badge_leaderboard.option.achievement_level')
            }
        ];

        for (const rarity of RARITY_ORDER) {
            const board = leaderboard.leaderboards.rarity?.[rarity];

            if (!board) continue;

            const assets = RARITY_ASSETS[rarity];
            const rarityText = LocalizeText(`badge.rarity.${rarity}`);

            built.push({
                key: `rarity-${rarity}`,
                rarity,
                board,
                frame: assets.frame,
                emblem: assets.emblem,
                title: () => LocalizeText('badge_leaderboard.title.rarity', ['rarity'], [rarityText]),
                info: () => LocalizeText(`badge_leaderboard.info.rarity.${rarity}`),
                option: () => LocalizeText('badge_leaderboard.option.rarity', ['rarity'], [rarityText])
            });
        }

        return built;
    }, [leaderboard]);

    useEffect(() => {
        if (!pages.length) return;
        if (categoryIndex < pages.length) return;

        setCategoryIndex(0);
    }, [categoryIndex, pages.length]);

    useEffect(() => setEntryPageIndex(0), [categoryIndex]);

    // A link's target is taken once the lists are there; the page is set after the list, in the same pass, so
    // the reset above does not undo it.
    useEffect(() => {
        if (!linkTarget || !pages.length) return;

        const index = pages.findIndex((page) => page.key === linkTarget.key);
        const page = pages[index] ?? pages[0];
        const lastPage = countPages(page?.board) - 1;

        setCategoryIndex(Math.max(0, index));
        setLinkPage(Math.min(linkTarget.page, lastPage));
        setLinkTarget(null);
    }, [linkTarget, pages]);

    useEffect(() => {
        if (linkPage === null) return;

        setEntryPageIndex(linkPage);
        setLinkPage(null);
    }, [linkPage]);

    const currentPage = pages[categoryIndex] || null;
    const allEntries = currentPage?.board?.entries || [];
    const viewerEntry = useMemo(() => {
        const fromBoard = currentPage?.board?.viewerEntry as BadgeLeaderboardEntry;

        if (fromBoard?.userId) return fromBoard;
        if (!leaderboard?.viewerUserId) return null;

        const session = GetSessionDataManager();

        if (!session || session.userId !== leaderboard.viewerUserId) return null;

        return {
            userId: session.userId,
            username: session.userName || '',
            figure: session.figure || '',
            score: 0,
            rank: 0
        } as BadgeLeaderboardEntry;
    }, [currentPage?.board?.viewerEntry, leaderboard?.viewerUserId]);
    // The viewer keeps their place in the ranking and is highlighted there; the extra row at the bottom shows them only when
    // they are not on the page in view.
    const totalEntryPages = countPages(currentPage?.board);
    const clampedEntryPageIndex = Math.min(entryPageIndex, totalEntryPages - 1);
    const pageStart = clampedEntryPageIndex * PAGE_SIZE;
    const isLaterPage = pageStart >= allEntries.length && pageStart < countRankedPlayers(currentPage?.board);
    const chunkSize = Math.max(PAGE_SIZE, allEntries.length);
    const chunkStart = Math.floor(pageStart / chunkSize) * chunkSize;
    const chunkBoard = isLaterPage && currentPage ? serverBoardKey(currentPage) : null;
    const laterChunk = laterEntries.source === leaderboard ? laterEntries.chunks.get(`${chunkBoard}:${chunkStart}`) : undefined;
    const needsLaterChunk = isVisible && chunkBoard !== null && !laterChunk;
    const pageEntries = isLaterPage
        ? (laterChunk ?? []).slice(pageStart - chunkStart, pageStart - chunkStart + PAGE_SIZE)
        : allEntries.slice(pageStart, pageStart + PAGE_SIZE);

    useEffect(() => {
        if (!needsLaterChunk) return;

        let cancelled = false;

        setLoadError(null);

        fetchBadgeLeaderboardEntries(chunkBoard, chunkStart)
            .then((entries) => {
                if (cancelled) return;

                setLaterEntries((previous) => ({
                    source: leaderboard,
                    chunks: new Map(previous.source === leaderboard ? previous.chunks : []).set(`${chunkBoard}:${chunkStart}`, entries)
                }));
            })
            .catch((error) => {
                if (!cancelled) setLoadError(String((error as Error)?.message || error));
            });

        return () => {
            cancelled = true;
        };
    }, [needsLaterChunk, chunkBoard, chunkStart, leaderboard]);

    const isViewer = (entry: BadgeLeaderboardEntry) => !!viewerEntry?.userId && entry.userId === viewerEntry.userId;
    const showViewerEntry = !!viewerEntry?.userId && !pageEntries.some(isViewer);
    const isHandheld = useIsHandheld();

    if (!isVisible) return null;

    if (isHandheld) {
        return (
            <HandheldBadgeLeaderboardView
                activeKey={currentPage?.key ?? ''}
                categories={pages.map((page) => ({ key: page.key, option: page.option() }))}
                emblem={currentPage?.emblem ?? null}
                info={currentPage ? currentPage.info() : null}
                pageIndex={clampedEntryPageIndex}
                rows={[
                    ...pageEntries.map((entry) => ({ entry, isCurrentUser: isViewer(entry) })),
                    ...(showViewerEntry && currentPage ? [{ entry: viewerEntry, isCurrentUser: true, isViewerExtra: true }] : [])
                ]}
                state={
                    leaderboard && !needsLaterChunk
                        ? null
                        : loadError
                          ? { text: loadError, isError: true }
                          : isLoading || needsLaterChunk
                            ? { text: LocalizeText('generic.loading'), isError: false }
                            : null
                }
                title={currentPage?.title() || LocalizeText('badge_leaderboard.title.total_badges')}
                totalPages={totalEntryPages}
                onCategory={(key) => {
                    const index = pages.findIndex((page) => page.key === key);

                    if (index >= 0) setCategoryIndex(index);
                }}
                onClose={() => setIsVisible(false)}
                onNext={() => setEntryPageIndex((value) => Math.min(totalEntryPages - 1, value + 1))}
                onOpenProfile={GetUserProfile}
                onPrevious={() => setEntryPageIndex((value) => Math.max(0, value - 1))}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-badge-leaderboard fixed inset-0 z-100 flex items-center justify-center pointer-events-none">
                <DraggableWindow
                    handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                    uniqueKey="badge-leaderboard"
                    handleSelector=".octane-badge-leaderboard__drag-handle"
                    windowPosition={DraggableWindowPosition.CENTER}
                >
                    <div
                        className="octane-badge-leaderboard__window pointer-events-auto"
                        style={{ '--badge-leaderboard-frame': `url(${currentPage?.frame || frameLeaderboardTotal})` } as CSSProperties}
                    >
                        <div className="octane-badge-leaderboard__frame" aria-hidden="true" />
                        <div className="octane-badge-leaderboard__drag-handle" />
                        <BaseButton
                            className="octane-badge-leaderboard__close"
                            type="button"
                            onPointerDown={(event) => event.stopPropagation()}
                            onClick={() => setIsVisible(false)}
                            aria-label={localizeWithFallback('octane.badge_leaderboard.close', 'Close')}
                        >
                            <span className="octane-badge-leaderboard__close-icon" style={{ backgroundImage: `url(${leaderboardButtonCloseSwf})` }} />
                        </BaseButton>
                        <div className="octane-badge-leaderboard__header">
                            <div onPointerDown={(event) => event.stopPropagation()}>
                                <ListSelect
                                    aria-label={LocalizeText('badge_leaderboard.title.total_badges')}
                                    itemClassName="octane-badge-leaderboard__category-option"
                                    options={pages.map((page) => ({ value: page.key, label: page.option() }))}
                                    popupClassName="octane-badge-leaderboard__category-menu"
                                    positionerClassName="octane-badge-leaderboard__category-positioner"
                                    renderTrigger={() => (
                                        <>
                                            <Text className="octane-badge-leaderboard__header-title">
                                                {currentPage?.title() || LocalizeText('badge_leaderboard.title.total_badges')}
                                            </Text>
                                            <img className="octane-badge-leaderboard__header-arrow" src={leaderboardDropdownOpener} alt="" />
                                        </>
                                    )}
                                    side="bottom"
                                    sideOffset={-2}
                                    triggerClassName="octane-badge-leaderboard__category-button"
                                    value={currentPage?.key ?? ''}
                                    align="center"
                                    onValueChange={(key) => {
                                        const index = pages.findIndex((page) => page.key === key);

                                        if (index >= 0) setCategoryIndex(index);
                                    }}
                                />
                            </div>
                        </div>
                        <div className="octane-badge-leaderboard__content">
                            {((isLoading && !leaderboard) || (needsLaterChunk && !loadError)) && (
                                <div className="octane-badge-leaderboard__state">{LocalizeText('generic.loading')}</div>
                            )}
                            {loadError && (!leaderboard || needsLaterChunk) && (
                                <div className="octane-badge-leaderboard__state octane-badge-leaderboard__state--error">{loadError}</div>
                            )}
                            {currentPage && (
                                <>
                                    <div className="octane-badge-leaderboard__info-card">
                                        <img className="octane-badge-leaderboard__info-icon" src={currentPage.emblem} alt="" />
                                        <Text className="octane-badge-leaderboard__info-text" small wrap>
                                            {currentPage.info()}
                                        </Text>
                                    </div>
                                    <div className="octane-badge-leaderboard__list">
                                        {pageEntries.map((entry, index) => (
                                            <LeaderboardRow
                                                key={`${currentPage.key}-${entry.userId}`}
                                                entry={entry}
                                                emblem={currentPage.emblem}
                                                rowIndex={pageStart + index}
                                                isCurrentUser={isViewer(entry)}
                                            />
                                        ))}
                                        {showViewerEntry && (
                                            <LeaderboardRow
                                                entry={viewerEntry}
                                                emblem={currentPage.emblem}
                                                rowIndex={pageStart + pageEntries.length}
                                                isCurrentUser={true}
                                            />
                                        )}
                                    </div>
                                    <img className="octane-badge-leaderboard__divider" src={leaderboardDivider} alt="" />
                                    <Flex className="octane-badge-leaderboard__footer" justifyContent="between" alignItems="center">
                                        <BaseButton
                                            className="octane-badge-leaderboard__nav-button is-previous"
                                            disabled={clampedEntryPageIndex <= 0}
                                            onClick={() => setEntryPageIndex((value) => Math.max(0, value - 1))}
                                        >
                                            {LocalizeText('badge_leaderboard.previous')}
                                        </BaseButton>
                                        <Column gap={0} alignItems="center">
                                            <Text small bold>
                                                {currentPage.option()}
                                            </Text>
                                            <Text className="opacity-70" small>{`${clampedEntryPageIndex + 1} / ${totalEntryPages}`}</Text>
                                        </Column>
                                        <BaseButton
                                            className="octane-badge-leaderboard__nav-button is-next"
                                            disabled={clampedEntryPageIndex >= totalEntryPages - 1}
                                            onClick={() => setEntryPageIndex((value) => Math.min(totalEntryPages - 1, value + 1))}
                                        >
                                            {LocalizeText('badge_leaderboard.next')}
                                        </BaseButton>
                                    </Flex>
                                </>
                            )}
                        </div>
                    </div>
                </DraggableWindow>
            </div>
        </NativeTextTree>
    );
};

interface LeaderboardRowProps {
    entry: BadgeLeaderboardEntry;
    emblem: string;
    rowIndex?: number;
    isCurrentUser?: boolean;
}

const LeaderboardRow: FC<LeaderboardRowProps> = (props) => {
    const { entry = null, emblem = null, rowIndex = 0, isCurrentUser = false } = props;

    if (!entry) return null;

    const rankClassName = entry.rank === 1 ? 'is-rank-1' : entry.rank === 2 ? 'is-rank-2' : entry.rank === 3 ? 'is-rank-3' : '';

    return (
        <NativeTextTree>
            <BaseButton
                className={`octane-badge-leaderboard__row ${isCurrentUser ? 'is-current-user' : ''} ${rowIndex % 2 === 0 ? 'is-even' : 'is-odd'}`}
                onClick={() => GetUserProfile(entry.userId)}
            >
                <div className={`octane-badge-leaderboard__rank ${rankClassName}`}>{formatLeaderboardRank(entry.rank)}</div>
                <div className="octane-badge-leaderboard__avatar">
                    <LayoutAvatarImageView figure={entry.figure} headOnly direction={2} />
                </div>
                <Text className="octane-badge-leaderboard__username" bold>
                    {entry.username}
                </Text>
                <Text className="octane-badge-leaderboard__score" bold>
                    {entry.score}
                </Text>
                <img className="octane-badge-leaderboard__row-emblem" src={emblem} alt="" />
            </BaseButton>
        </NativeTextTree>
    );
};
