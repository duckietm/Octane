import { GetConfiguration } from '@octane/renderer';
import { type FC, useActionState, useCallback, useEffect, useId, useMemo, useState } from 'react';
import { FaDice } from 'react-icons/fa';
import { GetConfigurationValue } from '../../../api';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Radio } from '../../../common/Radio';
import { Hint } from '../../../common/Tooltip';
import { configFileUrl } from '../../../secure-assets';
import { TurnstileWidget } from '../TurnstileWidget';
import { t } from '../utils/i18n';
import { clearRegistrationDraft, loadRegistrationDraft, saveRegistrationDraft } from '../utils/registrationDraft';
import type { DialogSharedProps } from './LoginDialogShared';
import { LoginModal } from './LoginModal';
import { RegistrationAvatarWardrobe } from './RegistrationAvatarWardrobe';

/** Registration: credentials, then the avatar (figure data, wardrobe, random look), then the first room. */

export interface RegisterDialogProps extends DialogSharedProps {
    onSubmit: (
        body: { username: string; email: string; password: string; figure: string; gender: string; turnstileToken: string; templateId: number | null },
        onDialogReset: () => void
    ) => Promise<void> | void;
    onCheckEmail: (email: string) => Promise<{ available: boolean; error?: string }>;
    onCheckUsername: (username: string) => Promise<{ available: boolean; error?: string }>;
    onCheckServer: () => Promise<boolean>;
    roomTemplatesUrl: string;
}

export type RegisterStep = 'credentials' | 'avatar' | 'room';

export interface RoomTemplate {
    templateId: number;
    title: string;
    description: string;
    thumbnail: string;
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type GenderKey = 'M' | 'F';

export const CORE_AVATAR_SET_TYPES = ['hr', 'hd', 'ch', 'lg', 'sh'];
export const AVATAR_SET_TYPES = ['hd', 'hr', 'ha', 'he', 'ea', 'fa', 'ch', 'cp', 'cc', 'ca', 'lg', 'sh', 'wa'];

export const FALLBACK_DEFAULTS: Record<GenderKey, Record<string, { partId: number; colors: number[] }>> = {
    M: {
        hr: { partId: 180, colors: [45] },
        hd: { partId: 180, colors: [1] },
        ch: { partId: 215, colors: [66] },
        lg: { partId: 270, colors: [82] },
        sh: { partId: 290, colors: [80] }
    },
    F: {
        hr: { partId: 515, colors: [45] },
        hd: { partId: 600, colors: [1] },
        ch: { partId: 660, colors: [100] },
        lg: { partId: 716, colors: [82] },
        sh: { partId: 725, colors: [61] }
    }
};

export interface FigureColor {
    id: number;
    hexCode: string;
    club: number;
    selectable: boolean;
}
export interface FigurePalette {
    id: number;
    colors: FigureColor[];
}
export interface FigureSet {
    id: number;
    gender: 'M' | 'F' | 'U';
    club: number;
    selectable: boolean;
    sellable?: boolean;
}
export interface FigureSetType {
    type: string;
    paletteId: number;
    sets: FigureSet[];
}
export interface FigureData {
    palettes: FigurePalette[];
    setTypes: FigureSetType[];
}

export interface PartSelection {
    partId: number;
    colors: number[];
}
export type FigureSelection = Record<string, PartSelection>;

export const buildFigureString = (selection: FigureSelection): string => {
    const seen = new Set<string>();
    const parts: string[] = [];
    const push = (setType: string) => {
        if (seen.has(setType)) return;
        seen.add(setType);
        const sel = selection[setType];
        if (!sel || sel.partId < 0) return;
        const tail = sel.colors?.length ? `-${sel.colors.join('-')}` : '';
        parts.push(`${setType}-${sel.partId}${tail}`);
    };
    for (const setType of AVATAR_SET_TYPES) push(setType);
    for (const setType of Object.keys(selection)) push(setType);
    return parts.join('.');
};

export const RegisterDialog: FC<RegisterDialogProps> = (props) => {
    const uid = useId();
    const { onCancel, onSubmit, onCheckEmail, onCheckUsername, onCheckServer, submitting, error, info, turnstileEnabled, turnstileSiteKey, roomTemplatesUrl } =
        props;

    const [savedDraft] = useState(loadRegistrationDraft);
    const [step, setStep] = useState<RegisterStep>('credentials');
    const [resumeStep, setResumeStep] = useState<RegisterStep | null>(() => {
        if (!savedDraft || savedDraft.step === 'credentials') return null;
        if (turnstileEnabled && savedDraft.step === 'room') return 'avatar';
        return savedDraft.step;
    });
    const [draftRestored, setDraftRestored] = useState(Boolean(savedDraft));
    const [email, setEmail] = useState(savedDraft?.email ?? '');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [username, setUsername] = useState(savedDraft?.username ?? '');
    const [gender, setGender] = useState<GenderKey>(savedDraft?.gender ?? 'F');
    const [selection, setSelection] = useState<FigureSelection>(() => ({ ...FALLBACK_DEFAULTS[savedDraft?.gender ?? 'F'], ...savedDraft?.selection }));
    const [localError, setLocalError] = useState<string | null>(null);
    const [prevStep, setPrevStep] = useState<RegisterStep>(step);
    const [turnstileToken, setTurnstileToken] = useState('');
    const [resetSignal, setResetSignal] = useState(0);
    const [roomTemplates, setRoomTemplates] = useState<RoomTemplate[] | null>(null);
    const [roomTemplatesError, setRoomTemplatesError] = useState<string | null>(null);
    const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(savedDraft?.selectedTemplateId ?? null);

    const persistedDraft = useMemo(
        () => ({
            step: resumeStep ?? step,
            email: email.trim(),
            username: username.trim(),
            gender,
            selection,
            selectedTemplateId
        }),
        [step, resumeStep, email, username, gender, selection, selectedTemplateId]
    );
    const hasMeaningfulDraft = Boolean(
        persistedDraft.email || persistedDraft.username || persistedDraft.step !== 'credentials' || persistedDraft.selectedTemplateId !== null
    );
    const persistDraft = useCallback(() => {
        if (!hasMeaningfulDraft) {
            clearRegistrationDraft();
            return;
        }

        saveRegistrationDraft(persistedDraft);
    }, [hasMeaningfulDraft, persistedDraft]);

    useEffect(() => {
        const timer = window.setTimeout(persistDraft, 150);

        return () => window.clearTimeout(timer);
    }, [persistDraft]);

    useEffect(() => {
        window.addEventListener('pagehide', persistDraft);
        return () => window.removeEventListener('pagehide', persistDraft);
    }, [persistDraft]);

    const closeAndSaveDraft = useCallback(() => {
        persistDraft();
        onCancel();
    }, [persistDraft, onCancel]);

    if (prevStep !== step) {
        setPrevStep(step);
        setLocalError(null);
    }
    const [serverReachable, setServerReachable] = useState<boolean | null>(null);
    const [pingingServer, setPingingServer] = useState(false);

    const pingServer = useCallback(async () => {
        setPingingServer(true);
        try {
            const ok = await onCheckServer();
            setServerReachable(ok);
            return ok;
        } finally {
            setPingingServer(false);
        }
    }, [onCheckServer]);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const ok = await onCheckServer();
            if (!cancelled) setServerReachable(ok);
        })();
        return () => {
            cancelled = true;
        };
    }, [onCheckServer]);

    const resetWidget = useCallback(() => {
        setTurnstileToken('');
        setResetSignal((prev) => prev + 1);
    }, []);

    const [figureData, setFigureData] = useState<FigureData | null>(null);
    const figureDataUrlRaw = GetConfigurationValue<string>('avatar.figuredata.url', '');
    const figureDataUrl = useMemo(() => {
        if (!figureDataUrlRaw) return '';
        try {
            return GetConfiguration().interpolate(figureDataUrlRaw);
        } catch {
            return figureDataUrlRaw;
        }
    }, [figureDataUrlRaw]);

    useEffect(() => {
        if (step !== 'avatar' || figureData || !figureDataUrl) return;
        let cancelled = false;
        fetch(figureDataUrl, { credentials: 'omit' })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
                if (!cancelled && json) setFigureData(json as FigureData);
            })
            .catch(() => {
                // No figure data: the avatar step stays on its defaults.
            });
        return () => {
            cancelled = true;
        };
    }, [step, figureData, figureDataUrl]);

    const partOptions = useMemo(() => {
        const result: Record<string, Record<GenderKey, number[]>> = {};
        if (!figureData) return result;
        for (const st of figureData.setTypes) {
            if (!AVATAR_SET_TYPES.includes(st.type)) continue;
            const forGender = (g: GenderKey) => [
                ...new Set(st.sets.filter((s) => s.selectable && s.club === 0 && !s.sellable && (s.gender === g || s.gender === 'U')).map((s) => s.id))
            ];
            result[st.type] = { M: forGender('M'), F: forGender('F') };
        }
        return result;
    }, [figureData]);

    const paletteOptions = useMemo(() => {
        const result: Record<string, { id: number; hex: string }[]> = {};
        if (!figureData) return result;
        for (const st of figureData.setTypes) {
            if (!AVATAR_SET_TYPES.includes(st.type)) continue;
            const palette = figureData.palettes.find((p) => p.id === st.paletteId);
            if (!palette) {
                result[st.type] = [];
                continue;
            }
            result[st.type] = palette.colors.filter((c) => c.selectable && c.club === 0).map((c) => ({ id: c.id, hex: `#${c.hexCode.toUpperCase()}` }));
        }
        return result;
    }, [figureData]);

    const [hotLooks, setHotLooks] = useState<{ gender: GenderKey; figure: string }[]>([]);
    const [hotLookIndex, setHotLookIndex] = useState(-1);

    useEffect(() => {
        if (step !== 'avatar' || hotLooks.length) return;
        let cancelled = false;
        fetch(configFileUrl('hotlooks.json', true), { credentials: 'omit' })
            .then((r) => (r.ok ? r.json() : null))
            .then((json: unknown) => {
                if (cancelled || !Array.isArray(json)) return;
                const parsed: { gender: GenderKey; figure: string }[] = [];
                for (const entry of json as Record<string, unknown>[]) {
                    const rawGender = typeof entry._gender === 'string' ? entry._gender.toUpperCase() : '';
                    const figure = typeof entry._figure === 'string' ? entry._figure : '';
                    if ((rawGender !== 'M' && rawGender !== 'F') || !figure) continue;
                    parsed.push({ gender: rawGender, figure });
                }
                if (parsed.length) setHotLooks(parsed);
            })
            .catch(() => {
                // No hot looks: the list stays empty.
            });
        return () => {
            cancelled = true;
        };
    }, [step, hotLooks.length]);

    const applyLook = useCallback((figure: string, lookGender: GenderKey) => {
        const next: FigureSelection = {};
        for (const setPart of figure.split('.')) {
            const bits = setPart.split('-');
            if (bits.length < 2) continue;
            const setType = bits[0];
            if (!AVATAR_SET_TYPES.includes(setType)) continue;
            const partId = parseInt(bits[1], 10);
            if (!setType || Number.isNaN(partId)) continue;
            const colors: number[] = [];
            for (let i = 2; i < bits.length; i++) {
                const c = parseInt(bits[i], 10);
                if (!Number.isNaN(c)) colors.push(c);
            }
            next[setType] = { partId, colors };
        }

        for (const setType of CORE_AVATAR_SET_TYPES) {
            if (!next[setType]) next[setType] = { ...FALLBACK_DEFAULTS[lookGender][setType] };
        }
        setGender(lookGender);
        setSelection(next);
    }, []);

    const cycleHotLook = useCallback(() => {
        if (!hotLooks.length) return;
        const nextIdx = (hotLookIndex + 1) % hotLooks.length;
        setHotLookIndex(nextIdx);
        const look = hotLooks[nextIdx];
        applyLook(look.figure, look.gender);
    }, [hotLooks, hotLookIndex, applyLook]);

    const credentialsValid = EMAIL_REGEX.test(email.trim()) && password.length >= 8 && password === confirm;

    const credentialsAction = useCallback(
        async (_prev: null, _formData: FormData): Promise<null> => {
            setLocalError(null);

            if (!email.trim() || !password || !confirm) {
                setLocalError(t('nitro.login.error.missing_fields', 'Please fill in every field.'));
                return null;
            }
            if (!EMAIL_REGEX.test(email.trim())) {
                setLocalError(t('nitro.login.error.invalid_email', 'Please enter a valid email address.'));
                return null;
            }
            if (password.length < 8) {
                setLocalError(t('nitro.login.error.password_too_short', 'Your password must be at least 8 characters.'));
                return null;
            }
            if (password !== confirm) {
                setLocalError(t('nitro.login.error.password_mismatch', 'Passwords do not match.'));
                return null;
            }

            const serverOk = await pingServer();
            if (!serverOk) {
                setLocalError(t('nitro.login.error.server_offline', 'The gameserver is not running. Please try again later.'));
                return null;
            }

            const result = await onCheckEmail(email.trim());
            if (!result.available) {
                setLocalError(result.error || t('nitro.login.error.email_taken', 'This email is already in use.'));
                return null;
            }

            setStep(resumeStep ?? 'avatar');
            setResumeStep(null);
            setDraftRestored(false);
            return null;
        },
        [email, password, confirm, pingServer, onCheckEmail, resumeStep]
    );

    const [, submitCredentialsAction, isCredentialsPending] = useActionState<null, FormData>(credentialsAction, null);

    const applyGender = (newGender: GenderKey) => {
        setGender(newGender);
        setSelection({ ...FALLBACK_DEFAULTS[newGender] });
        setHotLookIndex(-1);
    };

    const getPartList = useCallback(
        (setType: string): number[] => {
            const loaded = partOptions[setType]?.[gender];
            if (loaded?.length) return loaded;
            const fallback = FALLBACK_DEFAULTS[gender][setType]?.partId;
            return fallback !== undefined ? [fallback] : [];
        },
        [partOptions, gender]
    );

    const getColorList = useCallback(
        (setType: string): number[] => {
            const loaded = paletteOptions[setType];
            if (loaded?.length) return loaded.map((c) => c.id);
            const fallback = FALLBACK_DEFAULTS[gender][setType]?.colors?.[0];
            return fallback !== undefined ? [fallback] : [];
        },
        [paletteOptions, gender]
    );

    const selectWardrobePart = useCallback(
        (setType: string, partId: number) => {
            const availableColors = getColorList(setType);
            setSelection((prev) => ({
                ...Object.fromEntries(Object.entries(prev).filter(([type]) => type !== setType)),
                ...(partId >= 0
                    ? {
                          [setType]: {
                              partId,
                              colors: prev[setType]?.colors?.length ? prev[setType].colors : availableColors.slice(0, 1)
                          }
                      }
                    : {})
            }));
            setHotLookIndex(-1);
        },
        [getColorList]
    );

    const selectWardrobeColor = useCallback((setType: string, colorId: number) => {
        setSelection((prev) => ({
            ...prev,
            [setType]: {
                partId: prev[setType]?.partId ?? -1,
                colors: [colorId]
            }
        }));
        setHotLookIndex(-1);
    }, []);

    const canRandomizeLook = useMemo(() => AVATAR_SET_TYPES.some((setType) => (partOptions[setType]?.[gender]?.length ?? 0) > 1), [partOptions, gender]);

    const randomizeLook = useCallback(() => {
        if (!canRandomizeLook) return;

        const randomItem = <T,>(items: T[]): T | undefined => items[Math.floor(Math.random() * items.length)];
        const nextSelection: FigureSelection = {};

        for (const setType of AVATAR_SET_TYPES) {
            const partIds = getPartList(setType);
            const colorIds = getColorList(setType);
            const isOptional = !CORE_AVATAR_SET_TYPES.includes(setType);

            if (isOptional && Math.random() < 0.55) continue;

            const partId = randomItem(partIds);

            if (partId === undefined) continue;

            nextSelection[setType] = {
                partId,
                colors: colorIds.length ? [randomItem(colorIds) ?? colorIds[0]] : []
            };
        }

        setSelection(nextSelection);
        setHotLookIndex(-1);
    }, [canRandomizeLook, getPartList, getColorList]);

    const figure = buildFigureString(selection);

    const avatarAction = useCallback(
        async (_prev: null, _formData: FormData): Promise<null> => {
            setLocalError(null);

            const trimmed = username.trim();
            if (!trimmed) {
                setLocalError(t('nitro.login.error.missing_username', 'Please choose a Habbo name.'));
                return null;
            }
            if (trimmed.length < 3 || trimmed.length > 16) {
                setLocalError(t('nitro.login.error.username_length', 'Habbo name must be 3–16 characters.'));
                return null;
            }

            if (turnstileEnabled && !turnstileToken) {
                setLocalError(t('nitro.login.error.turnstile', 'Please complete the security check.'));
                return null;
            }

            const serverOk = await pingServer();
            if (!serverOk) {
                setLocalError(t('nitro.login.error.server_offline', 'The gameserver is not running. Please try again later.'));
                return null;
            }

            const result = await onCheckUsername(trimmed);
            if (!result.available) {
                setLocalError(result.error || t('nitro.login.error.username_taken', 'This Habbo name is already taken.'));
                return null;
            }

            setStep('room');
            return null;
        },
        [username, turnstileEnabled, turnstileToken, pingServer, onCheckUsername]
    );

    const [, submitAvatarAction, isAvatarPending] = useActionState<null, FormData>(avatarAction, null);

    const roomAction = useCallback(
        async (_prev: null, _formData: FormData): Promise<null> => {
            setLocalError(null);

            await onSubmit(
                {
                    username: username.trim(),
                    email: email.trim(),
                    password,
                    figure: buildFigureString(selection),
                    gender,
                    turnstileToken,
                    templateId: selectedTemplateId
                },
                () => {
                    resetWidget();
                    // The security check lives on the avatar step: a failed finish spends the token, so go back
                    // there to solve a new one instead of staying where no check can be done.
                    if (turnstileEnabled) setStep('avatar');
                }
            );

            return null;
        },
        [onSubmit, username, email, password, selection, gender, turnstileToken, selectedTemplateId, resetWidget, turnstileEnabled]
    );

    const [, submitRoomAction, isRoomPending] = useActionState<null, FormData>(roomAction, null);

    useEffect(() => {
        if (step !== 'room' || roomTemplates !== null || !roomTemplatesUrl) return;
        let cancelled = false;
        setRoomTemplatesError(null);
        fetch(roomTemplatesUrl, { credentials: 'include' })
            .then(async (r) => {
                if (!r.ok) throw new Error(`status ${r.status}`);
                return r.json();
            })
            .then((json) => {
                if (cancelled) return;
                const list = Array.isArray((json as { templates?: unknown })?.templates) ? (json as { templates: RoomTemplate[] }).templates : [];
                setRoomTemplates(list);
            })
            .catch(() => {
                if (cancelled) return;
                setRoomTemplates([]);
                setRoomTemplatesError(t('nitro.login.register.room.error', 'Could not load room options. You can still skip this step.'));
            });
        return () => {
            cancelled = true;
        };
    }, [step, roomTemplates, roomTemplatesUrl]);

    const busy = submitting || isCredentialsPending || isAvatarPending || isRoomPending || pingingServer;
    const serverOffline = serverReachable === false;

    return (
        <NativeTextTree>
            <LoginModal
                title={t('nitro.login.register.title', 'Habbo Details')}
                titleId="register-dialog-title"
                closeLabel={t('generic.close', 'Close')}
                dialogClassName={`${step === 'avatar' ? 'dialog-avatar' : ''} ${step === 'room' ? 'dialog-room' : ''}`}
                onClose={closeAndSaveDraft}
            >
                {step === 'credentials' && (
                    <form className="card-body octane-card-content-shell" action={submitCredentialsAction} autoComplete="on">
                        <div className="register-intro octane-card-panel">
                            {t(
                                'nitro.login.register.intro.credentials',
                                "Let's create your account. Enter your email and pick a password — we'll check that email isn't already in use."
                            )}
                        </div>
                        {draftRestored && (
                            <div className="info-line">
                                {t(
                                    'nitro.login.register.draft.restored',
                                    'Your signup draft was restored. For security, re-enter your password to continue where you left off.'
                                )}
                            </div>
                        )}
                        {serverOffline && (
                            <div className="error-line server-offline">
                                {t(
                                    'nitro.login.server.offline.long',
                                    "The gameserver isn't running right now, so new accounts can't be created. Please try again in a moment."
                                )}
                                <BaseButton type="button" className="retry-link" onClick={pingServer} disabled={pingingServer}>
                                    {pingingServer ? t('nitro.login.server.checking', 'Checking…') : t('nitro.login.server.retry', 'Retry')}
                                </BaseButton>
                            </div>
                        )}
                        <div className="field">
                            <label htmlFor={`${uid}-register-email`}>{t('nitro.login.forgot.email.label', 'Email')}</label>
                            <input
                                id={`${uid}-register-email`}
                                name="email"
                                type="email"
                                maxLength={120}
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor={`${uid}-register-password`}>{t('generic.password', 'Password')}</label>
                            <input
                                id={`${uid}-register-password`}
                                name="password"
                                type="password"
                                maxLength={128}
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor={`${uid}-register-confirm`}>{t('nitro.login.register.confirm.label', 'Confirm password')}</label>
                            <input
                                id={`${uid}-register-confirm`}
                                name="confirm"
                                type="password"
                                maxLength={128}
                                autoComplete="new-password"
                                value={confirm}
                                onChange={(e) => setConfirm(e.target.value)}
                            />
                        </div>
                        {(localError || error) && <div className="error-line">{localError || error}</div>}
                        {info && <div className="info-line">{info}</div>}
                        <div className="step-footer">
                            <span className="step-indicator">1/3</span>
                            <BaseButton type="submit" className="ok-button" disabled={!credentialsValid || busy || serverOffline}>
                                {isCredentialsPending || pingingServer ? t('nitro.login.server.checking', 'Checking…') : t('nitro.login.register.next', 'Next')}
                            </BaseButton>
                        </div>
                    </form>
                )}

                {step === 'avatar' && (
                    <form className="card-body octane-card-content-shell" action={submitAvatarAction} autoComplete="on">
                        <div className="register-intro octane-card-panel">
                            {t(
                                'nitro.login.register.intro.avatar',
                                "Now it's time to make your own Habbo character! To make your own Habbo, please start by choosing your Habbo Name."
                            )}
                        </div>
                        {serverOffline && (
                            <div className="error-line server-offline">
                                {t(
                                    'nitro.login.server.offline.long',
                                    "The gameserver isn't running right now, so new accounts can't be created. Please try again in a moment."
                                )}
                                <BaseButton type="button" className="retry-link" onClick={pingServer} disabled={pingingServer}>
                                    {pingingServer ? t('nitro.login.server.checking', 'Checking…') : t('nitro.login.server.retry', 'Retry')}
                                </BaseButton>
                            </div>
                        )}
                        <div className="field">
                            <input
                                id={`${uid}-register-username`}
                                type="text"
                                maxLength={16}
                                autoComplete="username"
                                placeholder={t('nitro.login.register.username.placeholder', 'HabboName')}
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                            />
                        </div>

                        <div className="gender-row">
                            <label>
                                <Radio name="register-gender" checked={gender === 'F'} onCheckedChange={() => applyGender('F')} />
                                <span>{t('nitro.login.register.gender.girl', 'Girl')}</span>
                            </label>
                            <label>
                                <Radio name="register-gender" checked={gender === 'M'} onCheckedChange={() => applyGender('M')} />
                                <span>{t('nitro.login.register.gender.boy', 'Boy')}</span>
                            </label>
                        </div>

                        <RegistrationAvatarWardrobe
                            gender={gender}
                            figure={figure}
                            selection={selection}
                            partOptions={partOptions}
                            paletteOptions={paletteOptions}
                            onSelectPart={selectWardrobePart}
                            onSelectColor={selectWardrobeColor}
                        />

                        <div className="hot-looks-row">
                            <Hint
                                content={
                                    hotLooks.length
                                        ? t('nitro.login.register.hotlooks.count', '%count% looks available', ['count'], [String(hotLooks.length)])
                                        : t('nitro.login.register.hotlooks.none', 'No hot looks loaded')
                                }
                            >
                                <BaseButton type="button" className="ok-button hot-looks-button" onClick={cycleHotLook} disabled={!hotLooks.length || busy}>
                                    {t('nitro.login.register.hotlooks', 'Hot Looks')}
                                    {hotLookIndex >= 0 && hotLooks.length ? ` (${hotLookIndex + 1}/${hotLooks.length})` : ''}
                                </BaseButton>
                            </Hint>
                            <Hint content={t('nitro.login.register.randomlook.title', 'Generate a random look')}>
                                <BaseButton
                                    type="button"
                                    className="ok-button back-button hot-looks-button random-look-button"
                                    onClick={randomizeLook}
                                    disabled={!canRandomizeLook || busy}
                                >
                                    <FaDice aria-hidden="true" />
                                    {t('nitro.login.register.randomlook', 'Random Look')}
                                </BaseButton>
                            </Hint>
                        </div>

                        {turnstileEnabled && (
                            <TurnstileWidget
                                siteKey={turnstileSiteKey}
                                size="compact"
                                onToken={setTurnstileToken}
                                onExpire={() => setTurnstileToken('')}
                                onError={() => setTurnstileToken('')}
                                resetSignal={resetSignal}
                            />
                        )}
                        {(localError || error) && <div className="error-line">{localError || error}</div>}
                        {info && <div className="info-line">{info}</div>}

                        <div className="step-footer step-footer-split">
                            <BaseButton type="button" className="ok-button back-button" onClick={() => setStep('credentials')} disabled={busy}>
                                {t('nitro.login.register.back', 'Back')}
                            </BaseButton>
                            <span className="step-indicator">2/3</span>
                            <BaseButton type="submit" className="ok-button" disabled={!username.trim() || busy || serverOffline}>
                                {isAvatarPending
                                    ? t('nitro.login.server.checking', 'Checking…')
                                    : pingingServer
                                      ? t('nitro.login.server.checking', 'Checking…')
                                      : t('nitro.login.register.next', 'Next')}
                            </BaseButton>
                        </div>
                    </form>
                )}

                {step === 'room' && (
                    <form className="card-body octane-card-content-shell" action={submitRoomAction} autoComplete="off">
                        <div className="register-intro octane-card-panel">
                            {t('nitro.login.register.intro.room', 'Last step — pick a starter room, or skip and create your own later.')}
                        </div>

                        {serverOffline && (
                            <div className="error-line server-offline">
                                {t(
                                    'nitro.login.server.offline.long',
                                    "The gameserver isn't running right now, so new accounts can't be created. Please try again in a moment."
                                )}
                                <BaseButton type="button" className="retry-link" onClick={pingServer} disabled={pingingServer}>
                                    {pingingServer ? t('nitro.login.server.checking', 'Checking…') : t('nitro.login.server.retry', 'Retry')}
                                </BaseButton>
                            </div>
                        )}

                        <div className="room-templates-list">
                            <label className={`room-template-option room-template-skip ${selectedTemplateId === null ? 'selected' : ''}`}>
                                <Radio
                                    name="register-room-template"
                                    checked={selectedTemplateId === null}
                                    onCheckedChange={() => setSelectedTemplateId(null)}
                                />
                                <div className="room-template-body">
                                    <div className="room-template-title">
                                        {t('nitro.login.register.room.skip.title', "I'm okay — I'll create my own rooms")}
                                    </div>
                                    <div className="room-template-description">
                                        {t('nitro.login.register.room.skip.description', 'Skip for now and start with an empty hotel inventory.')}
                                    </div>
                                </div>
                            </label>

                            {roomTemplates === null && <div className="info-line">{t('nitro.login.register.room.loading', 'Loading rooms…')}</div>}

                            {roomTemplates?.map((template) => (
                                <label
                                    key={template.templateId}
                                    className={`room-template-option ${selectedTemplateId === template.templateId ? 'selected' : ''}`}
                                >
                                    <Radio
                                        name="register-room-template"
                                        checked={selectedTemplateId === template.templateId}
                                        onCheckedChange={() => setSelectedTemplateId(template.templateId)}
                                    />
                                    {template.thumbnail && (
                                        <img
                                            className="room-template-thumb"
                                            src={template.thumbnail}
                                            alt={template.title}
                                            onError={(e) => {
                                                (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                                            }}
                                        />
                                    )}
                                    <div className="room-template-body">
                                        <div className="room-template-title">{template.title}</div>
                                        {template.description && <div className="room-template-description">{template.description}</div>}
                                    </div>
                                </label>
                            ))}
                        </div>

                        {roomTemplatesError && <div className="error-line">{roomTemplatesError}</div>}
                        {(localError || error) && <div className="error-line">{localError || error}</div>}
                        {info && <div className="info-line">{info}</div>}

                        <div className="step-footer step-footer-split">
                            <BaseButton type="button" className="ok-button back-button" onClick={() => setStep('avatar')} disabled={busy}>
                                {t('nitro.login.register.back', 'Back')}
                            </BaseButton>
                            <span className="step-indicator">3/3</span>
                            <BaseButton type="submit" className="ok-button" disabled={busy || serverOffline}>
                                {submitting || isRoomPending ? t('nitro.login.register.creating', 'Creating…') : t('nitro.login.register.finish', 'Finish')}
                            </BaseButton>
                        </div>
                    </form>
                )}
            </LoginModal>
        </NativeTextTree>
    );
};
