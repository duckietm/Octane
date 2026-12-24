import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/css/room/WiredLeaderboard.css'), 'utf8');

describe('wired leaderboard heads', () => {
    it('sizes the shared 90x130 avatar box to the row slot, or the centred head falls outside it', () => {
        const rule = css.match(/\.octane-wired-leaderboard__face \.avatar-image\s*\{([^}]*)\}/)?.[1] ?? '';

        expect(rule).toMatch(/width:\s*100%/);
        expect(rule).toMatch(/height:\s*100%/);
    });
});
