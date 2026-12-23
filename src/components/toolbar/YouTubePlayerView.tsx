import {
    ControlYoutubeDisplayPlaybackMessageComposer,
    RoomSessionEvent,
    YouTubeRoomBroadcastEvent,
    YouTubeRoomPlayComposer,
    YouTubeRoomSettingsEvent,
    YouTubeRoomWatchersEvent,
    YouTubeRoomWatchingComposer
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useRef, useState } from 'react';
import {
    CopyToClipboard,
    GetRoomSession,
    getYoutubeRoomEnabled,
    LocalizeText,
    localizeWithFallback,
    SendMessageComposer,
    YoutubeVideoPlaybackStateEnum
} from '../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { accountStorageKey, dropSharedStorageKey } from '../../api/utils/AccountStorageKey';
import { LayoutAvatarImageView, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { Checkbox } from '../../common/Checkbox';
import { Slider } from '../../common/Slider';
import { Hint } from '../../common/Tooltip';
import { useFurnitureYoutubeWidget, useHasPermission, useMessageEvent, useOctaneEvent } from '../../hooks';
import { useUserDataSnapshot } from '../../hooks/session/useSessionSnapshots';
import ReactPlayer from '../youtube/YoutubeReactPlayer';

const CONTROL_COMMAND_PREVIOUS_VIDEO = 0;
const CONTROL_COMMAND_NEXT_VIDEO = 1;
const CONTROL_COMMAND_PAUSE_VIDEO = 2;
const CONTROL_COMMAND_CONTINUE_VIDEO = 3;

const extractVideoId = (input: string): string => {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
        /^([a-zA-Z0-9_-]{11})$/
    ];
    for (const pattern of patterns) {
        const match = input.match(pattern);
        if (match) return match[1];
    }
    // Text that is no video id used to become one: it went into the history, the playlist and the room play packet.
    return '';
};

const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;

/** A stored list of video ids; storage that is blocked, full or holds something else gives an empty list. */
const readStoredIds = (key: string): string[] => {
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
        if (!Array.isArray(parsed)) return [];
        return parsed
            .map((entry: unknown) => (typeof entry === 'string' ? entry : (entry as { id?: unknown })?.id))
            .filter((id): id is string => typeof id === 'string' && VIDEO_ID.test(id));
    } catch {
        return [];
    }
};

/**
 * The player's history and playlist belong to the account that watched them: they are kept as `key#<user id>`. One key
 * for every account on the browser showed the next player the last one's videos.
 */
const YOUTUBE_HISTORY_KEY = 'youtube_history';
const YOUTUBE_PLAYLIST_KEY = 'youtube_playlist';

/** Storage that is blocked or full must not take the toolbar down with it. */
const writeStoredIds = (key: string, ids: string[]) => {
    try {
        localStorage.setItem(key, JSON.stringify(ids));
    } catch {
        // Storage may be blocked or full: the value is simply not kept.
    }
};

export const YouTubePlayerView: FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [tab, setTab] = useState<'player' | 'playlist' | 'spectators' | 'settings' | 'history' | 'share'>('player');
    const [inputValue, setInputValue] = useState('');
    const [isRoomMode, setIsRoomMode] = useState(false);
    const [volume, setVolume] = useState(100);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isLooping, setIsLooping] = useState(false);
    const [volumePreset, setVolumePreset] = useState<number>(100);
    const [playlist, setPlaylist] = useState<string[]>([]);
    const [history, setHistory] = useState<string[]>([]);
    const { userId } = useUserDataSnapshot() ?? {};
    const accountId = typeof userId === 'number' && userId > 0 ? userId : 0;
    const loadedAccountRef = useRef(0);
    const [showVolumeSlider, setShowVolumeSlider] = useState(true);
    const playerRef = useRef<HTMLVideoElement | null>(null);
    const { objectId: youtubeObjectId, videoId: roomVideoId, currentVideoState, hasControl } = useFurnitureYoutubeWidget();
    const [spectators, setSpectators] = useState<{ id: number; name: string; look: string }[]>([]);
    const [broadcastVideo, setBroadcastVideo] = useState('');
    const [broadcastSender, setBroadcastSender] = useState('');
    const [broadcastPlaylist, setBroadcastPlaylist] = useState<string[]>([]);
    const [watcherIds, setWatcherIds] = useState<Set<number>>(new Set());
    const [youtubeEnabled, setYoutubeEnabled] = useState(getYoutubeRoomEnabled());
    // Reactive — must sit above the `if (!isOpen) return null` below
    // so the hook order stays stable across renders.
    const isModerator = useHasPermission('acc_anyroomowner');

    useMessageEvent<YouTubeRoomSettingsEvent>(YouTubeRoomSettingsEvent, (event) => {
        setYoutubeEnabled(event.getParser().youtubeEnabled);
    });
    useMessageEvent<YouTubeRoomBroadcastEvent>(YouTubeRoomBroadcastEvent, (event) => {
        const parser = event.getParser();
        setBroadcastVideo(parser.videoId);
        setBroadcastSender(parser.senderName);
        setBroadcastPlaylist(parser.playlist);
        if (parser.videoId) {
            setInputValue(parser.videoId);
            setIsOpen(true);
            setTab('player');
        } else {
            setInputValue('');
            setBroadcastVideo('');
            setBroadcastSender('');
            setBroadcastPlaylist([]);
        }
    });

    useMessageEvent<YouTubeRoomWatchersEvent>(YouTubeRoomWatchersEvent, (event) => {
        setWatcherIds(new Set(event.getParser().watcherIds));
        loadRoomUsers();
    });

    const sentWatchingRef = useRef(false);
    const hasVideo = !!(inputValue && extractVideoId(inputValue));
    useEffect(() => {
        if (isOpen && hasVideo && !sentWatchingRef.current) {
            try {
                SendMessageComposer(new YouTubeRoomWatchingComposer(true));
            } catch {
                // Not connected: there is nobody to tell.
            }
            sentWatchingRef.current = true;
        } else if ((!isOpen || !hasVideo) && sentWatchingRef.current) {
            try {
                SendMessageComposer(new YouTubeRoomWatchingComposer(false));
            } catch {
                // Not connected: there is nobody to tell.
            }
            sentWatchingRef.current = false;
        }
    }, [isOpen, hasVideo]);

    // The player belongs to the room: going straight to another room kept the last room's video playing, and its
    // controls drove the last room's furni. Closing it also sends watching false through the effect above.
    useOctaneEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, () => {
        setIsOpen(false);
        setInputValue('');
        setBroadcastVideo('');
        setBroadcastSender('');
        setBroadcastPlaylist([]);
        setWatcherIds(new Set());
    });

    useEffect(
        () => () => {
            if (!sentWatchingRef.current) return;

            try {
                SendMessageComposer(new YouTubeRoomWatchingComposer(false));
            } catch {
                // Not connected: there is nobody to tell.
            }
            sentWatchingRef.current = false;
        },
        []
    );

    const loadRoomUsers = useCallback(() => {
        try {
            const roomSession = GetRoomSession();
            if (!roomSession) {
                setSpectators([]);
                return;
            }
            const users: { id: number; name: string; look: string }[] = [];
            const seen = new Set<number>();
            for (let i = 0; i < 500; i++) {
                const userData = roomSession.userDataManager.getUserDataByIndex(i);
                if (userData?.name && userData.type === 1 && !seen.has(userData.webID)) {
                    seen.add(userData.webID);
                    users.push({ id: userData.webID, name: userData.name, look: userData.figure });
                }
            }
            setSpectators(users);
        } catch {
            setSpectators([]);
        }
    }, []);

    useEffect(() => {
        if (isOpen) loadRoomUsers();
    }, [isOpen, loadRoomUsers]);

    useEffect(() => {
        if (youtubeObjectId && youtubeObjectId !== -1) {
            setIsRoomMode(true);
            if (roomVideoId) {
                setInputValue(roomVideoId);
            }
        } else {
            setIsRoomMode(false);
        }
    }, [youtubeObjectId, roomVideoId]);

    useEffect(() => {
        const handler = () => setIsOpen((p) => !p);
        window.addEventListener('youtube:toggle', handler);
        return () => window.removeEventListener('youtube:toggle', handler);
    }, []);

    // Loaded for each account that signs in; the writes go to the account the lists were loaded for, so a list on
    // screen while the next player signs in is never written under their name.
    useEffect(() => {
        loadedAccountRef.current = accountId;
        dropSharedStorageKey(YOUTUBE_HISTORY_KEY);
        dropSharedStorageKey(YOUTUBE_PLAYLIST_KEY);
        setHistory(accountId > 0 ? readStoredIds(accountStorageKey(YOUTUBE_HISTORY_KEY, accountId)) : []);
        setPlaylist(accountId > 0 ? readStoredIds(accountStorageKey(YOUTUBE_PLAYLIST_KEY, accountId)) : []);
    }, [accountId]);

    useEffect(() => {
        const owner = loadedAccountRef.current;
        if (owner > 0) writeStoredIds(accountStorageKey(YOUTUBE_HISTORY_KEY, owner), history.slice(0, 50));
    }, [history]);

    useEffect(() => {
        const owner = loadedAccountRef.current;
        if (owner > 0) writeStoredIds(accountStorageKey(YOUTUBE_PLAYLIST_KEY, owner), playlist);
    }, [playlist]);

    const addToHistory = (id: string) => {
        if (!id) return;
        setHistory((prev) => {
            const filtered = prev.filter((v) => v !== id);
            return [id, ...filtered].slice(0, 50);
        });
    };

    const handlePlay = () =>
        isRoomMode &&
        youtubeObjectId &&
        hasControl &&
        SendMessageComposer(new ControlYoutubeDisplayPlaybackMessageComposer(youtubeObjectId, CONTROL_COMMAND_CONTINUE_VIDEO));
    const handlePause = () =>
        isRoomMode &&
        youtubeObjectId &&
        hasControl &&
        SendMessageComposer(new ControlYoutubeDisplayPlaybackMessageComposer(youtubeObjectId, CONTROL_COMMAND_PAUSE_VIDEO));
    const handlePrev = () =>
        isRoomMode &&
        youtubeObjectId &&
        hasControl &&
        SendMessageComposer(new ControlYoutubeDisplayPlaybackMessageComposer(youtubeObjectId, CONTROL_COMMAND_PREVIOUS_VIDEO));
    const handleNext = () =>
        isRoomMode &&
        youtubeObjectId &&
        hasControl &&
        SendMessageComposer(new ControlYoutubeDisplayPlaybackMessageComposer(youtubeObjectId, CONTROL_COMMAND_NEXT_VIDEO));

    const addToPlaylist = () => {
        const id = extractVideoId(inputValue);
        if (id && !playlist.includes(id)) {
            setPlaylist((p) => [...p, id]);
        }
    };

    if (!isOpen) return null;

    const videoId = extractVideoId(inputValue);
    const isPlaying = currentVideoState === YoutubeVideoPlaybackStateEnum.PLAYING;
    const isPaused = currentVideoState === YoutubeVideoPlaybackStateEnum.PAUSED;
    const roomSession = GetRoomSession();
    const isMyRoom = isModerator || roomSession?.isRoomOwner;

    const renderQuickVolumeButton = (value: number, label: string) => (
        <BaseButton
            onClick={() => {
                setVolume(value);
                setVolumePreset(value);
            }}
            className={`px-2 py-1 rounded text-xs ${volumePreset === value ? 'bg-amber-600 text-white' : 'bg-gray-700 text-gray-300'}`}
        >
            {label}
        </BaseButton>
    );

    return (
        <OctaneCardView
            handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
            uniqueKey="youtube-player"
            className={`youtube-player-modal ${isFullscreen ? 'fixed! inset-0 w-full h-full z-9999 rounded-none' : 'w-137.5'}`}
        >
            <OctaneCardHeaderView headerText={isRoomMode ? '📺 YouTube TV' : '▶ YouTube'} onCloseClick={() => setIsOpen(false)} />
            <OctaneCardContentView>
                <div className="flex gap-1 mb-3 border-b border-gray-700 pb-2 flex-wrap">
                    <BaseButton
                        onClick={() => setTab('player')}
                        className={`px-3 py-1 rounded text-sm ${tab === 'player' ? 'bg-amber-600 text-white' : 'bg-gray-700 text-gray-300'}`}
                    >
                        ▶
                    </BaseButton>
                    <BaseButton
                        onClick={() => setTab('playlist')}
                        className={`px-3 py-1 rounded text-sm ${tab === 'playlist' ? 'bg-amber-600 text-white' : 'bg-gray-700 text-gray-300'}`}
                    >
                        📋 {playlist.length}
                    </BaseButton>
                    <BaseButton
                        onClick={() => setTab('history')}
                        className={`px-3 py-1 rounded text-sm ${tab === 'history' ? 'bg-amber-600 text-white' : 'bg-gray-700 text-gray-300'}`}
                    >
                        🕐 {history.length}
                    </BaseButton>
                    <BaseButton
                        onClick={() => setTab('share')}
                        className={`px-3 py-1 rounded text-sm ${tab === 'share' ? 'bg-amber-600 text-white' : 'bg-gray-700 text-gray-300'}`}
                    >
                        📤
                    </BaseButton>
                    {watcherIds.size > 0 && (
                        <BaseButton
                            onClick={() => {
                                setTab('spectators');
                                loadRoomUsers();
                            }}
                            className={`px-3 py-1 rounded text-sm ${tab === 'spectators' ? 'bg-amber-600 text-white' : 'bg-gray-700 text-gray-300'}`}
                        >
                            📺 {watcherIds.size}
                        </BaseButton>
                    )}
                    <BaseButton
                        onClick={() => setTab('settings')}
                        className={`px-3 py-1 rounded text-sm ${tab === 'settings' ? 'bg-amber-600 text-white' : 'bg-gray-700 text-gray-300'}`}
                    >
                        ⚙️
                    </BaseButton>
                </div>

                {tab === 'player' && (
                    <>
                        {isRoomMode && (
                            <div className="mb-2 p-2 bg-blue-900/50 rounded flex justify-between text-sm">
                                <span className="text-blue-300">
                                    {localizeWithFallback('octane.toolbar.connected_with_youtube_tv', '📺 Connected with YouTube TV')}
                                </span>
                                <div className="flex gap-2">
                                    {isPlaying && <span className="text-green-400">▶ {LocalizeText('connection.login.play')}</span>}
                                    {isPaused && <span className="text-yellow-400">⏸ {LocalizeText('wiredfurni.params.clock_control.3')}</span>}
                                    {isMyRoom && <span className="text-green-400 text-xs">✓ {LocalizeText('navigator.filter.owner')}</span>}
                                </div>
                            </div>
                        )}

                        {videoId ? (
                            <ReactPlayer
                                ref={(ref) => {
                                    playerRef.current = ref;
                                }}
                                src={`https://www.youtube.com/watch?v=${videoId}`}
                                width="100%"
                                height={isFullscreen ? '100%' : 280}
                                playing
                                muted={isMuted}
                                loop={isLooping}
                                volume={Math.max(0, Math.min(1, volume / 100))}
                                config={{
                                    youtube: {}
                                }}
                                onReady={() => addToHistory(videoId)}
                            />
                        ) : (
                            <div className="h-70 flex items-center justify-center bg-gray-800 text-gray-500">
                                {LocalizeText('widget.furni.video_viewer.no_videos')}
                            </div>
                        )}

                        {isRoomMode && hasControl && (
                            <div className="mt-2 flex gap-2 justify-center">
                                <BaseButton onClick={handlePrev} className="px-3 py-1 bg-gray-700 rounded text-white text-sm">
                                    ◀◀
                                </BaseButton>
                                <BaseButton
                                    onClick={isPlaying ? handlePause : handlePlay}
                                    className="px-4 py-1 bg-amber-600 rounded text-white font-bold text-sm"
                                >
                                    {isPlaying ? '⏸' : '▶'}
                                </BaseButton>
                                <BaseButton onClick={handleNext} className="px-3 py-1 bg-gray-700 rounded text-white text-sm">
                                    ▶▶
                                </BaseButton>
                            </div>
                        )}

                        {broadcastVideo && broadcastSender && (
                            <div className="mt-2 p-2 bg-purple-900/50 rounded text-sm flex justify-between items-center">
                                <span className="text-purple-300">📡 {broadcastSender} broadcasting</span>
                                {isMyRoom && (
                                    <BaseButton
                                        onClick={() => {
                                            try {
                                                SendMessageComposer(new YouTubeRoomPlayComposer('', []));
                                            } catch {
                                                // Not connected: there is nobody to tell.
                                            }
                                            setBroadcastVideo('');
                                            setBroadcastSender('');
                                            setBroadcastPlaylist([]);
                                        }}
                                        className="px-2 py-0.5 bg-red-700 hover:bg-red-600 rounded text-white text-xs"
                                    >
                                        ⏹ {LocalizeText('useproduct.widget.cancel')}
                                    </BaseButton>
                                )}
                                {broadcastPlaylist.length > 0 && (
                                    <span className="text-purple-200 text-xs">
                                        {localizeWithFallback('octane.toolbar.queue', 'Queue:')} {broadcastPlaylist.length}
                                    </span>
                                )}
                            </div>
                        )}

                        <div className="mt-3 flex gap-2">
                            <input
                                type="text"
                                value={inputValue}
                                onChange={(e) => setInputValue(e.target.value)}
                                disabled={!!broadcastVideo && !isMyRoom}
                                className={`flex-1 p-2 rounded text-white text-sm ${broadcastVideo && !isMyRoom ? 'bg-gray-800' : 'bg-gray-700'}`}
                                placeholder={localizeWithFallback('octane.toolbar.youtube_url_video_id', 'YouTube URL / video ID')}
                            />
                            {isMyRoom && youtubeEnabled && videoId && (
                                <Hint
                                    content={localizeWithFallback('octane.toolbar.play_this_video_for_everyone_in', 'Play this video for everyone in the room')}
                                >
                                    <BaseButton
                                        onClick={() => {
                                            try {
                                                SendMessageComposer(new YouTubeRoomPlayComposer(videoId, playlist));
                                            } catch {
                                                // Not connected: there is nobody to tell.
                                            }
                                        }}
                                        className="px-3 bg-purple-600 rounded text-white text-sm whitespace-nowrap"
                                    >
                                        📡 {LocalizeText('wiredchests.logs.type.1')}
                                    </BaseButton>
                                </Hint>
                            )}
                        </div>
                    </>
                )}

                {tab === 'playlist' && (
                    <div className="space-y-2">
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={inputValue}
                                onChange={(e) => setInputValue(e.target.value)}
                                placeholder={localizeWithFallback('octane.toolbar.add_video_url', 'Add video URL...')}
                                className="flex-1 p-2 bg-gray-700 text-white rounded text-sm"
                                onKeyDown={(e) => e.key === 'Enter' && addToPlaylist()}
                            />
                            <BaseButton onClick={addToPlaylist} className="px-4 bg-purple-600 rounded text-white">
                                +
                            </BaseButton>
                        </div>
                        <div className="flex gap-2">
                            <BaseButton onClick={() => setInputValue('')} className="flex-1 px-3 py-2 bg-gray-700 rounded text-white text-sm">
                                {localizeWithFallback('octane.toolbar.new_video', '🔄 New video')}
                            </BaseButton>
                            <BaseButton onClick={() => setPlaylist([])} className="px-3 py-2 bg-red-900 rounded text-white text-sm">
                                {localizeWithFallback('octane.toolbar.clear', '🗑 Clear')}
                            </BaseButton>
                        </div>
                        {playlist.length === 0 ? (
                            <div className="p-4 text-center text-gray-500 text-sm">
                                {localizeWithFallback('octane.toolbar.playlist_is_empty', 'Playlist is empty')}
                            </div>
                        ) : (
                            <div className="max-h-62.5 overflow-y-auto space-y-1">
                                {playlist.map((id, i) => (
                                    <div key={id} className="flex items-center gap-2 p-2 bg-gray-800 rounded hover:bg-gray-700">
                                        <BaseButton
                                            className="flex flex-1 min-w-0 items-center gap-2 text-left cursor-pointer"
                                            onClick={() => {
                                                setInputValue(id);
                                                setTab('player');
                                            }}
                                        >
                                            <span className="text-amber-500 text-sm w-6">{i + 1}.</span>
                                            <span className="flex-1 min-w-0 text-white text-sm truncate font-mono">{id}</span>
                                        </BaseButton>
                                        <BaseButton onClick={() => setPlaylist((p) => p.filter((x) => x !== id))} className="text-red-500 px-2">
                                            ✕
                                        </BaseButton>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {tab === 'history' && (
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <div className="text-gray-400 text-sm">🕐 Watch history ({history.length})</div>
                            <BaseButton onClick={() => setHistory([])} className="text-red-400 text-xs hover:text-red-300">
                                {localizeWithFallback('octane.toolbar.clear', '🗑 Clear')}
                            </BaseButton>
                        </div>
                        {history.length === 0 ? (
                            <div className="p-4 text-center text-gray-500 text-sm">
                                {localizeWithFallback('octane.toolbar.no_videos_watched_yet', 'No videos watched yet')}
                            </div>
                        ) : (
                            <div className="max-h-75 overflow-y-auto space-y-1">
                                {history.map((id) => (
                                    <BaseButton
                                        key={id}
                                        className="flex w-full items-center gap-2 p-2 bg-gray-800 rounded hover:bg-gray-700 text-left cursor-pointer"
                                        onClick={() => {
                                            setInputValue(id);
                                            setTab('player');
                                        }}
                                    >
                                        <span className="flex-1 min-w-0 text-white text-sm truncate font-mono">{id}</span>
                                    </BaseButton>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {tab === 'share' && (
                    <div className="space-y-3">
                        <div className="p-3 bg-gray-800 rounded">
                            <div className="text-gray-400 text-sm mb-2">{localizeWithFallback('octane.toolbar.share_video', '📤 Share video')}</div>
                            {videoId ? (
                                <div className="space-y-2">
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={`https://youtube.com/watch?v=${videoId}`}
                                            readOnly
                                            className="flex-1 p-2 bg-gray-700 text-white rounded text-sm"
                                        />
                                        <BaseButton
                                            onClick={() => {
                                                void CopyToClipboard(`https://youtube.com/watch?v=${videoId}`);
                                            }}
                                            className="px-3 bg-blue-600 rounded text-white text-sm"
                                        >
                                            📋
                                        </BaseButton>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-gray-500 text-sm text-center py-4">
                                    {localizeWithFallback('octane.toolbar.select_a_video_first_to_share', 'Select a video first to share')}
                                </div>
                            )}
                        </div>
                        <div className="p-3 bg-gray-800 rounded">
                            <div className="text-gray-400 text-sm mb-2">{localizeWithFallback('octane.toolbar.quick_share', '📋 Quick share')}</div>
                            <div className="grid grid-cols-2 gap-2">
                                <BaseButton
                                    onClick={() => {
                                        if (videoId) {
                                            const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
                                                `Now watching: https://youtube.com/watch?v=${videoId}`
                                            )}`;
                                            window.open(url, '_blank', 'noopener,noreferrer');
                                        }
                                    }}
                                    disabled={!videoId}
                                    className="px-3 py-2 bg-blue-600 rounded text-white text-sm disabled:opacity-50"
                                >
                                    🐦 Twitter
                                </BaseButton>
                            </div>
                        </div>
                    </div>
                )}

                {tab === 'spectators' &&
                    (() => {
                        // Resolved at render, not from the snapshot `loadRoomUsers` took when the panel
                        // opened: a watcher who arrives afterwards is counted by the badge, so the list
                        // has to show them too. The snapshot is the fallback for an id the room session
                        // cannot resolve.
                        const watchers = [...watcherIds]
                            .map((id) => {
                                const userData = GetRoomSession()?.userDataManager.getUserData(id);

                                return userData?.name
                                    ? { id: userData.webID, name: userData.name, look: userData.figure }
                                    : spectators.find((user) => user.id === id);
                            })
                            .filter((user) => user !== undefined);
                        return (
                            <div className="p-3 bg-gray-800 rounded">
                                <div className="flex justify-between items-center mb-2">
                                    <div className="text-gray-400 text-sm">📺 {watchers.length} watching</div>
                                    <BaseButton onClick={loadRoomUsers} className="text-gray-400 hover:text-white text-xs">
                                        🔄
                                    </BaseButton>
                                </div>
                                {watchers.length === 0 ? (
                                    <div className="text-gray-500 text-sm text-center py-4">
                                        {localizeWithFallback('octane.toolbar.no_one_is_watching', 'No one is watching')}
                                    </div>
                                ) : (
                                    <div className="max-h-50 overflow-y-auto space-y-1">
                                        {watchers.map((user) => (
                                            <div key={user.id} className="flex items-center gap-2 p-2 bg-gray-700 rounded">
                                                <div className="shrink-0 overflow-hidden">
                                                    <LayoutAvatarImageView
                                                        figure={user.look}
                                                        headOnly
                                                        direction={2}
                                                        scale={1}
                                                        className="w-11.25! h-16.25! -mt-1.25 -ml-1.25"
                                                    />
                                                </div>
                                                <span className="text-white text-sm flex-1">{user.name}</span>
                                                <span className="text-amber-400 text-xs">📺</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                {tab === 'settings' && (
                    <div className="space-y-3">
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-white text-sm">🔊 Volume: {volume}%</span>
                                <BaseButton onClick={() => setShowVolumeSlider(!showVolumeSlider)} className="text-gray-400 text-xs">
                                    {showVolumeSlider ? '▼' : '▲'}
                                </BaseButton>
                            </div>
                            {showVolumeSlider && (
                                <Slider
                                    disabledButton
                                    className="octane-slider--compact"
                                    min={0}
                                    max={100}
                                    value={volume}
                                    onChange={(value) => {
                                        setVolume(value);
                                        setVolumePreset(value);
                                    }}
                                />
                            )}
                            <div className="flex gap-1 mt-2">
                                {renderQuickVolumeButton(0, '🔇')}
                                {renderQuickVolumeButton(25, '25%')}
                                {renderQuickVolumeButton(50, '50%')}
                                {renderQuickVolumeButton(75, '75%')}
                                {renderQuickVolumeButton(100, '100%')}
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-3">
                            <label className="flex items-center gap-2 text-white text-sm cursor-pointer">
                                <Checkbox checked={isMuted} onCheckedChange={(nextChecked) => setIsMuted(nextChecked)} className="w-4 h-4" />
                                {localizeWithFallback('octane.toolbar.mute', '🔇 Mute')}
                            </label>
                            <label className="flex items-center gap-2 text-white text-sm cursor-pointer">
                                <Checkbox checked={isLooping} onCheckedChange={(nextChecked) => setIsLooping(nextChecked)} className="w-4 h-4" />
                                {localizeWithFallback('octane.toolbar.loop', '🔁 Loop')}
                            </label>
                            <label className="flex items-center gap-2 text-white text-sm cursor-pointer">
                                <Checkbox checked={isFullscreen} onCheckedChange={(nextChecked) => setIsFullscreen(nextChecked)} className="w-4 h-4" />
                                {localizeWithFallback('octane.toolbar.fullscreen', '🖥️ Fullscreen')}
                            </label>
                        </div>

                        <div className="p-2 bg-gray-800 rounded text-xs text-gray-400">
                            <div className="font-bold mb-1">{localizeWithFallback('octane.toolbar.info', 'ℹ️ Info')}</div>
                            <div>
                                📡 Broadcast:{' '}
                                {broadcastVideo ? (
                                    <span className="text-green-400">✓ Active ({broadcastSender} playing)</span>
                                ) : (
                                    <span className="text-gray-500">{localizeWithFallback('octane.toolbar.no_video', '✕ No video')}</span>
                                )}
                            </div>
                            <div>
                                🎮 Controle:{' '}
                                {isMyRoom ? (
                                    <span className="text-green-400">{localizeWithFallback('octane.toolbar.you_are_the_owner', '✓ You are the owner')}</span>
                                ) : (
                                    <span className="text-gray-500">{localizeWithFallback('octane.toolbar.viewing_only', '✕ Viewing only')}</span>
                                )}
                            </div>
                            <div>
                                {localizeWithFallback('octane.toolbar.viewers', '👁️ Viewers:')} <span className="text-amber-400">{watcherIds.size}</span>
                            </div>
                        </div>
                    </div>
                )}
            </OctaneCardContentView>
        </OctaneCardView>
    );
};
