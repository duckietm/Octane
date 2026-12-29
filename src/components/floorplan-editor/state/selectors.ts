import { COLORMAP, HEIGHT_BRUSH_MAX, HEIGHT_BRUSH_MIN, HEIGHT_SCHEME } from './constants';
import type { Tile } from './types';

/** How many tiles the floor has. */
export const areaCount = (tiles: Tile[][]): number => tiles.reduce((total, row) => total + row.filter((tile) => !tile.blocked).length, 0);

/** The colour of a tile with furni on it: the hue of its height, at AIR's 33 % saturation and 40 % lightness. */
const dullHex = (hex: string): string => {
    const [r, g, b] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);

    if (!range) return hex;

    const hue = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range;
    const channel = (offset: number): string => {
        const k = (offset + hue * 2 + 12) % 12;
        const value = 0.4 - 0.33 * 0.4 * Math.max(-1, Math.min(k - 3, 9 - k, 1));

        return Math.floor(value * 255)
            .toString(16)
            .padStart(2, '0');
    };

    return `${channel(0)}${channel(8)}${channel(4)}`;
};

export const tileFill = (tile: Tile): string => {
    const ch = tile.blocked ? 'x' : HEIGHT_SCHEME.charAt(Math.max(HEIGHT_BRUSH_MIN, Math.min(HEIGHT_BRUSH_MAX, tile.h)) + 1);
    const hex = (COLORMAP as Record<string, string>)[ch] ?? '101010';

    return `#${tile.occupied && !tile.blocked ? dullHex(hex) : hex}`;
};
