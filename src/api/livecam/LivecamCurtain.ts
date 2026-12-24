/** The curtain between two livecam rooms: floor tiles that grow over the picture in a slanted wave, and shrink away again. */

/** How long the wave takes to cross the screen. */
export const LIVECAM_CURTAIN_MS = 750;
/** The part of that time one tile takes. */
const TILE_PART = 0.4;

export interface LivecamCurtainTile {
    x: number;
    y: number;
    /** When its turn comes, 0..1: top left first, bottom right last. */
    turn: number;
    /** 0 is away, 1 covers its place. */
    size: number;
}

/** A floor tile is twice as wide as high; a large screen gets larger ones. */
export const livecamCurtainTileWidth = (width: number): number => (width > 720 ? 128 : 64);

/** Tiles that together cover the whole screen, as a room's floor does. */
export const livecamCurtainTiles = (width: number, height: number, size: number): LivecamCurtainTile[] => {
    const tiles: LivecamCurtainTile[] = [];

    if (!(width > 0) || !(height > 0)) return tiles;

    const tileWidth = livecamCurtainTileWidth(width);
    const rowHeight = tileWidth / 4;

    for (let row = 0; (row - 1) * rowHeight < height; row++) {
        for (let x = row % 2 ? tileWidth / 2 : 0; x - tileWidth / 2 < width; x += tileWidth) {
            const y = row * rowHeight;

            tiles.push({ x, y, turn: Math.min(1, (x / width + y / height) / 2), size });
        }
    }

    return tiles;
};

/**
 * Moves every tile to where it is at `time` (0..1) of the wave; true once the wave is over. A tile never goes back, so
 * a curtain that must close while it was still opening goes on from where it was.
 */
export const moveLivecamCurtain = (tiles: LivecamCurtainTile[], closing: boolean, time: number): boolean => {
    for (const tile of tiles) {
        const part = Math.min(1, Math.max(0, (time - tile.turn * (1 - TILE_PART)) / TILE_PART));
        const eased = time >= 1 ? 1 : 1 - (1 - part) ** 3;

        tile.size = closing ? Math.max(tile.size, eased) : Math.min(tile.size, 1 - eased);
    }

    return time >= 1;
};
