import { describe, expect, it } from 'vitest';
import { livecamCurtainTiles, livecamCurtainTileWidth, moveLivecamCurtain } from './LivecamCurtain';

describe('LivecamCurtain', () => {
    it('leaves no hole on any screen', () => {
        for (const [width, height] of [
            [320, 480],
            [721, 333],
            [1280, 720],
            [2560, 1440]
        ]) {
            const half = livecamCurtainTileWidth(width) / 2;
            const tiles = livecamCurtainTiles(width, height, 1);

            for (let x = 0; x <= width; x += 13) {
                for (let y = 0; y <= height; y += 13) {
                    expect(tiles.some((tile) => Math.abs(x - tile.x) / half + Math.abs(y - tile.y) / (half / 2) <= 1.0001)).toBe(true);
                }
            }
        }

        expect(livecamCurtainTiles(0, 0, 1)).toEqual([]);
    });

    it('closes and opens from the top left to the bottom right', () => {
        const tiles = livecamCurtainTiles(1280, 720, 0);
        const first = tiles[0];
        const last = tiles[tiles.length - 1];

        expect(moveLivecamCurtain(tiles, true, 0.4)).toBe(false);
        expect(first.size).toBe(1);
        expect(last.size).toBe(0);
        expect(moveLivecamCurtain(tiles, true, 1)).toBe(true);
        expect(tiles.every((tile) => tile.size === 1)).toBe(true);

        moveLivecamCurtain(tiles, false, 0.4);
        expect(first.size).toBe(0);
        expect(last.size).toBe(1);
        moveLivecamCurtain(tiles, false, 1);
        expect(tiles.every((tile) => tile.size === 0)).toBe(true);
    });

    it('goes on from where it was when it must close again halfway', () => {
        const tiles = livecamCurtainTiles(1280, 720, 1);

        moveLivecamCurtain(tiles, false, 0.5);
        const before = tiles.map((tile) => tile.size);

        moveLivecamCurtain(tiles, true, 0.1);
        expect(tiles.every((tile, index) => tile.size >= before[index])).toBe(true);
    });
});
