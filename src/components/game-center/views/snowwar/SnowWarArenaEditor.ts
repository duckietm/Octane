import { isSnowWarFloorTile, type SnowWarEditorTile } from './SnowWarEditorTools';

/** The in-arena layout editor: its item and gesture types, the preview walker's steps and path finding, and the palette. */

export interface EditItem {
    name: string;
    x: number;
    y: number;
    rotation: number;
    imageUrl: string;
    offsetZ: number;
    width?: number;
    length?: number;
    state: number;
    stateCount?: number;
    walkableHeight?: number;
}

export const SNOWWAR_EDITOR_MAX_ITEMS = 2048;

export interface EditorGesture {
    mode: 'paint' | 'area';
    start: SnowWarEditorTile;
    end: SnowWarEditorTile;
}

// Editor preview walker: a purely client-side avatar you can stroll around the
// arena while editing (no server / game simulation involved), to test the
// layout. It steps one tile every SNOWWAR_EDITOR_STEP_MS.
export const SNOWWAR_EDITOR_STEP_MS = 260;

export interface EditorWalk {
    path: { x: number; y: number }[];
    startMs: number;
    endDir: number;
}

// Tile delta -> Habbo 8-direction (0 N .. 7 NW; +x = E, +y = S on the grid).
export const tileDirection = (dx: number, dy: number): number => {
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    if (sx === 0 && sy > 0) return 4;
    if (sx > 0 && sy > 0) return 3;
    if (sx > 0 && sy === 0) return 2;
    if (sx > 0 && sy < 0) return 1;
    if (sx === 0 && sy < 0) return 0;
    if (sx < 0 && sy < 0) return 7;
    if (sx < 0 && sy === 0) return 6;
    if (sx < 0 && sy > 0) return 5;
    return 4;
};

// Breadth-first shortest walk over every non-void floor-plan height, 8-way but
// never cutting a diagonal through a void corner. Returns the tile path
// (including the start) or null when the target is void / unreachable.
export const findEditorPath = (
    rows: string[],
    from: { x: number; y: number },
    to: { x: number; y: number },
    width: number,
    height: number,
    blocked?: Set<number>
): { x: number; y: number }[] | null => {
    const walkable = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < width && y < height && isSnowWarFloorTile(rows[y]?.charAt(x)) && !blocked?.has(y * width + x);
    if (!walkable(from.x, from.y) || !walkable(to.x, to.y)) return null;
    if (from.x === to.x && from.y === to.y) return [from];

    const key = (x: number, y: number) => y * width + x;
    const prev = new Map<number, number>();
    const seen = new Set<number>([key(from.x, from.y)]);
    const queue: { x: number; y: number }[] = [from];
    const steps = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
        { dx: 1, dy: 1 },
        { dx: 1, dy: -1 },
        { dx: -1, dy: 1 },
        { dx: -1, dy: -1 }
    ];

    while (queue.length) {
        const cur = queue.shift();
        if (cur.x === to.x && cur.y === to.y) {
            const path: { x: number; y: number }[] = [];
            let cx = cur.x;
            let cy = cur.y;
            let k = key(cx, cy);
            for (;;) {
                path.unshift({ x: cx, y: cy });
                if (cx === from.x && cy === from.y) break;
                k = prev.get(k);
                cx = k % width;
                cy = Math.floor(k / width);
            }
            return path;
        }
        for (const s of steps) {
            const nx = cur.x + s.dx;
            const ny = cur.y + s.dy;
            if (!walkable(nx, ny)) continue;
            // No diagonal corner-cutting: both orthogonal neighbours must be open.
            if (s.dx !== 0 && s.dy !== 0 && (!walkable(cur.x + s.dx, cur.y) || !walkable(cur.x, cur.y + s.dy))) continue;
            const nk = key(nx, ny);
            if (seen.has(nk)) continue;
            seen.add(nk);
            prev.set(nk, key(cur.x, cur.y));
            queue.push({ x: nx, y: ny });
        }
    }
    return null;
};

// Placeable classnames for the in-arena editor, mirroring the server's
// SnowWarItemProperties registry.
export const EDITOR_PALETTE = [
    'sw_tree1',
    'sw_tree2',
    'sw_tree3',
    'sw_tree4',
    'block_basic',
    'block_basic2',
    'block_basic3',
    'block_small',
    'block_ice',
    'block_ice2',
    'block_arch1',
    'block_arch2',
    'block_arch3',
    'block_arch1b',
    'block_arch2b',
    'block_arch3b',
    'block_water1',
    'block_water2',
    'block_water3',
    'obst_snowman',
    'obst_duck',
    'sw_fence',
    'sw_fence2'
];
