import { describe, expect, it } from 'vitest';
import { DAY_NIGHT_GHOST_COLORS, DAY_NIGHT_GHOST_IMAGE, DAY_NIGHT_GHOST_PIXELS, DAY_NIGHT_GHOST_SIZE, getDayNightGhostSvg } from './DayNightGhost';

describe('the ghost of the day and night hotel', () => {
    it('is a rectangle of known colours', () => {
        for (const row of DAY_NIGHT_GHOST_PIXELS) {
            expect(row).toHaveLength(DAY_NIGHT_GHOST_SIZE.width);

            for (const pixel of row) expect(pixel === '.' || pixel in DAY_NIGHT_GHOST_COLORS).toBe(true);
        }
    });

    it('has a closed outline: no body pixel touches the edge of the picture or an empty pixel', () => {
        const at = (x: number, y: number) => DAY_NIGHT_GHOST_PIXELS[y]?.[x] ?? '.';

        DAY_NIGHT_GHOST_PIXELS.forEach((row, y) =>
            [...row].forEach((pixel, x) => {
                if (pixel === '.' || pixel === 'o') return;

                for (const [dx, dy] of [
                    [1, 0],
                    [-1, 0],
                    [0, 1],
                    [0, -1]
                ])
                    expect(at(x + dx, y + dy), `${x},${y}`).not.toBe('.');
            })
        );
    });

    it('becomes one crisp SVG picture that covers every pixel once', () => {
        const svg = getDayNightGhostSvg();
        const covered = [...svg.matchAll(/width="(\d+)" height="1"/g)].reduce((sum, match) => sum + Number(match[1]), 0);
        const drawn = DAY_NIGHT_GHOST_PIXELS.join('').replaceAll('.', '').length;

        expect(svg).toContain('shape-rendering="crispEdges"');
        expect(covered).toBe(drawn);
        expect(DAY_NIGHT_GHOST_IMAGE.startsWith('data:image/svg+xml,')).toBe(true);
    });
});
