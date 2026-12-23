import { GetConfiguration } from '@octane/renderer';
import { GetConfigurationValue } from '../../../api';
import flagAr from '../../../assets/images/flag_icon/flag_icon_ar.png';
import flagDe from '../../../assets/images/flag_icon/flag_icon_de.png';
import flagEn from '../../../assets/images/flag_icon/flag_icon_en.png';
import flagEs from '../../../assets/images/flag_icon/flag_icon_es.png';
import flagFr from '../../../assets/images/flag_icon/flag_icon_fr.png';
import flagIt from '../../../assets/images/flag_icon/flag_icon_it.png';
import flagNl from '../../../assets/images/flag_icon/flag_icon_nl.png';
import flagTr from '../../../assets/images/flag_icon/flag_icon_tr.png';

/** The login screen's languages (flags, browser and cached choice) and the auth API urls and default images from the configuration. */

export type DialogMode = 'login' | 'register' | 'forgot' | 'reset';
export type LoginLocale = { code: string; file: string; label: string; flag: string };

export const interpolate = (value: string | null | undefined): string => {
    if (!value) return '';

    let output = value;

    try {
        output = GetConfiguration().interpolate(value) || value;
    } catch {
        // Configuration not ready: the placeholders are resolved one by one below.
    }

    return output.replace(/\$\{([^}]+)\}/g, (_, key: string) => {
        if (key === 'api.url' && typeof (window as any).OctaneSecureApiUrl === 'string') {
            const secureApiUrl = (window as any).OctaneSecureApiUrl.replace(/\/$/, '');

            if (secureApiUrl) return secureApiUrl;
        }

        try {
            const configValue = GetConfiguration().getValue<string>(key, '');

            if (configValue) return configValue;
        } catch {
            // Configuration not ready: the next source is tried.
        }

        try {
            const configValue = GetConfigurationValue<string>(key, '');

            if (configValue) return configValue;
        } catch {
            // Configuration not ready: the placeholder resolves to nothing.
        }

        return '';
    });
};

/**
 * The address of a login API: the configured key when the hotel set one, else the path under api.url, else under the
 * login endpoint's origin. Null when none of them makes an address.
 */
export const resolveAuthApiUrl = (configKey: string, path: string, loginUrl: string): { url: string; source: string } | null => {
    const configured = interpolate(GetConfigurationValue<string>(configKey, ''));

    if (configured) return { url: configured, source: configKey };

    const apiUrl = interpolate(GetConfigurationValue<string>('api.url', '')).replace(/\/+$/, '');

    try {
        if (/^https?:\/\//i.test(apiUrl)) return { url: `${apiUrl}${path}`, source: `derived from api.url "${apiUrl}"` };

        return { url: new URL(path, new URL(loginUrl, window.location.href)).toString(), source: `derived from login.endpoint "${loginUrl}"` };
    } catch {
        return null;
    }
};

export const CHAT_TRANSLATION_SETTINGS_KEY = 'chatTranslationSettings';
export const getDefaultLoginImages = (): Record<string, string> => {
    const imagesBase = (GetConfigurationValue<string>('images.url', '') || '').replace(/\/$/, '');

    if (!imagesBase.length) return { 'background.colour': '#6eadc8' };

    return {
        background: `${imagesBase}/reception/background_gradient_apr25.png`,
        'background.colour': '#6eadc8',
        drape: `${imagesBase}/reception/drape.png`,
        left: `${imagesBase}/reception/mute_reception_backdrop_left.png`,
        right: `${imagesBase}/reception/background_right.png`
    };
};
export const ALL_LOGIN_LOCALES: LoginLocale[] = [
    { code: 'it', file: 'it', label: 'Italiano', flag: flagIt },
    { code: 'en', file: 'com', label: 'English', flag: flagEn },
    { code: 'es', file: 'es', label: 'Español', flag: flagEs },
    { code: 'fr', file: 'fr', label: 'Français', flag: flagFr },
    { code: 'nl', file: 'nl', label: 'Nederlands', flag: flagNl },
    { code: 'de', file: 'de', label: 'Deutsch', flag: flagDe },
    { code: 'ar', file: 'ar', label: 'العربية', flag: flagAr },
    { code: 'tr', file: 'tr', label: 'Türkçe', flag: flagTr }
];

/** The login languages the hotel offers (`login.locales`); an empty list, or one naming none of them, offers all. */
export const getLoginLocales = (): LoginLocale[] => {
    const codes = GetConfigurationValue<string[]>('login.locales', []);
    const offered = Array.isArray(codes) ? ALL_LOGIN_LOCALES.filter((locale) => codes.includes(locale.code)) : [];

    return offered.length ? offered : ALL_LOGIN_LOCALES;
};

export const normalizeLanguageCode = (value: string): string => {
    if (!value) return '';

    const normalized = value.trim().replace('_', '-');
    const parts = normalized.split('-');

    if (parts.length === 1) return parts[0].toLowerCase();

    return `${parts[0].toLowerCase()}-${parts[1].toUpperCase()}`;
};

export const resolveLoginLocale = (value: string): LoginLocale => {
    const normalized = normalizeLanguageCode(value);
    const exactMatch = getLoginLocales().find((locale) => normalizeLanguageCode(locale.code) === normalized);

    if (exactMatch) return exactMatch;

    const base = normalized.split('-')[0];

    if (base === 'pt') return getLoginLocales().find((locale) => locale.file === 'br') || getLoginLocales()[0];

    return getLoginLocales().find((locale) => normalizeLanguageCode(locale.code).split('-')[0] === base) || getLoginLocales()[0];
};

export const getBrowserLocale = (): LoginLocale => {
    if (typeof navigator === 'undefined') return getLoginLocales()[0];

    return resolveLoginLocale(navigator.language || navigator.languages?.[0] || 'it');
};

export const readCachedLocale = (): LoginLocale => {
    try {
        const settings = JSON.parse(localStorage.getItem(CHAT_TRANSLATION_SETTINGS_KEY) || '{}');

        if (typeof settings.uiTextLanguage === 'string' && settings.uiTextLanguage.length) return resolveLoginLocale(settings.uiTextLanguage);
    } catch {
        // Unreadable settings: the code below decides the language.
    }

    return getBrowserLocale();
};

export const applyLocaleSelection = (locale: LoginLocale): void => {
    try {
        const previousSettings = JSON.parse(localStorage.getItem(CHAT_TRANSLATION_SETTINGS_KEY) || '{}');
        const nextSettings = {
            enabled: previousSettings.enabled ?? false,
            incomingTargetLanguage: previousSettings.incomingTargetLanguage || locale.code,
            outgoingTargetLanguage: previousSettings.outgoingTargetLanguage || locale.code,
            ...previousSettings,
            uiTextLanguage: locale.code
        };

        localStorage.setItem(CHAT_TRANSLATION_SETTINGS_KEY, JSON.stringify(nextSettings));
    } catch {
        // Storage may be blocked or full: the value is simply not kept.
    }
};
