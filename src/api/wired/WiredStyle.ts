import { isWiredTheme, WIRED_THEME_NAMES, WIRED_THEMES, type WiredThemeName, wiredThemeClassName, wiredThemeVariables } from './WiredThemes';

/**
 * The looks a wired box window can wear (official uibuilder/styles). The wired menu offers "default", illumina
 * ("Light"), volter and the colour themes of illumina; "default" is stored as "" and means midnight, or the winter
 * header in the holiday season. Three prototype furni force a coloured Volter look of their own.
 */
export const WIRED_STYLE_DEFAULT = '';
export const WIRED_STYLE_OPTIONS = ['illumina', 'volter', ...WIRED_THEME_NAMES] as const;

/** What the user picked, as the server stores it: "" (default) or one of the options. */
export type WiredStyleName = '' | (typeof WIRED_STYLE_OPTIONS)[number];

/** Every look a window can end up in. Ubuntu exists officially too, but only for the trade editor. */
export type WiredStyleSkin = 'illumina' | 'volter' | 'volter_yellow' | 'volter_blue' | 'volter_green' | WiredThemeName;

/** Official determineActiveWiredStyle(): these furni classes always open in their own colours. */
export const WIRED_FORCED_STYLES: Readonly<Record<string, WiredStyleSkin>> = {
    wf_ltdproto_act_toggle_state: 'volter_yellow',
    wf_proto_trg_at_given_time: 'volter_blue',
    wf_proto_cnd_trggrer_on_frn: 'volter_green'
};

export interface WiredStyleTokens {
    /** The frame, and the header and buttons row around the inner border. */
    frameColor: string;
    /** Behind the sections; the same as the frame unless the style draws an inner border. */
    backgroundColor: string;
    advancedBackgroundColor: string;
    invalidInputBackgroundColor: string;
    textColor: string;
    softTextColor: string;
    yellowTextColor: string;
    redTextColor: string;
    warningTextColor: string;
    /** The ruler between sections. */
    splitterColor: string;
    /** Frame width before an element's width modifier. */
    frameWidth: number;
    sectionSpacing: number;
    sectionLeftRightMargin: number;
    headerNameFontSize: number;
    /** Volter header: type icon plus the whole name in one line, Volter font. */
    isVolter: boolean;
    /** The sections sit in a rounded inner border on the background colour, inside the frame colour. */
    useInnerBorder: boolean;
}

const VOLTER_PROTO = {
    invalidInputBackgroundColor: '#ffc6c9',
    textColor: '#222222',
    yellowTextColor: '#ffffaa',
    warningTextColor: '#b45f06',
    splitterColor: '#232323',
    frameWidth: 256,
    sectionSpacing: 4,
    sectionLeftRightMargin: 5,
    headerNameFontSize: 9,
    isVolter: true,
    useInnerBorder: true
};

/** Colour for colour from the AIR style classes and their wired_style_*.xml templates. */
const OFFICIAL_STYLE_TOKENS: Readonly<Record<Exclude<WiredStyleSkin, WiredThemeName>, WiredStyleTokens>> = {
    illumina: {
        frameColor: '#e2e2e2',
        backgroundColor: '#e2e2e2',
        advancedBackgroundColor: '#cccccc',
        invalidInputBackgroundColor: '#ffc6c9',
        textColor: '#000000',
        softTextColor: '#444444',
        yellowTextColor: '#727514',
        redTextColor: '#ed3033',
        warningTextColor: '#b45f06',
        splitterColor: '#aaaaaa',
        frameWidth: 240,
        sectionSpacing: 5,
        sectionLeftRightMargin: 5,
        headerNameFontSize: 12,
        isVolter: false,
        useInnerBorder: false
    },
    volter: {
        frameColor: '#3d3d3d',
        backgroundColor: '#3d3d3d',
        advancedBackgroundColor: '#303030',
        invalidInputBackgroundColor: '#ffc6c9',
        textColor: '#ffffff',
        softTextColor: '#cfcfcf',
        yellowTextColor: '#ffffaa',
        redTextColor: '#eda1a2',
        warningTextColor: '#ffb366',
        splitterColor: '#232323',
        frameWidth: 240,
        sectionSpacing: 4,
        sectionLeftRightMargin: 5,
        headerNameFontSize: 9,
        isVolter: true,
        useInnerBorder: false
    },
    // The proto styles set no soft or red text colour of their own (0, black).
    volter_yellow: {
        ...VOLTER_PROTO,
        frameColor: '#fac200',
        backgroundColor: '#faea7c',
        advancedBackgroundColor: '#f4d25f',
        softTextColor: '#000000',
        redTextColor: '#000000'
    },
    volter_blue: {
        ...VOLTER_PROTO,
        frameColor: '#7da9b5',
        backgroundColor: '#c7d0d4',
        advancedBackgroundColor: '#b1b9bd',
        softTextColor: '#000000',
        redTextColor: '#000000'
    },
    volter_green: {
        ...VOLTER_PROTO,
        frameColor: '#78b090',
        backgroundColor: '#bfd6c9',
        advancedBackgroundColor: '#acc7b7',
        softTextColor: '#000000',
        redTextColor: '#000000'
    }
};

/** A theme keeps the measures of illumina and brings its own colours. */
const themeTokens = (name: WiredThemeName): WiredStyleTokens => {
    const colors = WIRED_THEMES[name];

    return {
        ...OFFICIAL_STYLE_TOKENS.illumina,
        frameColor: colors.body,
        backgroundColor: colors.body,
        advancedBackgroundColor: colors.base,
        invalidInputBackgroundColor: colors.dark ? '#86343d' : '#ffc6c9',
        textColor: colors.ink,
        softTextColor: colors.soft,
        yellowTextColor: colors.dark ? '#f2da68' : '#727514',
        redTextColor: colors.dark ? '#ff888b' : '#ed3033',
        warningTextColor: colors.dark ? '#ffbd70' : '#b45f06',
        splitterColor: colors.ruler
    };
};

export const WIRED_STYLE_TOKENS: Readonly<Record<WiredStyleSkin, WiredStyleTokens>> = {
    ...OFFICIAL_STYLE_TOKENS,
    ...(Object.fromEntries(WIRED_THEME_NAMES.map((name) => [name, themeTokens(name)])) as Record<WiredThemeName, WiredStyleTokens>)
};

/** A stored preference as the menu knows it; anything else (our old "default", "ubuntu", ...) is the default. */
export const normalizeWiredStyle = (value: unknown): WiredStyleName =>
    typeof value === 'string' && (WIRED_STYLE_OPTIONS as readonly string[]).includes(value) ? (value as WiredStyleName) : WIRED_STYLE_DEFAULT;

/** Official holidaySeason: December up to and including 6 January (UTC). */
export const isWiredHolidaySeason = (date: Date): boolean => date.getUTCMonth() === 11 || (date.getUTCMonth() === 0 && date.getUTCDate() <= 6);

/** Official STYLE_DEFAULT: the look on this day for who never picked one. */
export const wiredDefaultStyle = (date: Date = new Date()): WiredThemeName => (isWiredHolidaySeason(date) ? 'holidays' : 'midnight');

/** The look a box opens in: forced by its furni class, else the user's pick, else the default of the day. */
export const resolveWiredStyle = (preference: unknown, className?: string | null, date?: Date): WiredStyleSkin => {
    const forced = className ? WIRED_FORCED_STYLES[className] : undefined;

    if (forced) return forced;

    return normalizeWiredStyle(preference) || wiredDefaultStyle(date);
};

/** The class the window carries so the stylesheet can pick the skin: `octane-wired--style-volter`. */
export const wiredStyleClassName = (skin: WiredStyleSkin): string => {
    if (isWiredTheme(skin)) return `octane-wired--style-illumina octane-wired--themed ${wiredThemeClassName(skin)}`;

    const tokens = WIRED_STYLE_TOKENS[skin] ?? WIRED_STYLE_TOKENS.illumina;
    const classes = [`octane-wired--style-${WIRED_STYLE_TOKENS[skin] ? skin : 'illumina'}`];

    if (tokens.isVolter) classes.push('octane-wired--volter');
    if (tokens.useInnerBorder) classes.push('octane-wired--inner-border');

    return classes.join(' ');
};

/** The style's colours and spacings as the CSS variables WiredView.css reads. */
export const wiredStyleVariables = (skin: WiredStyleSkin): Record<string, string> => {
    const tokens = WIRED_STYLE_TOKENS[skin] ?? WIRED_STYLE_TOKENS.illumina;

    return {
        ...(isWiredTheme(skin) ? wiredThemeVariables(skin) : {}),
        '--wired-frame': tokens.frameColor,
        '--wired-background': tokens.backgroundColor,
        '--wired-advanced-background': tokens.advancedBackgroundColor,
        '--wired-invalid-background': tokens.invalidInputBackgroundColor,
        '--wired-text': tokens.textColor,
        '--wired-soft-text': tokens.softTextColor,
        '--wired-yellow-text': tokens.yellowTextColor,
        '--wired-red-text': tokens.redTextColor,
        '--wired-warning-text': tokens.warningTextColor,
        '--wired-splitter': tokens.splitterColor,
        '--wired-section-spacing': `${tokens.sectionSpacing}px`,
        '--wired-section-margin': `${tokens.sectionLeftRightMargin}px`,
        '--wired-header-name-size': `${tokens.headerNameFontSize}px`
    };
};

/** The name of a look in the menu: its text key and the English name; illumina is officially called "Light". */
export const wiredStyleName = (style: Exclude<WiredStyleName, ''>): { key: string; fallback: string } => {
    const name = style === 'illumina' ? 'light' : style;

    return { key: `wiredmenu.settings.preferences.wired_style.${name}`, fallback: name.charAt(0).toUpperCase() + name.slice(1) };
};
