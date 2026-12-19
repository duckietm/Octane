import {
    type IWiredVariableFxConfigLike,
    type IWiredVariableFxParams,
    type IWiredVariableFxStatusLike,
    type IWiredVariableFxTokens,
    resolveWiredVariableFxRenderer,
    WIRED_FX_CATEGORY,
    WIRED_FX_COLOR,
    WIRED_FX_CONFIG_EXTRA,
    WIRED_FX_NUMBER_ALIGNMENTS,
    WIRED_FX_RENDERER,
    WIRED_FX_SHOW_MODE,
    WIRED_FX_STATUS_BAR_THEMES,
    WIRED_FX_STATUS_EXTRA,
    WIRED_FX_WIDTH,
    wiredVariableFxRendererSupportsSegments,
    wiredVariableFxSegmentRenderer
} from './WiredVariableFx';

/** The extras a style carries on the server (WiredVariableFxStyles), which its painter reads. */
const styleExtra = (category: number, styleId: number): Record<string, string> => {
    switch (category) {
        case WIRED_FX_CATEGORY.HEALTH_POINTS:
            return styleId === 0 ? { [WIRED_FX_CONFIG_EXTRA.ICON]: 'misc_heart' } : {};
        case WIRED_FX_CATEGORY.STATUS_BAR: {
            const theme = WIRED_FX_STATUS_BAR_THEMES[styleId] ?? WIRED_FX_STATUS_BAR_THEMES[0];

            if (theme.color === null) return { [WIRED_FX_CONFIG_EXTRA.ICON]: theme.icon };

            return {
                [WIRED_FX_CONFIG_EXTRA.ICON]: theme.icon,
                [WIRED_FX_CONFIG_EXTRA.COLOR]: theme.color,
                [WIRED_FX_CONFIG_EXTRA.METALLIC]: String(theme.metallic)
            };
        }
        case WIRED_FX_CATEGORY.BOSS_BAR:
            if (styleId === 0) return { [WIRED_FX_CONFIG_EXTRA.ICON]: 'misc_skull', [WIRED_FX_CONFIG_EXTRA.ICON_ALIGNMENT]: 'double' };
            if (styleId === 2) {
                return {
                    [WIRED_FX_CONFIG_EXTRA.ICON]: 'xmas26.snowman',
                    [WIRED_FX_CONFIG_EXTRA.ICON_ALIGNMENT]: 'double',
                    [WIRED_FX_CONFIG_EXTRA.COLOR]: '#3C5B92',
                    [WIRED_FX_CONFIG_EXTRA.METALLIC]: 'true'
                };
            }
            return {};
        case WIRED_FX_CATEGORY.NUMBER_DISPLAY:
            return { [WIRED_FX_CONFIG_EXTRA.DESIGN]: ['freeze_style', 'shalimar', 'blocky'][styleId] ?? 'freeze_style' };
        default:
            return {};
    }
};

/**
 * The config the editor's preview draws, as AIR's VariableFxEditorState.toRuntimeConfig builds it
 * from what is being edited: the style's extras, segments, the levelling bar and the number icon.
 */
export const wiredVariableFxPreviewConfig = (category: number, params: IWiredVariableFxParams, tokens: IWiredVariableFxTokens): IWiredVariableFxConfigLike => {
    const rendererId = resolveWiredVariableFxRenderer(category, params.styleId, params.rendererId ?? -1);
    const segmentRenderer = wiredVariableFxSegmentRenderer(category, params.styleId, params.categoryExtra, rendererId);
    const extra = styleExtra(category, params.styleId);

    if (params.segments > 0 && wiredVariableFxRendererSupportsSegments(segmentRenderer)) extra[WIRED_FX_CONFIG_EXTRA.SEGMENTS] = String(params.segments);

    if (category === WIRED_FX_CATEGORY.LEVELLING_PROGRESS) extra[WIRED_FX_CONFIG_EXTRA.SUB_RENDERER] = String(segmentRenderer);

    if (category === WIRED_FX_CATEGORY.NUMBER_DISPLAY) {
        if (tokens.icon) extra[WIRED_FX_CONFIG_EXTRA.ICON] = tokens.icon;
        extra[WIRED_FX_CONFIG_EXTRA.ICON_ALIGNMENT] = WIRED_FX_NUMBER_ALIGNMENTS[params.categoryExtra] ?? WIRED_FX_NUMBER_ALIGNMENTS[0];
    }

    if (category === WIRED_FX_CATEGORY.BOSS_BAR && tokens.icon) extra[WIRED_FX_CONFIG_EXTRA.ICON] = tokens.icon;

    return {
        category,
        styleId: params.styleId,
        colorId: params.colorId,
        widthId: params.widthId,
        rendererId,
        showMode: WIRED_FX_SHOW_MODE.ALWAYS,
        showDurationMs: params.showDurationMs,
        defaultMinValue: params.defaultMin,
        defaultMaxValue: params.defaultMax,
        extra
    };
};

/** AIR's preview levels: 100 xp a level, 25 levels (LinearLevelUpper(100, 25)). */
const LEVEL_XP = 100;
const MAX_LEVEL = 25;
const TEAM_COLORS = ['#df291e', '#36b24a', '#3b7de3', '#ffd83d'];

const levelOf = (xp: number) => (xp < 0 ? 1 : Math.min(MAX_LEVEL, 1 + Math.floor(xp / LEVEL_XP)));
const xpForLevel = (level: number) => (level <= 1 ? 0 : LEVEL_XP * (level - 1));

/** The value the preview shows (AIR's VariableFxPreviewStatus). */
export interface IWiredVariableFxPreviewValue {
    value: number;
    fraction: number;
    delegatedColor: string;
    randomized: boolean;
    overrideMin: number | null;
    overrideMax: number | null;
}

export const WIRED_FX_PREVIEW_START: IWiredVariableFxPreviewValue = {
    value: 50,
    fraction: 0.5,
    delegatedColor: '#ffffff',
    randomized: false,
    overrideMin: null,
    overrideMax: null
};

/** A stacked-hearts health preview counts 9 or 15 hearts; every other health style keeps the range. */
const healthOverrides = (
    category: number,
    params: IWiredVariableFxParams,
    rendererId: number
): Pick<IWiredVariableFxPreviewValue, 'overrideMin' | 'overrideMax'> | null => {
    if (category !== WIRED_FX_CATEGORY.HEALTH_POINTS) return null;
    if (rendererId !== WIRED_FX_RENDERER.STACKED_HEARTS) return { overrideMin: null, overrideMax: null };

    const hearts = params.widthId === WIRED_FX_WIDTH.MEDIUM ? 9 : 15;

    return { overrideMin: 0, overrideMax: Math.max(1, Math.min(hearts, params.defaultMax - params.defaultMin)) };
};

const randomizeNormal = (preview: IWiredVariableFxPreviewValue, params: IWiredVariableFxParams, random: () => number): IWiredVariableFxPreviewValue => {
    let min = preview.overrideMin ?? params.defaultMin;
    let max = preview.overrideMax ?? params.defaultMax;

    if (max <= min) {
        min = 0;
        max = 100;
    }

    let value = preview.value;
    let fraction = preview.fraction;

    for (let tries = 0; (value === preview.value || Math.abs(fraction - preview.fraction) < 0.2) && tries < 50; tries++) {
        value = min + Math.round(random() * (max - min));
        fraction = (value - min) / (max - min);
    }

    return { ...preview, value, fraction };
};

const randomizeLevel = (preview: IWiredVariableFxPreviewValue, params: IWiredVariableFxParams, random: () => number): IWiredVariableFxPreviewValue => {
    const roll = random();

    if (roll < 0.25) return randomizeNormal(preview, params, random);

    const level = levelOf(preview.value);

    if (roll < 0.65) {
        const up = level < MAX_LEVEL && (level <= 1 || random() < 0.5);
        const next = up
            ? { ...preview, value: preview.value + LEVEL_XP, overrideMin: xpForLevel(level + 1), overrideMax: xpForLevel(Math.min(MAX_LEVEL, level + 2)) }
            : { ...preview, value: preview.value - LEVEL_XP, overrideMin: xpForLevel(level - 1), overrideMax: xpForLevel(level) };

        return randomizeNormal(next, params, random);
    }

    let step = Math.trunc(-MAX_LEVEL + random() * 2 * MAX_LEVEL);

    for (let tries = 0; (level + step < 1 || level + step > MAX_LEVEL) && tries < 50; tries++) step = Math.trunc(-MAX_LEVEL + random() * 2 * MAX_LEVEL);

    const value = preview.value + Math.max(0, Math.min(LEVEL_XP * (MAX_LEVEL + 1), step * LEVEL_XP));
    const target = level + step;

    if (target === MAX_LEVEL) return { ...preview, value, overrideMin: value, overrideMax: value, fraction: 1 };

    return randomizeNormal({ ...preview, value, overrideMin: xpForLevel(target), overrideMax: xpForLevel(target + 1) }, params, random);
};

/** A new preview value, as AIR's randomize button picks one. */
export const randomizeWiredVariableFxPreview = (
    preview: IWiredVariableFxPreviewValue,
    category: number,
    params: IWiredVariableFxParams,
    random: () => number = Math.random
): IWiredVariableFxPreviewValue => {
    const rendererId = resolveWiredVariableFxRenderer(category, params.styleId, params.rendererId ?? -1);
    let next: IWiredVariableFxPreviewValue = { ...preview, ...healthOverrides(category, params, rendererId) };

    if (params.colorId === WIRED_FX_COLOR.DYNAMIC_TEAM) next.delegatedColor = TEAM_COLORS[Math.floor(random() * TEAM_COLORS.length)];

    next = category === WIRED_FX_CATEGORY.LEVELLING_PROGRESS ? randomizeLevel(next, params, random) : randomizeNormal(next, params, random);

    return { ...next, randomized: true };
};

/** The status the preview hands its painter (AIR's VariableFxPreviewStatus.toStatusData). */
export const wiredVariableFxPreviewStatus = (
    preview: IWiredVariableFxPreviewValue,
    category: number,
    params: IWiredVariableFxParams
): IWiredVariableFxStatusLike => {
    const rendererId = resolveWiredVariableFxRenderer(category, params.styleId, params.rendererId ?? -1);
    const overrides = healthOverrides(category, params, rendererId) ?? preview;
    const delegatedColor = preview.delegatedColor === '#ffffff' && params.colorId === WIRED_FX_COLOR.DYNAMIC_TEAM ? TEAM_COLORS[0] : preview.delegatedColor;

    return {
        value: preview.value,
        overrideMinValue: overrides.overrideMin,
        overrideMaxValue: overrides.overrideMax,
        extra: {
            [WIRED_FX_STATUS_EXTRA.CURRENT_LEVEL]: String(levelOf(preview.value)),
            [WIRED_FX_STATUS_EXTRA.IS_MAXED]: String(preview.value >= LEVEL_XP * MAX_LEVEL),
            [WIRED_FX_STATUS_EXTRA.MAX_LEVEL]: String(MAX_LEVEL),
            [WIRED_FX_STATUS_EXTRA.DELEGATED_COLOR]: delegatedColor
        }
    };
};

/** AIR draws the preview at twice its size when that still fits the 280 x 96 box. */
export const WIRED_FX_PREVIEW_WIDTH = 280;
export const WIRED_FX_PREVIEW_HEIGHT = 96;

export const wiredVariableFxPreviewZoom = (width: number, height: number): number =>
    width > 0 && width * 2 <= WIRED_FX_PREVIEW_WIDTH && height * 2 <= WIRED_FX_PREVIEW_HEIGHT ? 2 : 1;
