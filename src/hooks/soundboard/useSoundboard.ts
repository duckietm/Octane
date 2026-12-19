import {
    GetSessionDataManager,
    GetSoundManager,
    type ISoundboardSound,
    SoundboardPlayComposer,
    SoundboardPlayDeniedEvent,
    SoundboardPlayEvent,
    SoundboardRequestSettingsComposer,
    SoundboardSetEnabledComposer,
    SoundboardSettingsEvent
} from '@octane/renderer';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSharedFieldsHook, registerSharedHook } from '@/state/useSharedHook';
import { DispatchUiEvent, LocalizeText, NotificationBubbleType, SendMessageComposer } from '../../api';
import { SoundboardRoomMessageEvent } from '../../events';
import { useMessageEvent } from '../events';
import { useNotificationActions } from '../notification';
import { useUserDataSnapshot } from '../session/useSessionSnapshots';
import { useSoundboardActivityStore } from './soundboardActivityStore';
import { loadFavoriteIds, saveFavoriteIds, toggleFavoriteId } from './soundboardFavorites';
import { useSoundboardFeedStore } from './soundboardFeedStore';
import { missingManifestClassnames } from './soundboardManifest';
import { type DisplaySoundboardSound, mergeSoundboardPresentation, pushRecentSound, soundboardPlayOptions } from './soundboardPresentation';
import {
    addSilencedUserId,
    loadSilencedUserIds,
    loadSilencedUserNames,
    removeSilencedUserId,
    saveSilencedUserIds,
    saveSilencedUserNames
} from './soundboardSilencedUsers';
import { getRemainingCooldownSeconds, remainingPadCooldowns, shouldStartOwnCooldown } from './soundboardUi.helpers';
import { resolveSoundboardSoundUrl } from './soundboardUrl';
import { useSoundboardManifest } from './useSoundboardManifest';

const roomModeNoticeKeys: Record<number, string> = {
    0: 'soundboard.notice.mode.off',
    1: 'soundboard.notice.mode.everyone',
    2: 'soundboard.notice.mode.rights'
};

const deniedReasonText: Record<number, string> = {
    2: 'soundboard.error.room_disabled',
    4: 'soundboard.error.rights_required'
};

export type ClientSoundboardSound = DisplaySoundboardSound;

// The server ignores a second mode change within a second without answering it, so the
// client spaces them out and sends only the last one.
export const ROOM_MODE_MIN_INTERVAL_MS = 1_100;

export const useSoundboardState = () => {
    const [roomMode, setRoomModeState] = useState(0);
    const enabled = roomMode > 0;
    const [serverSounds, setServerSounds] = useState<ISoundboardSound[]>([]);
    const [recentSoundIds, setRecentSoundIds] = useState<number[]>([]);
    const [cooldownRemainingSeconds, setCooldownRemainingSeconds] = useState(0);
    const [cooldownTotalSeconds, setCooldownTotalSeconds] = useState(0);
    // favourites and muted players are the signed-in account's own (read again when another account signs in)
    const { userId: sessionUserId = 0 } = useUserDataSnapshot() ?? {};
    const accountId = typeof sessionUserId === 'number' && sessionUserId > 0 ? sessionUserId : 0;
    const accountIdRef = useRef(accountId);
    const [favoriteIds, setFavoriteIds] = useState<number[]>(() => loadFavoriteIds(accountId));
    const [silencedUserIds, setSilencedUserIds] = useState<number[]>(() => loadSilencedUserIds(accountId));
    const [silencedUserNames, setSilencedUserNames] = useState<Record<number, string>>(() => loadSilencedUserNames(silencedUserIds, accountId));
    const silencedUserIdsRef = useRef(silencedUserIds);

    useEffect(() => {
        if (accountIdRef.current === accountId) return;

        accountIdRef.current = accountId;

        const ids = loadSilencedUserIds(accountId);

        silencedUserIdsRef.current = ids;
        setSilencedUserIds(ids);
        setSilencedUserNames(loadSilencedUserNames(ids, accountId));
        setFavoriteIds(loadFavoriteIds(accountId));
    }, [accountId]);
    const cooldownSecondsRef = useRef(0);
    const cooldownUntilRef = useRef(0);
    const knownRoomModeRef = useRef<number | null>(null);
    // The mode this player asked for and the server has not answered yet; null when none.
    const [requestedRoomMode, setRequestedRoomMode] = useState<number | null>(null);
    const requestedRoomModeRef = useRef<number | null>(null);
    const roomModeSentAtRef = useRef(0);
    const awaitingRoomModeRef = useRef(false);
    const roomModeTimerRef = useRef<number | null>(null);
    // Pads held by their own cooldown: sound id -> end of the wait, and the seconds left for the view.
    const padCooldownUntilRef = useRef(new Map<number, number>());
    const [padCooldowns, setPadCooldowns] = useState<Record<number, number>>({});
    const lastRequestedSoundIdRef = useRef<number | null>(null);
    const { showSingleBubble } = useNotificationActions();
    const { manifest, manifestRef, loaded: manifestLoaded, reload: reloadManifest } = useSoundboardManifest();
    const manifestRetryRef = useRef('');

    const showCooldownBubble = useCallback(
        (remainingSeconds: number) => {
            const seconds = Math.max(1, remainingSeconds);
            showSingleBubble(LocalizeText('soundboard.error.cooldown', ['seconds'], [seconds.toString()]), NotificationBubbleType.SOUNDBOARD);
        },
        [showSingleBubble]
    );

    const handleSettings = useCallback(
        (event: SoundboardSettingsEvent) => {
            const parser = event.getParser();
            const previousMode = knownRoomModeRef.current;
            const answersOwnRequest = awaitingRoomModeRef.current && requestedRoomModeRef.current === parser.roomMode;
            knownRoomModeRef.current = parser.roomMode;
            cooldownSecondsRef.current = Math.max(0, parser.cooldownSeconds);
            setRoomModeState(parser.roomMode);
            setServerSounds(parser.sounds);

            // A request already sent is answered by this packet, applied or refused; one still waiting to go stays.
            if (roomModeTimerRef.current === null) {
                awaitingRoomModeRef.current = false;
                requestedRoomModeRef.current = null;
                setRequestedRoomMode(null);
            }

            // The catalog may have changed, and a changed pad cooldown ends every wait on it.
            padCooldownUntilRef.current.clear();
            setPadCooldowns({});

            // Only a change made while the player is in the room is news; the first packet of a room is not,
            // and neither is the confirmation of the change this player made.
            const noticeKey = roomModeNoticeKeys[parser.roomMode];
            if (previousMode !== null && previousMode !== parser.roomMode && noticeKey && !answersOwnRequest) {
                showSingleBubble(LocalizeText(noticeKey), NotificationBubbleType.SOUNDBOARD);
            }
        },
        [showSingleBubble]
    );

    useMessageEvent<SoundboardSettingsEvent>(SoundboardSettingsEvent, handleSettings);

    const handleDenied = useCallback(
        (event: SoundboardPlayDeniedEvent) => {
            const parser = event.getParser();

            if (parser.reason === 1) {
                const seconds = Math.max(1, parser.remainingSeconds);
                const now = Date.now();
                cooldownUntilRef.current = now + seconds * 1_000;
                setCooldownTotalSeconds(seconds);
                setCooldownRemainingSeconds(getRemainingCooldownSeconds(cooldownUntilRef.current, now));
                showCooldownBubble(seconds);
                return;
            }

            // This pad is held, the others are not: lock that pad alone until its wait ends.
            if (parser.reason === 5) {
                const seconds = Math.max(1, parser.remainingSeconds);
                const soundId = lastRequestedSoundIdRef.current;

                if (soundId !== null) {
                    const now = Date.now();
                    padCooldownUntilRef.current.set(soundId, now + seconds * 1_000);
                    setPadCooldowns(remainingPadCooldowns(padCooldownUntilRef.current, now));
                }
                showSingleBubble(LocalizeText('soundboard.error.pad_cooldown', ['seconds'], [seconds.toString()]), NotificationBubbleType.SOUNDBOARD);
                return;
            }

            const key = deniedReasonText[parser.reason] ?? 'soundboard.error.unavailable';
            showSingleBubble(LocalizeText(key), NotificationBubbleType.SOUNDBOARD);
        },
        [showCooldownBubble, showSingleBubble]
    );

    useMessageEvent<SoundboardPlayDeniedEvent>(SoundboardPlayDeniedEvent, handleDenied);

    useEffect(() => {
        silencedUserIdsRef.current = silencedUserIds;
    }, [silencedUserIds]);

    const handlePlay = useCallback(
        (event: SoundboardPlayEvent) => {
            const parser = event.getParser();
            const ownUserId = GetSessionDataManager()?.getUserDataSnapshot?.().userId || -1;

            // Somebody the player muted is neither heard nor shown; the player's own pads are never muted.
            if (parser.actorUserId !== ownUserId && silencedUserIdsRef.current.includes(parser.actorUserId)) return;

            const asset = manifestRef.current.byClassname.get(parser.classname?.trim().toLowerCase() ?? '');

            void GetSoundManager()
                .playSoundboard(resolveSoundboardSoundUrl({ classname: parser.classname, url: parser.url }, manifestRef.current), soundboardPlayOptions(asset))
                .then((played) => {
                    if (!played) showSingleBubble(LocalizeText('soundboard.error.audio'), NotificationBubbleType.SOUNDBOARD);
                });
            setRecentSoundIds((current) => pushRecentSound(current, parser.soundId));
            useSoundboardFeedStore.getState().push({ soundId: parser.soundId });
            useSoundboardActivityStore.getState().push({
                at: Date.now(),
                userId: parser.actorUserId,
                username: parser.username,
                soundId: parser.soundId,
                soundName: parser.soundName
            });
            DispatchUiEvent(new SoundboardRoomMessageEvent(parser.username, parser.soundName, parser.actorUserId, parser.actorRoomIndex));

            if (shouldStartOwnCooldown(parser.actorUserId, ownUserId, cooldownSecondsRef.current)) {
                const now = Date.now();
                cooldownUntilRef.current = now + cooldownSecondsRef.current * 1_000;
                setCooldownTotalSeconds(cooldownSecondsRef.current);
                setCooldownRemainingSeconds(getRemainingCooldownSeconds(cooldownUntilRef.current, now));
            }
        },
        [showSingleBubble]
    );

    useMessageEvent<SoundboardPlayEvent>(SoundboardPlayEvent, handlePlay);

    const isCoolingDown = cooldownRemainingSeconds > 0;

    useEffect(() => {
        if (!isCoolingDown) return;

        const updateRemaining = () => setCooldownRemainingSeconds(getRemainingCooldownSeconds(cooldownUntilRef.current, Date.now()));
        const timer = window.setInterval(updateRemaining, 250);

        return () => window.clearInterval(timer);
    }, [isCoolingDown]);

    const hasHeldPads = Object.keys(padCooldowns).length > 0;

    useEffect(() => {
        if (!hasHeldPads) return;

        const timer = window.setInterval(() => setPadCooldowns(remainingPadCooldowns(padCooldownUntilRef.current, Date.now())), 250);

        return () => window.clearInterval(timer);
    }, [hasHeldPads]);

    useEffect(
        () => () => {
            if (roomModeTimerRef.current !== null) window.clearTimeout(roomModeTimerRef.current);
        },
        []
    );

    // A pad the manifest does not know was added while the hotel runs (:update_soundboard): read the manifest
    // again, once for each set of unknown classnames, so the new pad shows without reloading the page.
    useEffect(() => {
        if (!manifestLoaded) return;

        const unknown = missingManifestClassnames(serverSounds, manifest);
        const key = unknown.join(',');

        if (!key || key === manifestRetryRef.current) return;

        manifestRetryRef.current = key;
        reloadManifest();
    }, [manifest, manifestLoaded, reloadManifest, serverSounds]);

    const sounds = useMemo<ClientSoundboardSound[]>(() => mergeSoundboardPresentation(serverSounds, manifest), [serverSounds, manifest]);
    const categories = manifest.categories;

    const play = useCallback(
        (sound: ClientSoundboardSound) => {
            if (!sound) return;

            const now = Date.now();
            const remainingSeconds = getRemainingCooldownSeconds(cooldownUntilRef.current, now);
            if (remainingSeconds > 0) {
                setCooldownRemainingSeconds(remainingSeconds);
                showCooldownBubble(remainingSeconds);
                return;
            }

            const padSeconds = getRemainingCooldownSeconds(padCooldownUntilRef.current.get(sound.id) ?? 0, now);
            if (padSeconds > 0) {
                showSingleBubble(LocalizeText('soundboard.error.pad_cooldown', ['seconds'], [padSeconds.toString()]), NotificationBubbleType.SOUNDBOARD);
                return;
            }

            lastRequestedSoundIdRef.current = sound.id;
            SendMessageComposer(new SoundboardPlayComposer(sound.id));
        },
        [showCooldownBubble, showSingleBubble]
    );

    const toggleFavorite = useCallback((soundId: number) => {
        setFavoriteIds((current) => {
            const next = toggleFavoriteId(current, soundId);
            saveFavoriteIds(next, accountIdRef.current);
            return next;
        });
    }, []);

    // Plays a pad for this player only: nothing goes to the room and no cooldown is spent.
    const preview = useCallback(
        (sound: ClientSoundboardSound) => {
            if (!sound) return;

            void GetSoundManager()
                .playSoundboardPreview(resolveSoundboardSoundUrl(sound, manifestRef.current))
                .then((played) => {
                    if (!played) showSingleBubble(LocalizeText('soundboard.error.audio'), NotificationBubbleType.SOUNDBOARD);
                });
        },
        [showSingleBubble]
    );

    const stopAll = useCallback(() => {
        const soundManager = GetSoundManager();

        soundManager.stopSoundboard();
        soundManager.stopSoundboardPreview?.();
    }, []);

    const silenceUser = useCallback((userId: number, username?: string) => {
        const next = addSilencedUserId(silencedUserIdsRef.current, userId);
        silencedUserIdsRef.current = next;
        setSilencedUserIds(next);
        saveSilencedUserIds(next, accountIdRef.current);

        if (!username?.trim() || !next.includes(userId)) return;

        setSilencedUserNames((current) => {
            const names = { ...current, [userId]: username.trim() };
            saveSilencedUserNames(names, accountIdRef.current);
            return names;
        });
    }, []);

    const unsilenceUser = useCallback((userId: number) => {
        const next = removeSilencedUserId(silencedUserIdsRef.current, userId);
        silencedUserIdsRef.current = next;
        setSilencedUserIds(next);
        saveSilencedUserIds(next, accountIdRef.current);
        setSilencedUserNames((current) => {
            if (!(userId in current)) return current;

            const names = { ...current };
            delete names[userId];
            saveSilencedUserNames(names, accountIdRef.current);
            return names;
        });
    }, []);

    const restoreSilencedUsers = useCallback(() => {
        silencedUserIdsRef.current = [];
        setSilencedUserIds([]);
        saveSilencedUserIds([], accountIdRef.current);
        setSilencedUserNames({});
        saveSilencedUserNames({}, accountIdRef.current);
    }, []);

    const refresh = useCallback(() => {
        SendMessageComposer(new SoundboardRequestSettingsComposer());
    }, []);

    // The room keeps the mode the server reports; until it answers, the choice shows as requested.
    const setRoomMode = useCallback((mode: number) => {
        requestedRoomModeRef.current = mode;
        setRequestedRoomMode(mode);

        const send = () => {
            roomModeTimerRef.current = null;
            roomModeSentAtRef.current = Date.now();
            awaitingRoomModeRef.current = true;
            SendMessageComposer(new SoundboardSetEnabledComposer(requestedRoomModeRef.current ?? mode));
        };

        if (roomModeTimerRef.current !== null) return;

        const wait = roomModeSentAtRef.current + ROOM_MODE_MIN_INTERVAL_MS - Date.now();
        if (wait > 0) roomModeTimerRef.current = window.setTimeout(send, wait);
        else send();
    }, []);

    const setRoomEnabled = useCallback((value: boolean) => setRoomMode(value ? 1 : 0), [setRoomMode]);

    const reset = useCallback(() => {
        GetSoundManager().stopSoundboard();
        knownRoomModeRef.current = null;
        setRoomModeState(0);
        setServerSounds([]);
        setRecentSoundIds([]);
        setCooldownRemainingSeconds(0);
        setCooldownTotalSeconds(0);
        useSoundboardFeedStore.getState().clear();
        useSoundboardActivityStore.getState().clear();
        cooldownUntilRef.current = 0;
        cooldownSecondsRef.current = 0;
        if (roomModeTimerRef.current !== null) window.clearTimeout(roomModeTimerRef.current);
        roomModeTimerRef.current = null;
        awaitingRoomModeRef.current = false;
        requestedRoomModeRef.current = null;
        setRequestedRoomMode(null);
        padCooldownUntilRef.current.clear();
        setPadCooldowns({});
        lastRequestedSoundIdRef.current = null;
    }, []);

    return {
        enabled,
        roomMode,
        requestedRoomMode,
        padCooldowns,
        sounds,
        categories,
        recentSoundIds,
        favoriteIds,
        silencedUserIds,
        silencedUserNames,
        silenceUser,
        unsilenceUser,
        restoreSilencedUsers,
        cooldownRemainingSeconds,
        cooldownTotalSeconds,
        isCoolingDown,
        play,
        preview,
        stopAll,
        toggleFavorite,
        refresh,
        setRoomEnabled,
        setRoomMode,
        reset
    };
};

export const useSoundboard = createSharedFieldsHook(useSoundboardState);

registerSharedHook(useSoundboardState);
