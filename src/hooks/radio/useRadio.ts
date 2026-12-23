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
/**
 * A stream that has not started yet is reloaded only when no data came in for this long: one that is still
 * receiving data is buffering (some browsers need close to a minute), and a reload would only start that over.
 */
const START_TIMEOUT_MS = 20_000;

const errorName = (error: unknown): string => (error as DOMException)?.name ?? String(error);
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
    const lastProgressAtRef = useRef(0);
    /** Counts our loads: a play() whose load is no longer the latest was replaced by us, not refused. */
    const loadGenerationRef = useRef(0);
    const awaitingGestureRef = useRef(false);

    const loadStream = useCallback((audio: HTMLAudioElement, station: RadioStation): { generation: number; playing: Promise<void> } => {
        const generation = ++loadGenerationRef.current;

        startedRef.current = false;
        awaitingGestureRef.current = false;
        loadRequestedAtRef.current = Date.now();
        lastProgressAtRef.current = Date.now();
        watchdogTimeRef.current = { time: -1, stuckTicks: 0 };
        audio.src = station.url;
        audio.load();
        console.info(`[Radio] load ${generation}: ${station.url}`);

        return { generation, playing: audio.play() };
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

    /**
     * The browser refused to start the stream without a click. The stream is let go (a paused live stream stops
     * receiving and never picks up again) and the next click or key press opens it again, live.
     */
    const armResumeOnGesture = useCallback(() => {
        awaitingGestureRef.current = true;
        loadGenerationRef.current += 1; // whatever the abandoned load still settles is no longer ours

        const audio = audioRef.current;

        if (audio) {
            audio.removeAttribute('src');
            audio.load();
        }

        const resume = () => {
            window.removeEventListener('pointerdown', resume, { capture: true });
            window.removeEventListener('keydown', resume, { capture: true });

            const element = audioRef.current;
            const station = intentRef.current;

            if (!element || !station || !awaitingGestureRef.current) return;

            const { generation, playing } = loadStream(element, station);

            void playing
                .then(() => setIsPlaying(true))
                .catch((error: unknown) => {
                    if (generation !== loadGenerationRef.current || !intentRef.current) return;
                    console.warn('[Radio] play after a click failed:', errorName(error));
                    armResumeOnGesture();
                });
        };
        // Capture phase: a window that stops the event's propagation must not swallow the gesture.
        window.addEventListener('pointerdown', resume, { once: true, capture: true });
        window.addEventListener('keydown', resume, { once: true, capture: true });
    }, [loadStream]);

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
            console.warn('[Radio] the stream did not come back, giving up until the station is picked again');
            setIsPlaying(false);
            return;
        }

        reconnectAttemptRef.current = attempt + 1;
        reconnectTimerRef.current = window.setTimeout(() => {
            reconnectTimerRef.current = null;

            const station = intentRef.current;
            const element = audioRef.current;

            if (!station || !element) return;

            const { generation, playing } = loadStream(element, station);

            void playing
                .then(() => setIsPlaying(true))
                .catch((error: unknown) => {
                    if (generation !== loadGenerationRef.current || !intentRef.current) return;
                    console.warn('[Radio] reconnect could not play:', errorName(error));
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
            if (!startedRef.current)
                console.info(`[Radio] load ${loadGenerationRef.current} playing after ${((Date.now() - loadRequestedAtRef.current) / 1000).toFixed(1)} s`);
            startedRef.current = true;
            lastPlayingStartRef.current = Date.now();
            if (intentRef.current) setIsPlaying(true);
        });

        audio.addEventListener('progress', () => {
            lastProgressAtRef.current = Date.now();
        });
        audio.addEventListener('ended', scheduleReconnect);
        audio.addEventListener('error', () => {
            if (awaitingGestureRef.current) return; // released until the click, nothing to reload
            console.warn('[Radio] stream error:', audio.error?.code ?? 'unknown', audio.error?.message ?? '');
            scheduleReconnect();
        });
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

            if (!audio || !intentRef.current || awaitingGestureRef.current || reconnectTimerRef.current !== null) {
                watch.time = -1;
                watch.stuckTicks = 0;
                return;
            }

            if (!startedRef.current) {
                // Still buffering (currentTime stays 0 while data comes in), or a start that no data arrives for.
                if (Date.now() - lastProgressAtRef.current >= START_TIMEOUT_MS) {
                    console.warn('[Radio] no stream data came in, reloading');
                    scheduleReconnect();
                }
                return;
            }

            if (audio.paused) {
                // Paused after it played (media keys, the browser): not frozen, leave it be.
                watch.time = -1;
                watch.stuckTicks = 0;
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
                const { generation, playing } = loadStream(audio, station);

                void playing
                    .then(() => setIsPlaying(true))
                    .catch((error: unknown) => {
                        if (generation !== loadGenerationRef.current || !intentRef.current) return;
                        console.warn('[Radio] could not play:', errorName(error));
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
