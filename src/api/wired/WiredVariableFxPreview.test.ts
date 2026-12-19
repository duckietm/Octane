import { describe, expect, it } from 'vitest';
import { defaultWiredVariableFxParams, WIRED_FX_CATEGORY, WIRED_FX_COLOR, WIRED_FX_RENDERER } from './WiredVariableFx';
import {
    randomizeWiredVariableFxPreview,
    WIRED_FX_PREVIEW_START,
    wiredVariableFxPreviewConfig,
    wiredVariableFxPreviewStatus,
    wiredVariableFxPreviewZoom
} from './WiredVariableFxPreview';

const tokens = { overrideMinToken: '', overrideMaxToken: '', audienceToken: '', icon: '' };

const sequence = (...values: number[]) => {
    let index = 0;

    return () => values[index++ % values.length];
};

describe('WiredVariableFxPreview', () => {
    it("builds the number display's config with its design, icon and alignment as AIR's editor does", () => {
        const params = { ...defaultWiredVariableFxParams(), styleId: 1, categoryExtra: 2 };
        const config = wiredVariableFxPreviewConfig(WIRED_FX_CATEGORY.NUMBER_DISPLAY, params, { ...tokens, icon: 'xmas26.snowball' });

        expect(config.rendererId).toBe(WIRED_FX_RENDERER.NUMBER_STYLED);
        expect(config.extra).toEqual({ design: 'shalimar', icon: 'xmas26.snowball', icon_alignment: 'double' });
    });

    it('adds segments only where the bar draws them and the level bar of a badge', () => {
        const blocks = wiredVariableFxPreviewConfig(WIRED_FX_CATEGORY.PROGRESS_BAR, { ...defaultWiredVariableFxParams(), styleId: 1, segments: 5 }, tokens);
        const plain = wiredVariableFxPreviewConfig(WIRED_FX_CATEGORY.PROGRESS_BAR, { ...defaultWiredVariableFxParams(), styleId: 0, segments: 5 }, tokens);
        const level = wiredVariableFxPreviewConfig(WIRED_FX_CATEGORY.LEVELLING_PROGRESS, { ...defaultWiredVariableFxParams(), categoryExtra: 4 }, tokens);

        expect(blocks.extra.segments).toBe('5');
        expect(plain.extra.segments).toBeUndefined();
        expect(level.extra.sub_renderer).toBe(String(WIRED_FX_RENDERER.ARROW));
    });

    it('starts at 50 and picks a value at least a fifth of the range away', () => {
        const params = defaultWiredVariableFxParams();
        const next = randomizeWiredVariableFxPreview(WIRED_FX_PREVIEW_START, WIRED_FX_CATEGORY.PROGRESS_BAR, params, sequence(0.55, 0.9));

        expect(next.value).toBe(90);
        expect(next.randomized).toBe(true);
        expect(wiredVariableFxPreviewStatus(next, WIRED_FX_CATEGORY.PROGRESS_BAR, params).value).toBe(90);
    });

    it('counts 9 stacked hearts at medium width and gives a team colour to a dynamic team fx', () => {
        const hearts = { ...defaultWiredVariableFxParams(), styleId: 1, widthId: 2, colorId: WIRED_FX_COLOR.DYNAMIC_TEAM };
        const status = wiredVariableFxPreviewStatus(WIRED_FX_PREVIEW_START, WIRED_FX_CATEGORY.HEALTH_POINTS, hearts);

        expect(status.overrideMinValue).toBe(0);
        expect(status.overrideMaxValue).toBe(9);
        expect(status.extra.delegated_color).toBe('#df291e');
        expect(status.extra.current_level).toBe('1');
    });

    it('zooms twice only when the frame still fits the 280 x 96 box', () => {
        expect(wiredVariableFxPreviewZoom(60, 20)).toBe(2);
        expect(wiredVariableFxPreviewZoom(150, 20)).toBe(1);
        expect(wiredVariableFxPreviewZoom(0, 0)).toBe(1);
    });
});
