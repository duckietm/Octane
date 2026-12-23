import { type FC, useActionState, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import {
    ClearRememberLogin,
    clearPendingPasswordResetToken,
    GetConfigurationValue,
    GetOptionalConfigurationValue,
    GetRememberLogin,
    getPendingPasswordResetToken,
    isDeadPasswordResetLink,
    isRememberCookieMode,
    localizeServerMessage,
    persistAccessTokenFromPayload,
    StoreRememberLoginFromPayload
} from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { Checkbox } from '../../common/Checkbox';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Select } from '../../common/Select';
import { applyTextTranslationLocale } from '../../hooks/translation/useTranslation';
import { ForgotDialog } from './components/ForgotDialog';
import { LoginWidgetSlot } from './components/LoginWidgetSlot';
import { NewsWindow } from './components/NewsWindow';
import { RegisterDialog } from './components/RegisterDialog';
import { ResetDialog } from './components/ResetDialog';
import { useDraggableLoginWindow } from './hooks/useDraggableLoginWindow';
import { TurnstileWidget } from './TurnstileWidget';
import { t, tOrServer } from './utils/i18n';
import { LOCK_DURATION_MS, LOCK_WINDOW_MS, MAX_ATTEMPTS, readLock, writeLock } from './utils/lockState';
import {
    applyLocaleSelection,
    type DialogMode,
    getDefaultLoginImages,
    getLoginLocales,
    interpolate,
    type LoginLocale,
    readCachedLocale,
    resolveAuthApiUrl
} from './utils/loginLocale';
import { clearRegistrationDraft } from './utils/registrationDraft';

const LoginSubmitButton: FC<{ isEntering: boolean; isLocked: boolean; loginPingingServer: boolean }> = ({ isEntering, isLocked, loginPingingServer }) => {
    const { pending } = useFormStatus();

    return (
        <NativeTextTree>
            <BaseButton type="submit" className="ok-button" disabled={pending || isEntering || isLocked}>
                {isEntering
                    ? t('nitro.login.entering', 'Entering…')
                    : pending || loginPingingServer
                      ? t('nitro.login.server.checking', 'Checking…')
                      : t('login.title', 'Log in')}
            </BaseButton>
        </NativeTextTree>
    );
};

export interface LoginViewProps {
    onAuthenticated: (ssoTicket: string) => void;
    isEntering?: boolean;
}

export const LoginView: FC<LoginViewProps> = ({ onAuthenticated, isEntering = false }) => {
    const uid = useId();
    // Opened from a password reset link: the new password is asked for straight away.
    const [mode, setMode] = useState<DialogMode>(() => (getPendingPasswordResetToken() ? 'reset' : 'login'));
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [maintenance, setMaintenance] = useState<{ enabled: boolean; message: string } | null>(null);
    const [serverTurnstile, setServerTurnstile] = useState<{ enabled: boolean; sitekey: string } | null>(null);
    const [info, setInfo] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [loginTurnstileToken, setLoginTurnstileToken] = useState('');
    const [loginTurnstileResetSignal, setLoginTurnstileResetSignal] = useState(0);
    const [loginServerReachable, setLoginServerReachable] = useState<boolean | null>(null);
    const [loginPingingServer, setLoginPingingServer] = useState(false);
    const [rememberMe, setRememberMe] = useState(() => !!GetRememberLogin());
    const [selectedLocale, setSelectedLocale] = useState<LoginLocale>(() => readCachedLocale());
    const [localeApplying, setLocaleApplying] = useState(false);
    const [localeError, setLocaleError] = useState('');
    const initialLocaleRef = useRef(selectedLocale);
    const [loginViewConfig, setLoginViewConfig] = useState<Record<string, unknown>>(() => GetConfigurationValue<Record<string, unknown>>('loginview', {}));
    const submitTimeRef = useRef(0);
    const preloadedLoginImagesRef = useRef<Set<string>>(new Set());

    const configuredLoginImages = useMemo<Record<string, string>>(() => (loginViewConfig?.images as Record<string, string>) ?? {}, [loginViewConfig]);
    const loginImages = useMemo<Record<string, string>>(() => ({ ...getDefaultLoginImages(), ...configuredLoginImages }), [configuredLoginImages]);

    const configuredLoginWidgets = useMemo<Record<string, unknown>>(() => (loginViewConfig?.widgets as Record<string, unknown>) ?? {}, [loginViewConfig]);

    const loginWidgetSlots = useMemo(() => {
        return Object.entries(configuredLoginWidgets)
            .filter(([key, value]) => key.startsWith('slot.') && key.endsWith('.widget') && typeof value === 'string' && value.length > 0)
            .map(([key, value]) => {
                const slotNum = key.match(/\d+/)?.[0] ?? '';
                const conf = (configuredLoginWidgets[`slot.${slotNum}.conf`] as Record<string, unknown>) ?? {};

                return { key, slotNum: Number(slotNum), type: value as string, conf };
            })
            .filter((slot) => slot.slotNum > 0)
            .sort((a, b) => a.slotNum - b.slotNum);
    }, [configuredLoginWidgets]);

    // getDefaultLoginImages() always sets background.colour; the AIR blue is only for a hotel that blanks it in loginview.images.
    const backgroundColor = loginImages['background.colour'] || '#6eadc8';
    // The flat login_* keys are the older names of loginview.images.
    const background = interpolate(loginImages.background || GetOptionalConfigurationValue<string>('login_background', ''));
    const sun = interpolate(loginImages.sun || GetOptionalConfigurationValue<string>('login_sun', ''));
    const drape = interpolate(loginImages.drape || GetOptionalConfigurationValue<string>('login_drape', ''));
    const left = interpolate(loginImages.left || GetOptionalConfigurationValue<string>('login_left', ''));
    const rightRepeat = interpolate(loginImages['right.repeat'] || GetOptionalConfigurationValue<string>('login_right.repeat', ''));
    const right = interpolate(loginImages.right || GetOptionalConfigurationValue<string>('login_right', ''));
    const widgetImageUrls = useMemo(
        () => loginWidgetSlots.map((slot) => (typeof slot.conf.image === 'string' ? interpolate(slot.conf.image) : '')).filter(Boolean),
        [loginWidgetSlots]
    );
    const loginImageUrls = useMemo(
        () => [background, sun, drape, left, rightRepeat, right, ...widgetImageUrls].filter(Boolean),
        [background, sun, drape, left, rightRepeat, right, widgetImageUrls]
    );
    const [loginImagesVersion, setLoginImagesVersion] = useState(0);
    const loginUrl = GetConfigurationValue<string>('login.endpoint', '/api/auth/login');
    const registerUrl = GetConfigurationValue<string>('login.register.endpoint', '/api/auth/register');
    const roomTemplatesUrl = GetConfigurationValue<string>('login.room_templates.endpoint', '/api/auth/room-templates');
    const forgotUrl = GetConfigurationValue<string>('login.forgot.endpoint', '/api/auth/forgot-password');
    const resetUrl = GetOptionalConfigurationValue<string>('login.reset.endpoint', '/api/auth/reset-password');
    const newsUrl = interpolate(GetConfigurationValue<string>('login.news.url', ''));
    const dragHint = t('nitro.login.window.drag_hint', 'Drag to move, double-click to reset');
    const languageWindowRef = useRef<HTMLDivElement>(null);
    const authWindowRef = useRef<HTMLDivElement>(null);
    const registerWindowRef = useRef<HTMLDivElement>(null);
    const languageWindow = useDraggableLoginWindow('language', languageWindowRef);
    const authWindow = useDraggableLoginWindow('auth', authWindowRef);
    const registerWindow = useDraggableLoginWindow('register', registerWindowRef);
    // What the server says about Turnstile wins over the hotel's configuration: it is the side that verifies.
    const turnstileSiteKey = serverTurnstile?.sitekey || GetConfigurationValue<string>('login.turnstile.sitekey', '');
    const rawTurnstileEnabled = serverTurnstile ? serverTurnstile.enabled : GetConfigurationValue<unknown>('login.turnstile.enabled', false);
    const turnstileEnabled =
        (rawTurnstileEnabled === true || rawTurnstileEnabled === 'true' || rawTurnstileEnabled === 1 || rawTurnstileEnabled === '1') && !!turnstileSiteKey;

    const resetLoginTurnstile = useCallback(() => {
        setLoginTurnstileToken('');
        setLoginTurnstileResetSignal((prev) => prev + 1);
    }, []);

    useEffect(() => {
        let cancelled = false;
        const locale = initialLocaleRef.current;

        setLocaleApplying(true);

        void applyTextTranslationLocale(locale.code)
            .catch(() => {
                if (!cancelled) setLocaleError('Unable to load this language pack.');
            })
            .finally(() => {
                if (!cancelled) setLocaleApplying(false);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const closeDialog = useCallback(() => setMode('login'), []);

    useEffect(() => {
        setError(null);
        if (mode === 'login') resetLoginTurnstile();
    }, [mode, resetLoginTurnstile]);

    useEffect(() => {
        let cancelled = false;

        const refreshLoginViewConfig = () => {
            if (cancelled) return;

            const nextConfig = GetConfigurationValue<Record<string, unknown>>('loginview', {});

            setLoginViewConfig((previousConfig) => {
                try {
                    return JSON.stringify(previousConfig) === JSON.stringify(nextConfig) ? previousConfig : nextConfig;
                } catch {
                    return nextConfig;
                }
            });
        };

        refreshLoginViewConfig();

        const timers = [50, 150, 300, 600, 1000, 2000].map((delay) => window.setTimeout(refreshLoginViewConfig, delay));

        return () => {
            cancelled = true;
            timers.forEach((timer) => {
                window.clearTimeout(timer);
            });
        };
    }, []);

    const changeLocaleSelection = useCallback(
        async (localeCode: string) => {
            const locale = getLoginLocales().find((candidate) => candidate.code === localeCode);

            if (!locale || localeApplying) return;

            const previousLocale = selectedLocale;

            setSelectedLocale(locale);
            setLocaleApplying(true);
            setLocaleError('');

            try {
                await applyTextTranslationLocale(locale.code);
                applyLocaleSelection(locale);
            } catch {
                setSelectedLocale(previousLocale);
                setLocaleError('Unable to load this language pack.');
            } finally {
                setLocaleApplying(false);
            }
        },
        [localeApplying, selectedLocale]
    );

    useEffect(() => {
        if (!loginImageUrls.length) return;

        let cancelled = false;
        let remaining = 0;

        loginImageUrls
            .filter((url) => {
                if (preloadedLoginImagesRef.current.has(url)) return false;

                preloadedLoginImagesRef.current.add(url);

                return true;
            })
            .forEach((url) => {
                remaining++;

                const image = new Image();

                image.onload = image.onerror = () => {
                    remaining--;

                    if (!cancelled && remaining <= 0) setLoginImagesVersion((version) => version + 1);
                };

                image.src = url;
            });

        return () => {
            cancelled = true;
        };
    }, [loginImageUrls]);

    useEffect(() => {
        if (!info) return;
        const timeout = window.setTimeout(() => setInfo(null), 8000);
        return () => window.clearTimeout(timeout);
    }, [info]);

    const lockState = readLock();
    const now = Date.now();
    const isLocked = lockState.lockedUntil > now;

    const recordFailure = useCallback(() => {
        const state = readLock();
        const currentNow = Date.now();

        if (currentNow - state.firstAt > LOCK_WINDOW_MS) {
            writeLock({ attempts: 1, firstAt: currentNow, lockedUntil: 0 });
            return;
        }

        const attempts = state.attempts + 1;
        const lockedUntil = attempts >= MAX_ATTEMPTS ? currentNow + LOCK_DURATION_MS : 0;
        writeLock({ attempts, firstAt: state.firstAt || currentNow, lockedUntil });
    }, []);

    const clearLock = useCallback(() => {
        writeLock({ attempts: 0, firstAt: 0, lockedUntil: 0 });
    }, []);

    const postJson = useCallback(async (url: string, body: Record<string, unknown>) => {
        const response = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-Requested-With': 'OctaneLoginView'
            },
            body: JSON.stringify(body)
        });

        let payload: Record<string, unknown> = {};
        try {
            payload = await response.json();
        } catch {
            // A body that is not JSON leaves the payload empty.
        }

        return { ok: response.ok, status: response.status, payload };
    }, []);

    const healthUrl = GetConfigurationValue<string>('login.health.endpoint', '');
    const healthMethodRaw = GetConfigurationValue<string>('login.health.method', 'GET');
    const healthMethod = (healthMethodRaw || 'GET').toUpperCase();
    const checkServerReachable = useCallback(async (): Promise<boolean> => {
        if (!healthUrl) return true;
        try {
            const controller = new AbortController();
            const timer = window.setTimeout(() => controller.abort(), 5000);
            try {
                const response = await fetch(healthUrl, { method: healthMethod, credentials: 'omit', signal: controller.signal });
                if (response.status === 403) return false;
                if (response.status >= 500) return false;
                return true;
            } finally {
                window.clearTimeout(timer);
            }
        } catch {
            return false;
        }
    }, [healthUrl, healthMethod]);

    useEffect(() => {
        const address = resolveAuthApiUrl('login.maintenance.endpoint', '/api/maintenance', loginUrl);

        if (!address) return;

        const { url, source } = address;

        const controller = new AbortController();
        const reportProbeFailure = (detail: string) => {
            if (!import.meta.env.DEV) return;

            const raw = (key: string) => JSON.stringify(GetOptionalConfigurationValue<unknown>(key, undefined));

            console.warn(
                `[LoginView] maintenance probe ${url} (${source}) failed: ${detail}\n` +
                    `  config.urls=${raw('config.urls')}\n` +
                    `  login.maintenance.endpoint=${raw('login.maintenance.endpoint')} login.endpoint=${raw('login.endpoint')} api.url=${raw('api.url')}`
            );
        };

        void (async () => {
            try {
                const response = await fetch(url, { credentials: 'omit', signal: controller.signal });

                if (!response.ok) {
                    reportProbeFailure(`HTTP ${response.status}`);

                    return;
                }

                const payload = (await response.json()) as { enabled?: unknown; message?: unknown };

                if (controller.signal.aborted) return;

                setMaintenance({
                    enabled: payload.enabled === true,
                    message: typeof payload.message === 'string' ? payload.message : ''
                });
            } catch (error) {
                if (!controller.signal.aborted) reportProbeFailure(String((error as Error)?.message ?? error));
            }
        })();

        return () => controller.abort();
    }, [loginUrl]);

    // The login page's public settings (GET /api/public-settings); a server without the route keeps the configuration.
    useEffect(() => {
        const address = resolveAuthApiUrl('login.public_settings.endpoint', '/api/public-settings', loginUrl);

        if (!address) return;

        const controller = new AbortController();

        void (async () => {
            try {
                const response = await fetch(address.url, { credentials: 'omit', signal: controller.signal });

                if (!response.ok) return;

                const payload = (await response.json()) as { turnstile?: { enabled?: unknown; sitekey?: unknown } };

                if (controller.signal.aborted || !payload?.turnstile) return;

                setServerTurnstile({
                    enabled: payload.turnstile.enabled === true,
                    sitekey: typeof payload.turnstile.sitekey === 'string' ? payload.turnstile.sitekey : ''
                });
            } catch {
                // The check is optional: without an answer the configured value stays.
            }
        })();

        return () => controller.abort();
    }, [loginUrl]);

    const pingLoginServer = useCallback(async () => {
        setLoginPingingServer(true);
        try {
            const ok = await checkServerReachable();
            setLoginServerReachable(ok);
            return ok;
        } finally {
            setLoginPingingServer(false);
        }
    }, [checkServerReachable]);

    const loginAction = useCallback(
        async (_prev: null, formData: FormData): Promise<null> => {
            if (isEntering) return null;

            const nowTs = Date.now();
            if (nowTs - submitTimeRef.current < 1000) return null;
            submitTimeRef.current = nowTs;

            const usernameInput = String(formData.get('username') || '').trim();
            const passwordInput = String(formData.get('password') || '');
            const rememberFlag = formData.get('remember') === 'on';

            const lockSnapshot = readLock();
            if (lockSnapshot.lockedUntil > nowTs) {
                const remaining = Math.ceil((lockSnapshot.lockedUntil - nowTs) / 1000);
                setError(t('nitro.login.error.too_many_attempts', 'Too many attempts. Try again in %seconds%s.', ['seconds'], [String(remaining)]));
                return null;
            }

            if (!usernameInput || !passwordInput) {
                setError(t('nitro.login.error.missing_credentials', 'Please enter both your Habbo name and password.'));
                return null;
            }

            if (turnstileEnabled && !loginTurnstileToken) {
                setError(t('nitro.login.error.turnstile', 'Please complete the security check.'));
                return null;
            }

            setError(null);

            try {
                const { ok, payload } = await postJson(loginUrl, {
                    username: usernameInput,
                    password: passwordInput,
                    remember: rememberFlag,
                    ...(rememberFlag && isRememberCookieMode() ? { rememberCookie: true } : {}),
                    turnstileToken: turnstileEnabled ? loginTurnstileToken : undefined
                });

                const ssoTicket = typeof payload.ssoTicket === 'string' ? payload.ssoTicket : typeof payload.sso === 'string' ? payload.sso : '';

                if (ok && ssoTicket) {
                    clearLock();
                    persistAccessTokenFromPayload(payload, ssoTicket);
                    if (rememberFlag)
                        StoreRememberLoginFromPayload(payload, typeof payload.username === 'string' ? payload.username : usernameInput, isRememberCookieMode());
                    else ClearRememberLogin();
                    onAuthenticated(ssoTicket);
                    return null;
                }

                if (payload.maintenance === true) {
                    const notice =
                        typeof payload.error === 'string'
                            ? payload.error
                            : t('nitro.login.maintenance.notice', 'The hotel is currently undergoing maintenance. Only staff can log in right now.');
                    setMaintenance({ enabled: true, message: notice });
                    setError(notice);
                    resetLoginTurnstile();
                    return null;
                }

                recordFailure();
                const message = localizeServerMessage(payload.error, t('nitro.login.error.invalid_credentials', 'Invalid Habbo name or password.'));
                setError(message);
                resetLoginTurnstile();
            } catch {
                recordFailure();
                setError(t('nitro.login.error.login_unreachable', 'Unable to reach the login service. Please try again.'));
                resetLoginTurnstile();
            }

            return null;
        },
        [isEntering, turnstileEnabled, loginTurnstileToken, loginUrl, postJson, clearLock, recordFailure, onAuthenticated, resetLoginTurnstile]
    );

    const [, submitLoginAction] = useActionState<null, FormData>(loginAction, null);

    const checkEmailUrl = GetConfigurationValue<string>('login.check-email.endpoint', '/api/auth/check-email');
    const checkUsernameUrl = GetConfigurationValue<string>('login.check-username.endpoint', '/api/auth/check-username');
    const interpretAvailability = useCallback((ok: boolean, status: number, payload: Record<string, unknown>): { available: boolean; error?: string } => {
        const isTrue = (v: unknown) => v === true || v === 'true' || v === 1 || v === '1';
        const isFalse = (v: unknown) => v === false || v === 'false' || v === 0 || v === '0';

        if (ok) {
            if (isTrue(payload.available) || isFalse(payload.exists) || isFalse(payload.taken) || isFalse(payload.inUse) || isFalse(payload.in_use))
                return { available: true };
            if (isFalse(payload.available) || isTrue(payload.exists) || isTrue(payload.taken) || isTrue(payload.inUse) || isTrue(payload.in_use))
                return { available: false, error: localizeServerMessage(payload.error) || undefined };
            return { available: true };
        }

        if (status === 404 || status === 405 || status === 501) return { available: true };
        if (status === 409) return { available: false, error: localizeServerMessage(payload.error) || undefined };

        return { available: true };
    }, []);

    const checkEmailAvailable = useCallback(
        async (email: string): Promise<{ available: boolean; error?: string }> => {
            try {
                const { ok, status, payload } = await postJson(checkEmailUrl, { email });
                const result = interpretAvailability(ok, status, payload);
                if (result.available) return { available: true };
                return { available: false, error: result.error || t('nitro.login.error.email_taken', 'This email is already in use.') };
            } catch {
                return { available: true };
            }
        },
        [checkEmailUrl, postJson, interpretAvailability]
    );

    const checkUsernameAvailable = useCallback(
        async (username: string): Promise<{ available: boolean; error?: string }> => {
            try {
                const { ok, status, payload } = await postJson(checkUsernameUrl, { username });
                const result = interpretAvailability(ok, status, payload);
                if (result.available) return { available: true };
                return { available: false, error: result.error || t('nitro.login.error.username_taken', 'This Habbo name is already taken.') };
            } catch {
                return { available: true };
            }
        },
        [checkUsernameUrl, postJson, interpretAvailability]
    );

    const handleRegisterSubmit = useCallback(
        async (
            body: { username: string; email: string; password: string; figure: string; gender: string; turnstileToken: string; templateId: number | null },
            onDialogReset: () => void
        ) => {
            if (turnstileEnabled && !body.turnstileToken) {
                setError(t('nitro.login.error.turnstile', 'Please complete the security check.'));
                return;
            }

            setError(null);
            setInfo(null);
            setSubmitting(true);

            try {
                const { ok, payload } = await postJson(registerUrl, {
                    username: body.username,
                    email: body.email,
                    password: body.password,
                    figure: body.figure,
                    gender: body.gender,
                    turnstileToken: turnstileEnabled ? body.turnstileToken : undefined,
                    templateId: body.templateId ?? undefined
                });

                if (ok) {
                    clearRegistrationDraft();
                    setInfo(
                        tOrServer(
                            'nitro.login.register.success',
                            payload.message,
                            'Welcome aboard, %username%! Your account is ready — log in below with the password you just chose.',
                            ['username'],
                            [body.username]
                        )
                    );
                    setMode('login');
                    setUsername(body.username);
                    setPassword('');
                    return;
                }

                setError(localizeServerMessage(payload.error, t('nitro.login.error.register_failed', 'Unable to create your account.')));
                onDialogReset();
            } catch {
                setError(t('nitro.login.error.register_unreachable', 'Unable to reach the registration service.'));
                onDialogReset();
            } finally {
                setSubmitting(false);
            }
        },
        [turnstileEnabled, registerUrl, postJson]
    );

    const handleForgotSubmit = useCallback(
        async (body: { email: string; turnstileToken: string }, onDialogReset: () => void) => {
            if (turnstileEnabled && !body.turnstileToken) {
                setError(t('nitro.login.error.turnstile', 'Please complete the security check.'));
                return;
            }

            setError(null);
            setInfo(null);
            setSubmitting(true);

            try {
                const { ok, payload } = await postJson(forgotUrl, {
                    email: body.email,
                    turnstileToken: turnstileEnabled ? body.turnstileToken : undefined
                });

                if (ok) {
                    setInfo(
                        tOrServer(
                            'nitro.login.forgot.success',
                            payload.message,
                            "Email sent! If an account matches that address you'll find a reset link in your inbox shortly (check spam if it doesn't show up within a minute)."
                        )
                    );
                    setMode('login');
                    return;
                }

                setError(localizeServerMessage(payload.error, t('nitro.login.error.forgot_failed', 'Unable to send a reset email right now.')));
                onDialogReset();
            } catch {
                setError(t('nitro.login.error.forgot_unreachable', 'Unable to reach the password reset service.'));
                onDialogReset();
            } finally {
                setSubmitting(false);
            }
        },
        [turnstileEnabled, forgotUrl, postJson]
    );

    // The second half of a reset: the token from the mail and the new password. The link works once: when the server
    // says the token is dead, it is dropped and the player is sent back to ask for a new mail; a refused password
    // keeps it, so the player can try another.
    const handleResetSubmit = useCallback(
        async (body: { newPassword: string; confirmPassword: string; turnstileToken: string }, onDialogReset: () => void) => {
            if (turnstileEnabled && !body.turnstileToken) {
                setError(t('nitro.login.error.turnstile', 'Please complete the security check.'));
                return;
            }

            const token = getPendingPasswordResetToken();

            if (!token) {
                setError(t('nitro.login.reset.invalid', 'This reset link is invalid or has expired. Request a new one.'));
                setMode('forgot');
                return;
            }

            setError(null);
            setInfo(null);
            setSubmitting(true);

            try {
                const { ok, payload } = await postJson(resetUrl, {
                    token,
                    newPassword: body.newPassword,
                    confirmPassword: body.confirmPassword,
                    turnstileToken: turnstileEnabled ? body.turnstileToken : undefined
                });

                if (ok) {
                    clearPendingPasswordResetToken();
                    setInfo(tOrServer('nitro.login.reset.success', payload.message, 'Your password has been changed. You can now log in with it.'));
                    setMode('login');
                    return;
                }

                if (isDeadPasswordResetLink(payload)) {
                    clearPendingPasswordResetToken();
                    setError(t('nitro.login.reset.invalid', 'This reset link is invalid or has expired. Request a new one.'));
                    setMode('forgot');
                    return;
                }

                setError(localizeServerMessage(payload.error, t('nitro.login.error.reset_failed', 'Unable to change your password right now.')));
                onDialogReset();
            } catch {
                setError(t('nitro.login.error.reset_unreachable', 'Unable to reach the password reset service.'));
                onDialogReset();
            } finally {
                setSubmitting(false);
            }
        },
        [turnstileEnabled, resetUrl, postJson]
    );

    return (
        <NativeTextTree>
            <div className="octane-login-view" style={backgroundColor ? { background: backgroundColor } : undefined}>
                {background ? <img className="login-background login-layer login-layer-img" src={background} alt="" draggable={false} /> : null}
                {sun ? <img className="login-sun login-layer login-layer-img" src={sun} alt="" draggable={false} /> : null}
                {drape ? <img className="login-drape login-layer login-layer-img" src={drape} alt="" draggable={false} /> : null}
                {left ? <img className="login-left login-layer login-layer-img" src={left} alt="" draggable={false} /> : null}
                {rightRepeat ? <div className="login-right-repeat login-layer" style={{ backgroundImage: `url(${rightRepeat})` }} /> : null}
                {right ? <img className="login-right login-layer login-layer-img" src={right} alt="" draggable={false} /> : null}
                <div className="login-image-preloader" aria-hidden="true" data-version={loginImagesVersion}>
                    {loginImageUrls.map((url) => (
                        <img key={url} src={url} decoding="async" loading="eager" alt="" />
                    ))}
                </div>

                {loginWidgetSlots.length > 0 && (
                    <div className="login-widgets">
                        {loginWidgetSlots.map((slot) => {
                            const image = typeof slot.conf.image === 'string' ? interpolate(slot.conf.image) : '';
                            const texts = typeof slot.conf.texts === 'string' ? slot.conf.texts : '';
                            const btnText = typeof slot.conf.btnText === 'string' ? slot.conf.btnText : '';
                            const btnLink = typeof slot.conf.btnLink === 'string' ? interpolate(slot.conf.btnLink) : '';
                            const title = typeof slot.conf.title === 'string' ? slot.conf.title : texts || slot.type;
                            const description = typeof slot.conf.description === 'string' ? slot.conf.description : '';

                            return (
                                <LoginWidgetSlot
                                    key={slot.key}
                                    slotKey={String(slot.key)}
                                    type={slot.type}
                                    image={image}
                                    title={title}
                                    description={description}
                                    buttonText={btnText}
                                    buttonLink={btnLink}
                                    dragHint={dragHint}
                                />
                            );
                        })}
                    </div>
                )}

                {newsUrl && <NewsWindow newsUrl={newsUrl} />}

                <div
                    className={`login-language-picker octane-card-shell${languageWindow.dragging ? ' is-dragging' : ''}`}
                    ref={languageWindowRef}
                    style={languageWindow.style}
                >
                    <div className="login-language-header octane-card-header-shell login-drag-handle" title={dragHint} {...languageWindow.handleProps}>
                        <label className="octane-card-title" htmlFor={`${uid}-login-language-select`}>
                            {localeApplying ? t('nitro.login.language.loading', 'Loading...') : t('nitro.login.language.title', 'Language')}
                        </label>
                    </div>
                    <div className="login-language-content octane-card-content-shell">
                        <div className="login-language-select-wrap">
                            <img src={selectedLocale.flag} alt="" draggable={false} />
                            <Select
                                id={`${uid}-login-language-select`}
                                className="form-select"
                                value={selectedLocale.code}
                                disabled={localeApplying}
                                aria-label={t('nitro.login.language.aria', 'Language selection')}
                                onChange={(event) => void changeLocaleSelection(event.target.value)}
                            >
                                {getLoginLocales().map((locale) => (
                                    <option key={locale.code} value={locale.code}>
                                        {locale.label}
                                    </option>
                                ))}
                            </Select>
                        </div>
                        {localeError.length > 0 && <div className="language-error">{localeError}</div>}
                    </div>
                </div>

                <div className="login-stack">
                    <div
                        className={`octane-login-card octane-card-shell login-auth-card${authWindow.dragging ? ' is-dragging' : ''}`}
                        ref={authWindowRef}
                        style={authWindow.style}
                    >
                        <div className="card-title octane-card-header-shell login-drag-handle" title={dragHint} {...authWindow.handleProps}>
                            <span className="octane-card-title">{t('nitro.login.card.title', "What's your Habbo called?")}</span>
                        </div>
                        <form className="card-body octane-card-content-shell" action={submitLoginAction} autoComplete="on">
                            <div className="field">
                                <label htmlFor={`${uid}-login-username`}>{t('login.username', 'Name of your Habbo')}</label>
                                <input
                                    id={`${uid}-login-username`}
                                    name="username"
                                    autoComplete="username"
                                    type="text"
                                    maxLength={32}
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor={`${uid}-login-password`}>{t('generic.password', 'Password')}</label>
                                <input
                                    id={`${uid}-login-password`}
                                    name="password"
                                    autoComplete="current-password"
                                    type="password"
                                    maxLength={128}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                            </div>
                            <label className="remember-row">
                                <Checkbox name="remember" checked={rememberMe} onCheckedChange={(nextChecked) => setRememberMe(nextChecked)} />
                                <span>{t('login.remember_me', 'Remember me')}</span>
                            </label>
                            {turnstileEnabled && mode === 'login' && (
                                <TurnstileWidget
                                    siteKey={turnstileSiteKey}
                                    size="compact"
                                    onToken={setLoginTurnstileToken}
                                    onExpire={() => setLoginTurnstileToken('')}
                                    onError={() => setLoginTurnstileToken('')}
                                    resetSignal={loginTurnstileResetSignal}
                                />
                            )}
                            {maintenance?.enabled && (
                                <div className="error-line maintenance-notice" role="status">
                                    <strong>{t('nitro.login.maintenance.title', 'Maintenance mode')}</strong>
                                    <span>
                                        {maintenance.message ||
                                            t(
                                                'nitro.login.maintenance.notice',
                                                'The hotel is currently undergoing maintenance. Only staff can log in right now.'
                                            )}
                                    </span>
                                </div>
                            )}
                            {loginServerReachable === false && (
                                <div className="error-line server-offline">
                                    {t('nitro.login.server.offline.short', "The gameserver isn't running right now. Please try again in a moment.")}
                                    <BaseButton type="button" className="retry-link" onClick={pingLoginServer} disabled={loginPingingServer}>
                                        {loginPingingServer ? t('nitro.login.server.checking', 'Checking…') : t('nitro.login.server.retry', 'Retry')}
                                    </BaseButton>
                                </div>
                            )}
                            {error && <div className="error-line">{error}</div>}
                            {info && <div className="info-line">{info}</div>}
                            <div className="submit-row">
                                <LoginSubmitButton isEntering={isEntering} isLocked={isLocked} loginPingingServer={loginPingingServer} />
                            </div>
                            <BaseButton className="forgot" onClick={() => setMode('forgot')}>
                                {t('login.forgot_password', 'Forgotten your password?')}
                            </BaseButton>
                        </form>
                    </div>

                    <div
                        className={`octane-login-card octane-card-shell login-register-card${registerWindow.dragging ? ' is-dragging' : ''}`}
                        ref={registerWindowRef}
                        style={registerWindow.style}
                    >
                        <div className="card-title octane-card-header-shell login-drag-handle" title={dragHint} {...registerWindow.handleProps}>
                            <span className="octane-card-title">{t('nitro.login.firsttime.title', 'First time here?')}</span>
                        </div>
                        <div className="card-body octane-card-content-shell register-card-body">
                            <span>{t('nitro.login.firsttime.text', "Don't have a Habbo yet?")}</span>
                            <BaseButton type="button" className="register-link" onClick={() => setMode('register')}>
                                {t('nitro.login.firsttime.link', 'You can create one here')}
                            </BaseButton>
                        </div>
                    </div>
                </div>

                {mode === 'register' && (
                    <RegisterDialog
                        onCancel={closeDialog}
                        onSubmit={handleRegisterSubmit}
                        onCheckEmail={checkEmailAvailable}
                        onCheckUsername={checkUsernameAvailable}
                        onCheckServer={checkServerReachable}
                        submitting={submitting}
                        error={error}
                        info={info}
                        turnstileEnabled={turnstileEnabled}
                        turnstileSiteKey={turnstileSiteKey}
                        roomTemplatesUrl={roomTemplatesUrl}
                    />
                )}

                {mode === 'reset' && (
                    <ResetDialog
                        onCancel={() => {
                            clearPendingPasswordResetToken();
                            closeDialog();
                        }}
                        onSubmit={handleResetSubmit}
                        submitting={submitting}
                        error={error}
                        info={info}
                        turnstileEnabled={turnstileEnabled}
                        turnstileSiteKey={turnstileSiteKey}
                    />
                )}

                {mode === 'forgot' && (
                    <ForgotDialog
                        onCancel={closeDialog}
                        onSubmit={handleForgotSubmit}
                        submitting={submitting}
                        error={error}
                        info={info}
                        turnstileEnabled={turnstileEnabled}
                        turnstileSiteKey={turnstileSiteKey}
                    />
                )}
            </div>
        </NativeTextTree>
    );
};
