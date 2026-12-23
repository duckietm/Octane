import { loadGamedata } from '@octane/renderer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { GetConfigurationValue, GetRenamedConfigurationValue, IsTouchDevice } from '../../api';

export type RadioStation = {
    id: string;
    name: string;
    genre?: string;
    url: string;
    logo?: string;
};

const RECONNECT_DELAYS_MS = [250, 1000, 3000, 8000];
const STABLE_PLAYBACK_RESET_MS = 10_000;
/** A stream that has not started yet is buffering, not frozen: it gets this long before a reload. */
const START_TIMEOUT_MS = 20_000;

/** play() rejects with AbortError when a newer load() replaced it: that load carries on, nothing failed. */
const isReplacedPlay = (error: unknown): boolean => (error as DOMException)?.name === 'AbortError';
const isAutoplayRefused = (error: unknown): boolean => (error as DOMException)?.name === 'NotAllowedError';

export const useRadioState = () => {
    const [stations, setStations] = useState<RadioStation[]>([]);
    const [currentId, setCurrentId] = useState<string | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [volume, setVolumeState] = useState(0.05); // start quiet (5%) so autostart isn't intrusive
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const volumeRef = useRef(0.05);
    const intentRef = useRef<RadioStation | null>(null);
    const reconnectAttemptRef = useRef(0);
    const reconnectTimerRef = useRef<number | null>(null);
    const loadStartedRef = useRef(false);
    const autoStartedRef = useRef(false);
    const lastPlayingStartRef = useRef(0);
    const watchdogTimeRef = useRef({ time: -1, stuckTicks: 0 });
    const startedRef = useRef(false);
    const loadRequestedAtRef = useRef(0);

    const loadStream = useCallback((audio: HTMLAudioElement, station: RadioStation): Promise<void> => {
        startedRef.current = false;
        loadRequestedAtRef.current = Date.now();
        watchdogTimeRef.current = { time: -1, stuckTicks: 0 };
        audio.src = station.url;
        audio.load();

        return audio.play();
    }, []);

    useEffect(() => {
        if (loadStartedRef.current || IsTouchDevice() || !GetConfigurationValue<boolean>('radio_ui.enabled', false)) return;
        loadStartedRef.current = true;

        const url = GetRenamedConfigurationValue<string>('radio.stations.url', 'radio.url', '') || 'configuration/radio-stations.jsonc';

        void (async () => {
            try {
                const json = await loadGamedata<{ stations?: RadioStation[] }>(url);
                const list = Array.isArray(json?.stations) ? json.stations.filter((s) => s?.id && s.url) : [];
                setStations(list);
            } catch (error) {
                setLoadError(String((error as Error)?.message ?? error));
            }
        })();
    }, []);

    const armResumeOnGesture = useCallback(() => {
        const resume = () => {
            window.removeEventListener('pointerdown', resume, { capture: true });
            window.removeEventListener('keydown', resume, { capture: true });
            if (audioRef.current && intentRef.current)
                void audioRef.current
                    .play()
                    .then(() => setIsPlaying(true))
                    .catch(() => {
                        // Autoplay still refused: the next gesture tries again.
                    });
        };
        // Capture phase: a window that stops the event's propagation must not swallow the gesture.
        window.addEventListener('pointerdown', resume, { once: true, capture: true });
        window.addEventListener('keydown', resume, { once: true, capture: true });
    }, []);

    const clearReconnectTimer = useCallback(() => {
        if (reconnectTimerRef.current !== null) {
            window.clearTimeout(reconnectTimerRef.current);
            reconnectTimerRef.current = null;
        }
    }, []);

    const scheduleReconnect = useCallback(() => {
        if (!intentRef.current) return;
        if (reconnectTimerRef.current !== null) return;

        if (lastPlayingStartRef.current && Date.now() - lastPlayingStartRef.current >= STABLE_PLAYBACK_RESET_MS) {
            reconnectAttemptRef.current = 0;
            lastPlayingStartRef.current = 0;
        }

        const attempt = reconnectAttemptRef.current;

        if (attempt >= RECONNECT_DELAYS_MS.length) {
            setIsPlaying(false);
            return;
        }

        reconnectAttemptRef.current = attempt + 1;
        reconnectTimerRef.current = window.setTimeout(() => {
            reconnectTimerRef.current = null;

            const station = intentRef.current;
            const element = audioRef.current;

            if (!station || !element) return;

            void loadStream(element, station)
                .then(() => setIsPlaying(true))
                .catch((error: unknown) => {
                    if (isReplacedPlay(error)) return;
                    if (isAutoplayRefused(error)) {
                        setIsPlaying(false);
                        armResumeOnGesture();
                        return;
                    }
                    scheduleReconnect();
                });
        }, RECONNECT_DELAYS_MS[attempt]);
    }, [loadStream, armResumeOnGesture]);

    const ensureAudio = useCallback(() => {
        let audio = audioRef.current;

        if (audio) return audio;

        audio = document.createElement('audio');
        audio.preload = 'auto';
        audio.style.display = 'none';
        audio.volume = volumeRef.current;
        audioRef.current = audio;
        document.body.appendChild(audio);

        audio.addEventListener('playing', () => {
            startedRef.current = true;
            lastPlayingStartRef.current = Date.now();
            if (intentRef.current) setIsPlaying(true);
        });

        audio.addEventListener('ended', scheduleReconnect);
        audio.addEventListener('error', scheduleReconnect);
        audio.addEventListener('pause', () => {
            if (!intentRef.current) return;
            if (reconnectTimerRef.current !== null) return;
            setIsPlaying(false);
        });

        return audio;
    }, [scheduleReconnect]);

    useEffect(() => {
        const interval = window.setInterval(() => {
            const audio = audioRef.current;
            const watch = watchdogTimeRef.current;

            if (!audio || !intentRef.current || audio.paused || reconnectTimerRef.current !== null) {
                watch.time = -1;
                watch.stuckTicks = 0;
                return;
            }

            if (!startedRef.current) {
                // Still buffering the first seconds: currentTime stays 0 until it plays.
                if (Date.now() - loadRequestedAtRef.current >= START_TIMEOUT_MS) scheduleReconnect();
                return;
            }

            if (audio.currentTime === watch.time) {
                watch.stuckTicks += 1;
                if (watch.stuckTicks >= 2) {
                    watch.time = -1;
                    watch.stuckTicks = 0;
                    scheduleReconnect();
                }
            } else {
                watch.time = audio.currentTime;
                watch.stuckTicks = 0;
            }
        }, 2500);

        return () => window.clearInterval(interval);
    }, [scheduleReconnect]);

    useEffect(
        () => () => {
            clearReconnectTimer();
            intentRef.current = null;
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.removeAttribute('src');
                audioRef.current.remove();
                audioRef.current = null;
            }
        },
        [clearReconnectTimer]
    );

    const stop = useCallback(() => {
        clearReconnectTimer();
        reconnectAttemptRef.current = 0;
        intentRef.current = null;

        const audio = audioRef.current;

        if (audio) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        }

        setIsPlaying(false);
        setCurrentId(null);
    }, [clearReconnectTimer]);

    const play = useCallback(
        (station: RadioStation) => {
            if (!station?.url || IsTouchDevice()) return;

            clearReconnectTimer();
            reconnectAttemptRef.current = 0;

            try {
                const audio = ensureAudio();

                intentRef.current = station;
                audio.volume = volumeRef.current;
                setCurrentId(station.id);
                void loadStream(audio, station)
                    .then(() => setIsPlaying(true))
                    .catch((error: unknown) => {
                        if (isReplacedPlay(error)) return;
                        setIsPlaying(false);
                        if (isAutoplayRefused(error)) armResumeOnGesture();
                        else scheduleReconnect();
                    });
            } catch {
                intentRef.current = null;
                setIsPlaying(false);
                setCurrentId(null);
            }
        },
        [ensureAudio, clearReconnectTimer, armResumeOnGesture, loadStream, scheduleReconnect]
    );

    useEffect(() => {
        if (autoStartedRef.current || !stations.length) return;
        autoStartedRef.current = true;
        play(stations[0]);
    }, [stations, play]);

    const toggle = useCallback(
        (station: RadioStation) => {
            if (currentId === station.id) stop();
            else play(station);
        },
        [currentId, play, stop]
    );

    const setVolume = useCallback((value: number) => {
        const v = Math.max(0, Math.min(1, value));
        volumeRef.current = v;
        setVolumeState(v);
        if (audioRef.current) audioRef.current.volume = v;
    }, []);

    return { stations, currentId, isPlaying, volume, loadError, play, stop, toggle, setVolume };
};

export const useRadio = () => useSharedHook(useRadioState);

registerSharedHook(useRadioState);
