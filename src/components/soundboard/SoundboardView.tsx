import { Progress } from '@base-ui/react/progress';
import { AddLinkEventTracker, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { type FC, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { FaChevronLeft, FaChevronRight, FaSearch } from 'react-icons/fa';
import { LocalizeText } from '../../api';
import { OctaneCardTabsItemView, OctaneCardTabsView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../common/ToggleButton';
import { useActiveRoomSessionSnapshot, useHasPermission, useSoundboard, useSoundboardVolume, useUserDataSnapshot } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { isTextEntryTarget } from '../../hooks/rooms/useRoomKeyboardMovement';
import { useSoundboardActivityStore } from '../../hooks/soundboard/soundboardActivityStore';
import { useSoundboardFeedStore } from '../../hooks/soundboard/soundboardFeedStore';
import { type DisplaySoundboardSound, filterSoundboardSounds, type SoundboardCategory } from '../../hooks/soundboard/soundboardPresentation';
import { OctaneCard } from '../../layout';
import { HandheldSoundboardContentView, HandheldSoundboardView } from './HandheldSoundboardView';
import { SoundboardActivityView } from './SoundboardActivityView';
import { SoundboardMixerView } from './SoundboardMixerView';
import { SoundboardPadView } from './SoundboardPadView';
import { SoundboardRoomModeView } from './SoundboardRoomModeView';
import { SoundboardShelfView } from './SoundboardShelfView';

const PAGE_SIZE = 10;
const PLAYING_MS = 1_500;
const SHELF_SIZE = 6;

const isTypingTarget = isTextEntryTarget;

type SoundboardTab = 'pads' | 'activity' | 'room';

interface SoundboardContentViewProps {
    sounds: DisplaySoundboardSound[];
    categories: SoundboardCategory[];
    recentSoundIds: number[];
    favoriteIds?: number[];
    isCoolingDown: boolean;
    cooldownRemainingSeconds?: number;
    cooldownTotalSeconds?: number;
    playingSoundId?: number | null;
    /** Seconds left per pad held by its own cooldown, by sound id. */
    padCooldownSeconds?: Readonly<Record<number, number>>;
    silencedCount?: number;
    rightsOnly?: boolean;
    onPlay: (sound: DisplaySoundboardSound) => void;
    onPreview?: (sound: DisplaySoundboardSound) => void;
    onToggleFavorite?: (sound: DisplaySoundboardSound) => void;
    onRestoreSilenced?: () => void;
}

const NO_HELD_PADS: Readonly<Record<number, number>> = Object.freeze({});

export const SoundboardContentView: FC<SoundboardContentViewProps> = ({
    sounds,
    categories,
    recentSoundIds,
    favoriteIds = [],
    isCoolingDown,
    cooldownRemainingSeconds = 0,
    cooldownTotalSeconds = 0,
    playingSoundId = null,
    padCooldownSeconds = NO_HELD_PADS,
    silencedCount = 0,
    rightsOnly = false,
    onPlay,
    onPreview,
    onToggleFavorite,
    onRestoreSilenced
}) => {
    const [query, setQuery] = useState('');
    const [categoryId, setCategoryId] = useState('all');
    const [page, setPage] = useState(0);
    const searchRef = useRef<HTMLInputElement>(null);
    const isHandheld = useIsHandheld();
    const filteredSounds = useMemo(
        () => filterSoundboardSounds(sounds, query, categoryId, recentSoundIds, favoriteIds),
        [sounds, query, categoryId, recentSoundIds, favoriteIds]
    );
    const totalPages = Math.max(1, Math.ceil(filteredSounds.length / PAGE_SIZE));
    const pageSounds = filteredSounds.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
    const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
    const shelfIds = favoriteIds.length ? favoriteIds : recentSoundIds;
    const shelfSounds = useMemo(
        () =>
            shelfIds
                .map((id) => sounds.find((sound) => sound.id === id))
                .filter((sound): sound is DisplaySoundboardSound => !!sound)
                .slice(0, SHELF_SIZE),
        [shelfIds, sounds]
    );
    const cooldownPercent = isCoolingDown && cooldownTotalSeconds > 0 ? Math.min(100, Math.round((cooldownRemainingSeconds / cooldownTotalSeconds) * 100)) : 0;

    // Every play in the room (anyone's) adds to the recent list: only the recent tab itself starts over then, so a
    // player browsing another tab keeps their page.
    const recentPageKey = categoryId === 'recent' ? recentSoundIds : null;

    useEffect(() => setPage(0), [query, categoryId, sounds, recentPageKey]);

    useEffect(() => {
        if (page >= totalPages) setPage(totalPages - 1);
    }, [page, totalPages]);

    useEffect(() => {
        if (categoryId === 'favorites' && !favoriteIds.length) setCategoryId('all');
    }, [categoryId, favoriteIds.length]);

    const changePage = (delta: number) => setPage((current) => Math.min(totalPages - 1, Math.max(0, current + delta)));

    // Shortcuts while the panel is open: 1-9 and 0 play the visible pads, arrows page, "/" searches.
    useEffect(() => {
        if (isHandheld) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.altKey || event.metaKey || isTypingTarget(event.target)) return;

            if (event.key === '/') {
                event.preventDefault();
                searchRef.current?.focus();
                return;
            }

            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                changePage(event.key === 'ArrowLeft' ? -1 : 1);
                return;
            }

            if (/^[0-9]$/.test(event.key)) {
                const sound = pageSounds[(Number(event.key) + 9) % 10];
                if (!sound || isCoolingDown || (padCooldownSeconds[sound.id] ?? 0) > 0) return;

                event.preventDefault();
                onPlay(sound);
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    });

    const selectCategory = (value: string) => {
        setCategoryId(value);
        setPage(0);
    };

    const shelfLabel = favoriteIds.length ? `★ ${LocalizeText('soundboard.category.favorites')}` : LocalizeText('soundboard.category.recent');
    const chips = [
        ...(favoriteIds.length ? [{ id: 'favorites', label: `★ ${LocalizeText('soundboard.category.favorites')}` }] : []),
        { id: 'all', label: LocalizeText('soundboard.category.all') },
        ...(recentSoundIds.length ? [{ id: 'recent', label: LocalizeText('soundboard.category.recent') }] : []),
        ...categories.map((category) => ({ id: category.id, label: category.label }))
    ];

    // Phone: every sound of the choice in one scrolling grid of tiles (no pages, no hotkeys).
    if (isHandheld) {
        return (
            <HandheldSoundboardContentView
                categoryId={categoryId}
                chips={chips}
                cooldownPercent={cooldownPercent}
                cooldownRemainingSeconds={cooldownRemainingSeconds}
                favoriteIds={favoriteSet}
                isCoolingDown={isCoolingDown}
                padCooldownSeconds={padCooldownSeconds}
                playingSoundId={playingSoundId}
                query={query}
                rightsOnly={rightsOnly}
                shelfLabel={shelfLabel}
                shelfSounds={shelfSounds}
                silencedCount={silencedCount}
                sounds={filteredSounds}
                onCategory={selectCategory}
                onPlay={onPlay}
                onPreview={onPreview}
                onQuery={setQuery}
                onRestoreSilenced={onRestoreSilenced}
                onToggleFavorite={onToggleFavorite}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="soundboard-pads">
                <div className="soundboard-search">
                    <FaSearch aria-hidden="true" className="soundboard-search__icon" />
                    <input
                        ref={searchRef}
                        type="search"
                        value={query}
                        aria-label={LocalizeText('soundboard.search')}
                        placeholder={`${LocalizeText('soundboard.search')}  ( / )`}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => event.key === 'Escape' && event.currentTarget.blur()}
                        className="soundboard-search__input"
                    />
                </div>

                {!query.trim() && !!shelfSounds.length && (
                    <SoundboardShelfView label={shelfLabel} sounds={shelfSounds} disabled={isCoolingDown} playingSoundId={playingSoundId} onPlay={onPlay} />
                )}

                <fieldset className="soundboard-chips min-w-auto" aria-label={LocalizeText('soundboard.categories')}>
                    {chips.map((chip) => (
                        <ToggleButton key={chip.id} pressed={categoryId === chip.id} onClick={() => selectCategory(chip.id)} className="soundboard-chip">
                            {chip.label}
                        </ToggleButton>
                    ))}
                </fieldset>

                {!filteredSounds.length ? (
                    <div className="soundboard-empty">{LocalizeText('soundboard.empty')}</div>
                ) : (
                    <div
                        className="soundboard-grid"
                        data-testid="soundboard-grid"
                        onWheel={(event) => totalPages > 1 && event.deltaY !== 0 && changePage(event.deltaY > 0 ? 1 : -1)}
                    >
                        {pageSounds.map((sound, index) => (
                            <SoundboardPadView
                                key={sound.id}
                                sound={sound}
                                hotkey={String((index + 1) % 10)}
                                favorite={favoriteSet.has(sound.id)}
                                playing={sound.id === playingSoundId}
                                heldSeconds={padCooldownSeconds[sound.id] ?? 0}
                                disabled={isCoolingDown}
                                onPlay={onPlay}
                                onPreview={onPreview}
                                onToggleFavorite={onToggleFavorite}
                            />
                        ))}
                    </div>
                )}

                <div className="soundboard-status">
                    <Progress.Root
                        className="soundboard-cooldown"
                        data-cooling={isCoolingDown || undefined}
                        aria-label={LocalizeText('soundboard.cooldown')}
                        max={100}
                        min={0}
                        value={cooldownPercent}
                    >
                        <Progress.Track className="soundboard-cooldown__track">
                            <Progress.Indicator className="soundboard-cooldown__fill" />
                        </Progress.Track>
                    </Progress.Root>
                    {isCoolingDown && (
                        <span className="soundboard-status__seconds">
                            {LocalizeText('soundboard.cooldown.seconds', ['seconds'], [String(cooldownRemainingSeconds)])}
                        </span>
                    )}
                    {totalPages > 1 && (
                        <div className="soundboard-pager">
                            <BaseButton
                                type="button"
                                aria-label={LocalizeText('soundboard.pagination.previous')}
                                aria-disabled={page === 0}
                                onClick={() => changePage(-1)}
                                className="soundboard-pager__button"
                            >
                                <FaChevronLeft aria-hidden="true" />
                            </BaseButton>
                            <span className="soundboard-pager__label" aria-live="polite">{`${page + 1} / ${totalPages}`}</span>
                            <BaseButton
                                type="button"
                                aria-label={LocalizeText('soundboard.pagination.next')}
                                aria-disabled={page >= totalPages - 1}
                                onClick={() => changePage(1)}
                                className="soundboard-pager__button"
                            >
                                <FaChevronRight aria-hidden="true" />
                            </BaseButton>
                        </div>
                    )}
                </div>

                {silencedCount > 0 && (
                    <div className="soundboard-silenced">
                        <span>{LocalizeText('soundboard.silenced.count', ['count'], [String(silencedCount)])}</span>
                        <BaseButton type="button" className="soundboard-link" onClick={onRestoreSilenced}>
                            {LocalizeText('soundboard.silenced.restore')}
                        </BaseButton>
                    </div>
                )}

                {rightsOnly && <div className="soundboard-note">{LocalizeText('soundboard.room.mode.rights')}</div>}

                <div className="soundboard-hint">{LocalizeText('soundboard.hint')}</div>
            </div>
        </NativeTextTree>
    );
};

export const SoundboardView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [tab, setTab] = useState<SoundboardTab>('pads');
    const {
        enabled,
        roomMode,
        sounds,
        categories,
        recentSoundIds,
        favoriteIds,
        silencedUserIds,
        silencedUserNames,
        isCoolingDown,
        cooldownRemainingSeconds,
        cooldownTotalSeconds,
        padCooldowns,
        requestedRoomMode,
        play,
        preview,
        stopAll,
        toggleFavorite,
        silenceUser,
        unsilenceUser,
        restoreSilencedUsers,
        setRoomMode,
        refresh
    } = useSoundboard(
        'enabled',
        'roomMode',
        'sounds',
        'categories',
        'recentSoundIds',
        'favoriteIds',
        'silencedUserIds',
        'silencedUserNames',
        'isCoolingDown',
        'cooldownRemainingSeconds',
        'cooldownTotalSeconds',
        'padCooldowns',
        'requestedRoomMode',
        'play',
        'preview',
        'stopAll',
        'toggleFavorite',
        'silenceUser',
        'unsilenceUser',
        'restoreSilencedUsers',
        'setRoomMode',
        'refresh'
    );
    const { volume, setVolume, toggleMute } = useSoundboardVolume();
    const lastPlayed = useSoundboardFeedStore((state) => state.lastPlayed);
    const activity = useSoundboardActivityStore((state) => state.entries);
    const { userId: ownUserId } = useUserDataSnapshot();
    const roomSession = useActiveRoomSessionSnapshot();
    const canManageAnyRoom = useHasPermission('acc_anyroomowner');
    // The server lets the owner (or staff who may manage any room) change the mode; nobody else sees the tab.
    const canManageRoom = !!roomSession?.isRoomOwner || canManageAnyRoom;
    const [playingSoundId, setPlayingSoundId] = useState<number | null>(null);
    const wasVisibleRef = useRef(false);
    const isHandheld = useIsHandheld();
    const activeTab: SoundboardTab = tab === 'room' && !canManageRoom ? 'pads' : tab;

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');
                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((current) => !current);
                        return;
                    case 'activity':
                        setTab('activity');
                        setIsVisible(true);
                        return;
                }
            },
            eventUrlPrefix: 'soundboard/'
        };

        AddLinkEventTracker(linkTracker);
        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (!enabled) setIsVisible(false);
    }, [enabled]);

    useEffect(() => {
        const visible = isVisible && enabled;

        if (visible && !wasVisibleRef.current) refresh();
        wasVisibleRef.current = visible;
    }, [enabled, isVisible, refresh]);

    useEffect(() => {
        if (!lastPlayed) return;

        setPlayingSoundId(lastPlayed.soundId);
        const timer = window.setTimeout(() => setPlayingSoundId(null), PLAYING_MS);

        return () => window.clearTimeout(timer);
    }, [lastPlayed]);

    if (!isVisible || !enabled) return null;

    const tabs: { id: SoundboardTab; label: string }[] = [
        { id: 'pads', label: LocalizeText('soundboard.tab.pads') },
        { id: 'activity', label: LocalizeText('soundboard.tab.activity') },
        ...(canManageRoom ? [{ id: 'room' as const, label: LocalizeText('soundboard.tab.room') }] : [])
    ];

    let body: ReactNode = null;

    switch (activeTab) {
        case 'activity':
            body = (
                <SoundboardActivityView
                    entries={activity}
                    sounds={sounds}
                    ownUserId={ownUserId}
                    silencedUserIds={silencedUserIds}
                    silencedUserNames={silencedUserNames}
                    isCoolingDown={isCoolingDown}
                    onReplay={play}
                    onSilence={silenceUser}
                    onUnsilence={unsilenceUser}
                    onRestoreAll={restoreSilencedUsers}
                />
            );
            break;
        case 'room':
            body = <SoundboardRoomModeView roomMode={requestedRoomMode ?? roomMode} onRoomMode={setRoomMode} />;
            break;
        default:
            body = (
                <SoundboardContentView
                    sounds={sounds}
                    categories={categories}
                    recentSoundIds={recentSoundIds}
                    favoriteIds={favoriteIds}
                    isCoolingDown={isCoolingDown}
                    cooldownRemainingSeconds={cooldownRemainingSeconds}
                    cooldownTotalSeconds={cooldownTotalSeconds}
                    playingSoundId={playingSoundId}
                    padCooldownSeconds={padCooldowns}
                    silencedCount={silencedUserIds.length}
                    rightsOnly={roomMode === 2}
                    onPlay={play}
                    onPreview={preview}
                    onToggleFavorite={(sound) => toggleFavorite(sound.id)}
                    onRestoreSilenced={restoreSilencedUsers}
                />
            );
    }

    const mixer = <SoundboardMixerView volume={volume} onVolume={setVolume} onToggleMute={toggleMute} onStop={stopAll} />;

    if (isHandheld) {
        return (
            <HandheldSoundboardView
                activeTab={activeTab}
                footer={mixer}
                tabs={tabs}
                onClose={() => setIsVisible(false)}
                onTab={(id) => setTab(id as SoundboardTab)}
            >
                {activeTab === 'pads' ? body : <div className="octane-handheld-rx__scroll octane-handheld-rx-sb__page">{body}</div>}
            </HandheldSoundboardView>
        );
    }

    return (
        <NativeTextTree>
            <OctaneCard className="soundboard-window w-113 max-w-[96vw]" uniqueKey="soundboard">
                <OctaneCard.Header headerText={LocalizeText('soundboard.title')} onCloseClick={() => setIsVisible(false)} />
                <OctaneCardTabsView>
                    {tabs.map((item) => (
                        <OctaneCardTabsItemView key={item.id} isActive={activeTab === item.id} onClick={() => setTab(item.id)}>
                            {item.label}
                        </OctaneCardTabsItemView>
                    ))}
                </OctaneCardTabsView>
                <OctaneCard.Content className="soundboard-window__content">
                    <div className="soundboard-window__body">{body}</div>
                    {mixer}
                </OctaneCard.Content>
            </OctaneCard>
        </NativeTextTree>
    );
};
