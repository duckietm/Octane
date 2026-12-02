import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/css/handheld/HandheldDrawer.css', 'utf8');
const rule = (selector: string): string => {
    const start = css.indexOf(`${ selector } {`);

    expect(start, selector).toBeGreaterThan(-1);

    return css.slice(start, css.indexOf('}', start));
};

describe('the phone drawer\'s action tiles', () => {
    it('gives the menu\'s extra labels (own nickname, badge leaderboard) the whole button to wrap in', () => {
        const extra = rule(':root[data-handheld] .octane-handheld-drawer__action .air-avatar-menu-extra-label');

        // Inline, the pixel-text label inside had no width and was drawn one letter per line.
        expect(extra).toMatch(/display: block;/);
        expect(extra).toMatch(/width: 100%;/);
    });

    it('keeps every label to two lines, so no tile stretches its row', () => {
        expect(rule(':root[data-handheld] .octane-handheld-drawer__action-label')).toMatch(/max-height: 2\.8em;/);
    });
});
