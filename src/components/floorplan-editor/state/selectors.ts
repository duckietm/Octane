import { COLORMAP, HEIGHT_SCHEME } from './constants';
import type { Tile } from './types';

export const areaCount = (tiles: Tile[][]): { total: number; walkable: number } => {
    let total = 0;
    let walkable = 0;
    for (const row of tiles) {
        for (const tile of row) {
            if (tile.blocked) continue;
            total++;
            walkable++;
        }
    }
    return { total, walkable };
};

export const tileFill = (tile: Tile): string => {
    const ch = tile.blocked ? 'x' : HEIGHT_SCHEME.charAt(Math.max(0, Math.min(26, tile.h)) + 1);
    const hex = (COLORMAP as Record<string, string>)[ch] ?? '101010';
    return `#${hex}`;
};
