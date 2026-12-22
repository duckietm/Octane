import {
    GetAssetManager,
    GetAvatarRenderManager,
    GetCommunication,
    GetConfiguration,
    GetLocalizationManager,
    GetRoomContentLoader,
    GetRoomEngine,
    GetRoomSessionManager,
    GetSessionDataManager,
    GetSoundManager,
    GetStage,
    GetTexturePool,
    GetTicker,
    HabboWebTools,
    LegacyExternalInterface,
    LoadGameUrlEvent,
    OctaneEventType,
    OctaneLogger,
    OctaneVersion,
    PrepareRenderer
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
    ClearRememberLogin,
    ClearRememberLoginIfStill,
    clearAccessToken,
    createBootSteps,
    exchangeSsoTicketForAccessToken,
    GetRememberLogin,
    GetUIVersion,
    getPendingPasswordResetToken,
    HOTEL_SESSION_CHANNEL,
    HOTEL_SESSION_LOGGED_OUT,
    isRememberedLogin,
    isRememberRejection,
    ListenForHotelSettings,
    localizeWithFallback,
    persistAccessTokenFromPayload,
    rememberRequestBody,
    renewAccessTokenIfDue,
    StoreRememberLoginFromPayload,
    withRememberLock
} from './api';
import { getRoomRenderResolution, isRoomCovered, RoomDrawGate, readHandheldRoomMaxFps } from './api/handheld/handheldRoomRendering';
import { isLivecamTicket } from './api/livecam/LivecamStatus';
import { Base } from './common';
import { LivecamView } from './components/livecam/LivecamView';
import { LoadingView } from './components/loading/LoadingView';
import { LoginView } from './components/login/LoginView';
import { MainView } from './components/MainView';
import { ReconnectView } from './components/reconnect/ReconnectView';
import {
    ClearStoredChatHistory,
    getConnectionFailureAction,
    getDisconnectReasonKey,
    shouldClearLoginAfterDisconnect,
    useConnectionState,
    useDevicePixelRatio,
    useMessageEvent,
    useOctaneEvent,
    useSessionLifecycle
} from './hooks';
import { isHandheldActive, useHandheldStore } from './state/handheldStore';
import { SharedHookRegistry } from './state/useSharedHook';

OctaneVersion.UI_VERSION = GetUIVersion();

const getViewportDimensions = () => {
    const viewport = window.visualViewport;
    const width = Math.max(1, Math.floor(viewport?.width ?? window.innerWidth));
    // Phone layout: the on-screen keyboard must not shrink the hotel (the room would resize on every focus);
    // the chat is lifted above the keyboard by the handheld stylesheet instead.
    const keyboardOpen = isHandheldActive() && useHandheldStore.getState().keyboardInset > 0;
    const height = Math.max(1, Math.floor(keyboardOpen ? window.innerHeight : (viewport?.height ?? window.innerHeight)));

    return { width, height };
};

const syncViewportCssVars = () => {
    const { width, height } = getViewportDimensions();

    document.documentElement.style.setProperty('--octane-app-width', `${width}px`);
    document.documentElement.style.setProperty('--octane-app-height', `${height}px`);
};

const preloadImage = (url: string): void => {
    if (!url) return;

    try {
        const image = new Image();
        image.decoding = 'async';
        image.src = url;
    } catch {
        // A preload is a hint: an image that cannot be created is loaded when it is shown.
    }
};

const asStringArray = (value: unknown): string[] => {
    if (Array.isArray(value)) return value.filter((item) => typeof item === 'string');
    if (typeof value === 'string' && value.length) return [value];

    return [];
};

const hasRememberLogin = (): boolean => !!GetRememberLogin();

export const App: FC = () => {
    const connectionState = useConnectionState();
    // A CMS livecam page (`?livecam=`): the room on air and nothing else. It never signs a player in, so it leaves the
    // stored login, the access token and the heartbeat of this browser alone.
    const [livecamMode] = useState(() => isLivecamTicket(window.OctaneConfig?.['sso.ticket']));
    // A livecam ticket works once: a reconnect would log in with a used ticket, which the server counts as a failed
    // login of this address. The renderer has set its retry timer when this event is out, so the stop waits a tick.
    useOctaneEvent(OctaneEventType.SOCKET_RECONNECTING, () => queueMicrotask(() => GetCommunication().connection.dispose()), livecamMode);
    // Ends a player's session (logout, connection closed for good, another player) for every module that keeps state.
    useSessionLifecycle();
    const devicePixelRatio = useDevicePixelRatio();
    const [isReady, setIsReady] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [homeUrl, setHomeUrl] = useState('');
    const [showLogin, setShowLogin] = useState(false);
    const [isEnteringHotel, setIsEnteringHotel] = useState(() => !!window.OctaneConfig?.['sso.ticket'] || hasRememberLogin());
    const [prepareTrigger, setPrepareTrigger] = useState(0);
    const [loadingProgress, setLoadingProgress] = useState(0);
    const [loadingTask, setLoadingTask] = useState('');
    const taskLabel = useCallback((key: string, fallback: string): string => {
        try {
            const locManager = GetLocalizationManager();
            if (locManager && typeof locManager.getValue === 'function') {
                const fromLoc = locManager.getValue(key, false);

                if (typeof fromLoc === 'string' && fromLoc.length && fromLoc !== key) return fromLoc;
            }
        } catch {
            // Localization not ready: the next source is tried.
        }

        // A loading text the external texts don't have yet may come from the config; it is optional there.
        try {
            const fromConfig = GetConfiguration().definitions.has(key) ? GetConfiguration().getValue<string>(key, '') : '';
            if (typeof fromConfig === 'string' && fromConfig.length) return fromConfig;
        } catch {
            // Configuration not ready: the caller's fallback is used.
        }

        return fallback;
    }, []);
    const bumpProgress = useCallback((value: number, task?: string) => {
        setLoadingProgress((prev) => Math.max(value, prev));
        if (task !== undefined) setLoadingTask(task);
    }, []);
    // Each boot step runs once and is shared; a step that failed is dropped, so the next login retries it.
    const [runBootStep] = useState(createBootSteps);
    // The latest prepare() run; an older run that a new login replaced ends without touching the UI.
    const prepareRunRef = useRef(0);
    // Settles when the base texts are in: furnidata writes its names over them, so session data waits for it.
    const localizationReadyRef = useRef<{ promise: Promise<void>; resolve: () => void }>(null);
    const bootstrapDoneRef = useRef(false);
    const lastPrepareTriggerRef = useRef<number | null>(null);
    const tickersStartedRef = useRef(false);
    const heartbeatIntervalRef = useRef<number>(null);
    const rememberRotateIntervalRef = useRef<number>(null);
    const previousConnectionPhaseRef = useRef(connectionState.phase);

    const clearStoredCredentials = useCallback(() => {
        ClearStoredChatHistory();
        ClearRememberLogin();
        clearAccessToken();
        try {
            delete (window as Window & { OctaneConfig?: Record<string, unknown> }).OctaneConfig?.['sso.ticket'];
        } catch {
            // Nothing to delete when the global is frozen or missing.
        }
        try {
            GetConfiguration().setValue('sso.ticket', '');
        } catch {
            // Configuration not ready: there is no ticket to clear.
        }
        try {
            const url = new URL(window.location.href);

            if (url.searchParams.has('sso')) {
                url.searchParams.delete('sso');
                window.history.replaceState({}, '', url.toString());
            }
        } catch {
            // The address bar keeps the parameter when history cannot be rewritten.
        }
    }, []);

    // The heartbeat and the token renewal belong to a live session: on the session expired screen they kept firing
    // every ten seconds and every minute until the page was closed.
    const stopSessionTimers = useCallback(() => {
        if (heartbeatIntervalRef.current !== null) window.clearInterval(heartbeatIntervalRef.current);
        if (rememberRotateIntervalRef.current !== null) window.clearInterval(rememberRotateIntervalRef.current);
        heartbeatIntervalRef.current = null;
        rememberRotateIntervalRef.current = null;
    }, []);

    const showSessionExpired = useCallback(() => {
        OctaneLogger.log('[App] showSessionExpired — diagnostic shown (mid-game close)');
        stopSessionTimers();
        clearStoredCredentials();

        const baseUrl = `${window.location.origin}/`;
        setHomeUrl(baseUrl);
        setErrorMessage(
            localizeWithFallback('octane.app.your_session_has_expired_please_log', 'Your session has expired.\nPlease log in again to enter the hotel.')
        );
        setIsReady(false);
        setShowLogin(false);
        setIsEnteringHotel(false);
    }, [clearStoredCredentials, stopSessionTimers]);

    const fallbackToLogin = useCallback(() => {
        const rawLoginEnabled = GetConfiguration().getValue<unknown>('login.screen.enabled', false);
        const loginScreenEnabled = rawLoginEnabled === true || rawLoginEnabled === 'true' || rawLoginEnabled === 1;

        if (!loginScreenEnabled) {
            OctaneLogger.log('[App] fallbackToLogin — login.screen.enabled=false, redirecting to home instead');
            showSessionExpired();
            return;
        }
        OctaneLogger.log('[App] fallbackToLogin — surfacing login form, credentials cleared');
        stopSessionTimers();
        clearStoredCredentials();
        setHomeUrl('');
        setErrorMessage('');
        setIsReady(false);
        setShowLogin(true);
        setIsEnteringHotel(false);
    }, [clearStoredCredentials, showSessionExpired, stopSessionTimers]);

    const applySsoTicket = useCallback((ssoTicket: string) => {
        if (!ssoTicket) return;
        ClearStoredChatHistory();
        window.OctaneConfig['sso.ticket'] = ssoTicket;
        GetConfiguration().setValue('sso.ticket', ssoTicket);
        void exchangeSsoTicketForAccessToken(ssoTicket);
    }, []);

    useEffect(() => {
        const ssoTicket = window.OctaneConfig?.['sso.ticket'];

        if (typeof ssoTicket === 'string' && ssoTicket.length && !isLivecamTicket(ssoTicket)) void exchangeSsoTicketForAccessToken(ssoTicket);
    }, []);

    const handleAuthenticated = useCallback(
        (ssoTicket: string) => {
            if (!ssoTicket) return;
            applySsoTicket(ssoTicket);
            setIsEnteringHotel(true);
            setErrorMessage('');
            setPrepareTrigger((prev) => prev + 1);
        },
        [applySsoTicket]
    );

    const tryRememberLoginUnlocked = useCallback(async (): Promise<string> => {
        const remembered = GetRememberLogin();

        OctaneLogger.log('[App] tryRememberLogin start', {
            hasRemembered: !!remembered,
            hasToken: !!remembered?.token?.length
        });

        if (!isRememberedLogin(remembered)) {
            if (remembered) ClearRememberLogin();
            OctaneLogger.log('[App] tryRememberLogin → no token, returning empty');
            return '';
        }

        try {
            const rawEndpoint = GetConfiguration().getValue<string>('login.remember.endpoint', '${api.url}/api/auth/remember');
            const endpoint = GetConfiguration().interpolate(rawEndpoint);
            const response = await fetch(endpoint, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'OctaneRememberLogin'
                },
                body: JSON.stringify(rememberRequestBody(remembered))
            });

            let payload: Record<string, unknown> = {};
            try {
                payload = await response.json();
            } catch {
                // A body that is not JSON leaves the payload empty.
            }

            const ssoTicket = typeof payload.ssoTicket === 'string' ? payload.ssoTicket : typeof payload.sso === 'string' ? payload.sso : '';

            OctaneLogger.log('[App] tryRememberLogin → remember endpoint replied', {
                status: response.status,
                ok: response.ok,
                gotSsoTicket: !!ssoTicket
            });

            if (response.ok && ssoTicket) {
                persistAccessTokenFromPayload(payload, ssoTicket);
                StoreRememberLoginFromPayload(
                    payload,
                    typeof payload.username === 'string' ? payload.username : remembered.username,
                    remembered.cookie === true
                );
                return ssoTicket;
            }

            // Only a refusal of the token forgets it: an emulator restarting or a dropped connection used to cost the
            // player the remembered login.
            if (isRememberRejection(response.status)) {
                ClearRememberLoginIfStill(remembered.token);
                OctaneLogger.log('[App] tryRememberLogin → token refused, cleared remember');
            }
        } catch (error) {
            console.warn('[App] tryRememberLogin → fetch threw', error);
        }

        return '';
    }, []);

    // Remember and refresh rotate one shared token: every tab takes the same lock and reads the token inside it.
    const tryRememberLogin = useCallback(() => withRememberLock(tryRememberLoginUnlocked), [tryRememberLoginUnlocked]);

    const rotateRememberLoginUnlocked = useCallback(async (): Promise<void> => {
        const remembered = GetRememberLogin();

        if (!isRememberedLogin(remembered)) return;

        try {
            const rawEndpoint = GetConfiguration().getValue<string>('login.refresh.endpoint', '${api.url}/api/auth/refresh');
            const endpoint = GetConfiguration().interpolate(rawEndpoint);
            const response = await fetch(endpoint, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'OctaneRememberRotate'
                },
                body: JSON.stringify(rememberRequestBody(remembered))
            });

            let payload: Record<string, unknown> = {};
            try {
                payload = await response.json();
            } catch {
                // A body that is not JSON leaves the payload empty.
            }

            if (response.ok) {
                persistAccessTokenFromPayload(payload);
                StoreRememberLoginFromPayload(payload, remembered.username, remembered.cookie === true);
                return;
            }

            if (isRememberRejection(response.status)) ClearRememberLoginIfStill(remembered.token);
        } catch (error) {
            OctaneLogger.error('[LoginScreen] Remember rotation failed', error);
        }
    }, []);

    const rotateRememberLogin = useCallback(() => withRememberLock(rotateRememberLoginUnlocked), [rotateRememberLoginUnlocked]);

    useEffect(() => {
        const previousPhase = previousConnectionPhaseRef.current;
        const currentPhase = connectionState.phase;
        previousConnectionPhaseRef.current = currentPhase;

        // The livecam shows its own "stopped" card: a viewer has no login to forget or to ask for again.
        if (livecamMode) return;

        const action = getConnectionFailureAction(previousPhase, currentPhase, isReady, connectionState.disconnectReason);

        if (action === 'kicked') {
            // ReconnectView shows the reason over the hotel; only a ban forgets the stored login.
            if (shouldClearLoginAfterDisconnect(connectionState.disconnectReason)) clearStoredCredentials();
            // A logout (from another tab or the website) ends this account's session here too: its chat history goes.
            else if (getDisconnectReasonKey(connectionState.disconnectReason) === 'logged_out') ClearStoredChatHistory();
        } else if (action === 'login') {
            console.warn('[App] Connection failed before authentication completed — falling back to login');
            fallbackToLogin();
        } else if (action === 'expired') {
            showSessionExpired();
        }
    }, [connectionState.phase, connectionState.disconnectReason, clearStoredCredentials, fallbackToLogin, isReady, livecamMode, showSessionExpired]);

    useEffect(() => {
        if (typeof BroadcastChannel === 'undefined') return;

        // A hotel website (or another client tab, through the purse logout) posts { type: 'logged-out' } here when the account logs out,
        // so this tab forgets the account's chat history.
        const channel = new BroadcastChannel(HOTEL_SESSION_CHANNEL);

        channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
            if (event.data?.type === HOTEL_SESSION_LOGGED_OUT) ClearStoredChatHistory();
        };

        return () => channel.close();
    }, []);

    useMessageEvent<LoadGameUrlEvent>(LoadGameUrlEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        LegacyExternalInterface.callGame('showGame', parser.url);
    });

    const startRenderer = useCallback(
        (width: number, height: number): Promise<any> =>
            runBootStep('renderer', () => {
                const rawUseBackBuffer = window.OctaneConfig?.['renderer.useBackBuffer'];
                const useBackBuffer = rawUseBackBuffer === undefined ? true : rawUseBackBuffer === true || rawUseBackBuffer === 'true';

                return PrepareRenderer({
                    width: Math.floor(width),
                    height: Math.floor(height),
                    resolution: getRoomRenderResolution(),
                    autoDensity: true,
                    backgroundAlpha: 0,
                    preference: 'webgl',
                    eventMode: 'none',
                    failIfMajorPerformanceCaveat: false,
                    roundPixels: true,
                    useBackBuffer
                });
            }),
        [runBootStep]
    );

    const getLocalizationReady = useCallback(() => {
        if (!localizationReadyRef.current) {
            let resolve: () => void = null;
            const promise = new Promise<void>((done) => (resolve = done));

            localizationReadyRef.current = { promise, resolve };
        }

        return localizationReadyRef.current;
    }, []);

    const startWarmup = useCallback(
        (width: number, height: number) => {
            return runBootStep('warmup', async () => {
                await GetConfiguration().init();
                bumpProgress(25, taskLabel('loader.waiting', localizeWithFallback('octane.app.loading_content', 'Loading content...')));

                // 0 = the display's refresh rate. A cap (the old 24 default) makes
                // Pixi skip whole animation frames: on a 60 Hz display it ticks at an
                // alternating 33/50 ms, so walking judders and the 24 Hz visual
                // clock (system.fps.animation) is sampled unevenly. Animation cadence
                // is time based, so a higher tick rate does not speed anything up.
                GetTicker().maxFPS = GetConfiguration().getValue<number>('system.fps.max', 0);
                OctaneLogger.LOG_DEBUG = GetConfiguration().getValue<boolean>('system.log.debug', true);
                OctaneLogger.LOG_WARN = GetConfiguration().getValue<boolean>('system.log.warn', false);
                OctaneLogger.LOG_ERROR = GetConfiguration().getValue<boolean>('system.log.error', false);
                OctaneLogger.LOG_EVENTS = GetConfiguration().getValue<boolean>('system.log.events', false);
                OctaneLogger.LOG_PACKETS = GetConfiguration().getValue<boolean>('system.log.packets', false);

                startRenderer(width, height).catch((error) => OctaneLogger.error('[LoginScreen] Renderer warmup failed', error));

                // The room libraries shipped with the renderer need neither the session data nor the room engine, so
                // they load alongside the downloads below; the room engine step later waits for the same load.
                // It logs a library that fails and never rejects.
                void GetRoomContentLoader().preloadMandatoryLibraries();

                const interpolate = (value: string) => GetConfiguration().interpolate(value);
                const assetUrls = asStringArray(GetConfiguration().getValue<unknown>('preload.assets.urls')).map(interpolate);
                const loginImages = (GetConfiguration().getValue<Record<string, unknown>>('loginview', {})?.images as Record<string, string>) ?? {};
                const loginImageUrls = [
                    loginImages.background,
                    loginImages.sun,
                    loginImages.drape,
                    loginImages.left,
                    loginImages['right.repeat'],
                    loginImages.right
                ]
                    .filter(Boolean)
                    .map(interpolate);

                loginImageUrls.forEach(preloadImage);

                const warmupTasks: { promise: Promise<any>; label: string }[] = [
                    {
                        promise: runBootStep('assets', () => GetAssetManager().downloadAssets(assetUrls)),
                        label: taskLabel('loading.task.assets', localizeWithFallback('octane.app.loading_game_assets', 'Loading game assets...'))
                    },
                    {
                        promise: runBootStep('localization', () =>
                            GetLocalizationManager()
                                .init()
                                .then(() => getLocalizationReady().resolve())
                        ),
                        label: taskLabel('loading.task.localization', localizeWithFallback('octane.app.loading_translations', 'Loading translations...'))
                    },
                    {
                        promise: runBootStep('avatars', () => GetAvatarRenderManager().init()),
                        label: taskLabel('loading.task.avatar', localizeWithFallback('octane.app.loading_wardrobe', 'Loading wardrobe...'))
                    },
                    {
                        promise: runBootStep('sounds', () => GetSoundManager().init()),
                        label: taskLabel('loading.task.sounds', localizeWithFallback('octane.app.loading_sounds', 'Loading sounds...'))
                    }
                ];
                let warmupDone = 0;
                const warmupStart = 25;
                const warmupSpan = 45;
                await Promise.all(
                    warmupTasks.map((t) =>
                        t.promise.then((value) => {
                            warmupDone++;
                            bumpProgress(warmupStart + Math.round((warmupSpan * warmupDone) / warmupTasks.length), t.label);
                            return value;
                        })
                    )
                );
            });
        },
        [runBootStep, startRenderer, bumpProgress, taskLabel, getLocalizationReady]
    );

    useEffect(() => {
        syncViewportCssVars();

        const handleViewportResize = () => syncViewportCssVars();
        const viewport = window.visualViewport;

        window.addEventListener('resize', handleViewportResize);
        viewport?.addEventListener('resize', handleViewportResize);
        viewport?.addEventListener('scroll', handleViewportResize);

        return () => {
            window.removeEventListener('resize', handleViewportResize);
            viewport?.removeEventListener('resize', handleViewportResize);
            viewport?.removeEventListener('scroll', handleViewportResize);
        };
    }, []);

    const onSessionExpired = useEffectEvent(() => showSessionExpired());
    const onInitFailure = useEffectEvent(() => fallbackToLogin());

    useEffect(() => {
        const prepare = async (width: number, height: number) => {
            const run = ++prepareRunRef.current;

            OctaneLogger.log('[App] prepare() start', {
                hasOctaneConfig: !!window.OctaneConfig,
                ssoTicketInConfig: !!window.OctaneConfig?.['sso.ticket'],
                hasRememberLocal: !!GetRememberLogin(),
                hasUrlSso: !!new URLSearchParams(window.location.search).get('sso')
            });

            const bootLabel = taskLabel('loader', 'Booting...');
            setLoadingProgress(0);
            setLoadingTask(bootLabel);
            bumpProgress(5, bootLabel);

            try {
                if (!window.OctaneConfig) throw new Error('OctaneConfig is not defined!');

                let ssoTicket = window.OctaneConfig['sso.ticket'];
                if (ssoTicket) GetConfiguration().setValue('sso.ticket', ssoTicket);

                bumpProgress(10, taskLabel('loading.task.session', localizeWithFallback('octane.app.verifying_session', 'Verifying session...')));

                if (!ssoTicket || ssoTicket === '') {
                    let configInitError: unknown = null;
                    try {
                        await GetConfiguration().init();
                    } catch (e) {
                        configInitError = e;
                    }

                    const rawLoginEnabled = GetConfiguration().getValue<unknown>('login.screen.enabled', false);
                    const loginScreenEnabled = rawLoginEnabled === true || rawLoginEnabled === 'true' || rawLoginEnabled === 1;

                    OctaneLogger.log('[App] no SSO path — login gate', {
                        configInitError: configInitError ? String((configInitError as Error)?.message ?? configInitError) : null,
                        rawLoginEnabled,
                        rawLoginEnabledType: typeof rawLoginEnabled,
                        loginScreenEnabled
                    });

                    if (configInitError) {
                        OctaneLogger.error('[LoginScreen] Failed to load the configuration files — cannot resolve login.screen.enabled', configInitError);
                    }

                    if (loginScreenEnabled) {
                        // A password reset link asks for the new password on the login screen, also in a browser that
                        // would otherwise sign in by itself.
                        const rememberedSsoTicket = getPendingPasswordResetToken() ? null : await tryRememberLogin();

                        if (rememberedSsoTicket) {
                            ssoTicket = rememberedSsoTicket;
                            applySsoTicket(rememberedSsoTicket);
                            setShowLogin(false);
                        } else {
                            setIsReady(false);
                            setShowLogin(true);
                            startWarmup(width, height).catch((error) => OctaneLogger.error('[LoginScreen] Warmup failed', error));
                            return;
                        }
                    } else {
                        if (configInitError) {
                            setHomeUrl(`${window.location.origin}/`);
                            setErrorMessage(`Unable to load the configuration files.\n${String((configInitError as Error)?.message ?? configInitError)}`);
                            setIsReady(false);
                            setShowLogin(false);
                            setIsEnteringHotel(false);
                            return;
                        }

                        onSessionExpired();
                        return;
                    }
                }

                // Log in while the hotel loads. Messages after the login stay held by the connection
                // until MainView has mounted and calls ready(), so no handler misses its packets.
                // A login that failed is replaced by this one; finished boot steps are kept.
                ListenForHotelSettings();
                const connected = GetCommunication().init();

                connected.catch(() => undefined);

                await startRenderer(width, height);
                bumpProgress(20, taskLabel('loading.task.renderer', localizeWithFallback('octane.app.initializing_renderer', 'Initializing renderer...')));

                const sessionData = runBootStep('session-data', async () => {
                    await getLocalizationReady().promise;
                    await GetSessionDataManager().init();
                });

                sessionData.catch(() => undefined);

                await startWarmup(width, height);
                bumpProgress(70, taskLabel('loading.task.startsession', localizeWithFallback('octane.app.starting_session', 'Starting session...')));
                await sessionData;
                bumpProgress(78, taskLabel('loading.task.userdata', localizeWithFallback('octane.app.loading_user_data', 'Loading user data...')));
                await runBootStep('room-sessions', () => GetRoomSessionManager().init());
                bumpProgress(85, taskLabel('loading.task.rooms', localizeWithFallback('octane.app.loading_rooms', 'Loading rooms...')));
                await runBootStep('room-engine', () => GetRoomEngine().init());
                bumpProgress(92, taskLabel('loading.task.engine', localizeWithFallback('octane.app.loading_graphics_engine', 'Loading graphics engine...')));
                await connected;
                bumpProgress(98, taskLabel('generic.reconnecting', localizeWithFallback('octane.app.connecting_to_server', 'Connecting to server...')));

                if (run !== prepareRunRef.current) return;

                const renderer = await startRenderer(width, height);

                // No heartbeat and no token renewal for the livecam: a viewer is nobody's session.
                if (!livecamMode) {
                    if (!bootstrapDoneRef.current) {
                        bootstrapDoneRef.current = true;
                        if (LegacyExternalInterface.available) LegacyExternalInterface.call('legacyTrack', 'authentication', 'authok', []);
                        HabboWebTools.sendHeartBeat();
                    }

                    if (heartbeatIntervalRef.current !== null) window.clearInterval(heartbeatIntervalRef.current);
                    heartbeatIntervalRef.current = window.setInterval(() => HabboWebTools.sendHeartBeat(), 10000);

                    if (rememberRotateIntervalRef.current !== null) window.clearInterval(rememberRotateIntervalRef.current);

                    const rotateMinutes = Math.max(1, Number(GetConfiguration().getValue<unknown>('login.remember.rotate.interval.minutes', 15)) || 15);
                    if (isRememberedLogin(GetRememberLogin()))
                        rememberRotateIntervalRef.current = window.setInterval(() => rotateRememberLogin(), rotateMinutes * 60 * 1000);
                    // Without a remembered login the access token is renewed from the session before it expires.
                    else rememberRotateIntervalRef.current = window.setInterval(() => void renewAccessTokenIfDue(), 60 * 1000);
                }

                if (!tickersStartedRef.current) {
                    tickersStartedRef.current = true;
                    GetTicker().add((ticker) => GetRoomEngine().update(ticker));
                    // The room engine above updates every frame; only the drawing is skipped (handheldRoomRendering.ts).
                    const drawGate = new RoomDrawGate(readHandheldRoomMaxFps());
                    GetTicker().add((ticker) => {
                        const stage = GetStage();

                        if (
                            drawGate.shouldDraw({
                                now: ticker.lastTime,
                                handheld: isHandheldActive(),
                                covered: isRoomCovered(),
                                stageEmpty: stage.children.length === 0
                            })
                        )
                            renderer.render(stage);
                    });
                    GetTicker().add(() => GetTexturePool().run());
                }

                bumpProgress(100, taskLabel('onboarding.button.ready', 'Ready!'));
                setIsReady(true);
                setShowLogin(false);
                setIsEnteringHotel(false);
            } catch (err) {
                // A newer login replaced this run (and its connection attempt): that one owns the screen now.
                if (run !== prepareRunRef.current) return;

                if (livecamMode) {
                    OctaneLogger.error('[App] The livecam could not start', err);
                    setErrorMessage(localizeWithFallback('octane.livecam.failed', 'The livecam could not start. Reload the page to try again.'));
                    return;
                }

                OctaneLogger.error('[App] Initialization failed — falling back to login', err);
                onInitFailure();
            }
        };

        if (lastPrepareTriggerRef.current === prepareTrigger) return;
        lastPrepareTriggerRef.current = prepareTrigger;

        const { width, height } = getViewportDimensions();

        void prepare(width, height);

        return () => {
            if (heartbeatIntervalRef.current !== null) window.clearInterval(heartbeatIntervalRef.current);
            if (rememberRotateIntervalRef.current !== null) window.clearInterval(rememberRotateIntervalRef.current);
        };
    }, [
        prepareTrigger,
        runBootStep,
        startWarmup,
        startRenderer,
        getLocalizationReady,
        tryRememberLogin,
        applySsoTicket,
        rotateRememberLogin,
        bumpProgress,
        taskLabel,
        livecamMode
    ]);

    return (
        <Base fit overflow="hidden" className={`octane-app-root ${!(devicePixelRatio % 1) ? 'image-rendering-pixelated' : ''}`}>
            {!isReady && !showLogin && (
                <LoadingView isError={errorMessage.length > 0} message={errorMessage} homeUrl={homeUrl} progress={loadingProgress} currentTask={loadingTask} />
            )}
            {!isReady && showLogin && <LoginView onAuthenticated={handleAuthenticated} isEntering={isEnteringHotel} />}
            {isReady && (
                <SharedHookRegistry fallback={<LoadingView message={localizeWithFallback('octane.common.loading', 'Loading…')} />}>
                    {livecamMode ? (
                        <LivecamView />
                    ) : (
                        <>
                            <MainView />
                            <ReconnectView />
                        </>
                    )}
                </SharedHookRegistry>
            )}
            {/* biome-ignore lint/correctness/useUniqueElementIds: the one mount point draggable windows look up by id */}
            <Base id="draggable-windows-container" />
        </Base>
    );
};
