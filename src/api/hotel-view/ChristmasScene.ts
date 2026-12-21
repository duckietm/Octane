/**
 * The Christmas decoration of the hotel view (scene editor switch, `christmasEnabled`): falling snow in three depths,
 * a string of lights along the top, a snow drift that builds up along the bottom and a sleigh that crosses the sky now
 * and then, all as pixel art in the hotel's own style (pixels of 2 x 2 CSS px, dark outlines, flat colours). Everything
 * here is plain maths and pixel maps, so it is tested without PixiJS; `HotelChristmasScene` draws it.
 */

/** The size of one art pixel, in CSS px. */
export const CHRISTMAS_PIXEL = 2;

export type ChristmasRandom = () => number;

/** A snowflake. Depth 0 is far (small, slow, faint), 2 is near (big, quick, bright). */
export interface IChristmasFlake {
    x: number;
    y: number;
    radius: number;
    speed: number;
    sway: number;
    swaySpeed: number;
    phase: number;
    depth: number;
    alpha: number;
}

const DEPTHS = [
    { radius: [1, 1.8], speed: [18, 30], alpha: [0.45, 0.65], sway: [6, 12] },
    { radius: [1.8, 2.8], speed: [32, 52], alpha: [0.65, 0.85], sway: [10, 20] },
    { radius: [2.8, 4.2], speed: [55, 85], alpha: [0.85, 1], sway: [16, 30] }
] as const;

const between = (range: readonly [number, number], random: ChristmasRandom) => range[0] + (range[1] - range[0]) * random();

/** How many flakes a view of this size gets: about one per 7000 px², 40 to 240; a fifth of that, standing still, with reduced motion. */
export const christmasFlakeCount = (width: number, height: number, reducedMotion = false): number => {
    if (width <= 0 || height <= 0) return 0;

    const count = Math.max(40, Math.min(240, Math.round((width * height) / 7000)));

    return reducedMotion ? Math.round(count / 5) : count;
};

/** A new flake: anywhere on the view (`anywhere`, at the start) or just above its top edge. Half the flakes are far ones. */
export const createChristmasFlake = (width: number, height: number, random: ChristmasRandom, anywhere = false): IChristmasFlake => {
    const roll = random();
    const depth = roll < 0.5 ? 0 : roll < 0.82 ? 1 : 2;
    const look = DEPTHS[depth];
    const radius = between(look.radius, random);

    return {
        x: random() * width,
        y: anywhere ? random() * height : -radius * 2 - random() * 40,
        radius,
        speed: between(look.speed, random),
        sway: between(look.sway, random),
        swaySpeed: 0.6 + random() * 0.9,
        phase: random() * Math.PI * 2,
        depth,
        alpha: between(look.alpha, random)
    };
};

/** The wind: a slow push one way and back, and now and then a gust (christmasGust), strongest on near flakes. Pixels a second. */
export const christmasWind = (timeSeconds: number): number =>
    Math.sin(timeSeconds * 0.11) * 14 + Math.sin(timeSeconds * 0.37 + 1.3) * 6 + christmasGust(timeSeconds) * 90;

/**
 * Moves a flake on by `deltaSeconds`. Returns false once it has left the view at the bottom, so the caller gives it a
 * new start above the top. A flake blown off one side comes back in at the other.
 */
export const stepChristmasFlake = (flake: IChristmasFlake, deltaSeconds: number, timeSeconds: number, width: number, height: number): boolean => {
    const wind = christmasWind(timeSeconds) * (0.5 + flake.depth * 0.35);

    flake.y += flake.speed * deltaSeconds;
    flake.x += (wind + Math.cos(timeSeconds * flake.swaySpeed + flake.phase) * flake.sway) * deltaSeconds;

    const margin = flake.radius * 2;

    if (flake.x < -margin) flake.x += width + margin * 2;
    else if (flake.x > width + margin) flake.x -= width + margin * 2;

    return flake.y <= height + margin;
};

/** One bulb of the string of lights. */
export interface IChristmasBulb {
    x: number;
    y: number;
    color: number;
    index: number;
}

/** Red, green, gold, blue and pink, as on an old-fashioned string. */
export const CHRISTMAS_BULB_COLORS = [0xff3b3b, 0x3bd45a, 0xffc93b, 0x3b8cff, 0xff6bd0] as const;

/** The string of lights: swags from `top` sagging `sag` px between the hooks, a bulb about every `spacing` px. */
export interface IChristmasGarland {
    hooks: { x: number; y: number }[];
    swags: { fromX: number; toX: number; y: number; sag: number }[];
    bulbs: IChristmasBulb[];
}

export const christmasGarland = (width: number, top = 6, swagWidth = 180, sag = 26, spacing = 30): IChristmasGarland => {
    const garland: IChristmasGarland = { hooks: [], swags: [], bulbs: [] };

    if (width <= 0) return garland;

    const count = Math.max(1, Math.round(width / swagWidth));
    const span = width / count;
    const perSwag = Math.max(2, Math.round(span / spacing));

    for (let swag = 0; swag <= count; swag++) garland.hooks.push({ x: swag * span, y: top });

    for (let swag = 0; swag < count; swag++) {
        const fromX = swag * span;

        garland.swags.push({ fromX, toX: fromX + span, y: top, sag });

        // The bulbs hang between the hooks, not on them.
        for (let step = 1; step < perSwag; step++) {
            const t = step / perSwag;
            const index = garland.bulbs.length;

            garland.bulbs.push({
                x: fromX + span * t,
                y: top + christmasSwagDrop(t, sag),
                color: CHRISTMAS_BULB_COLORS[index % CHRISTMAS_BULB_COLORS.length],
                index
            });
        }
    }

    return garland;
};

/** How far below its hooks the wire hangs at `t` (0 to 1 along the swag): a parabola, deepest in the middle. */
export const christmasSwagDrop = (t: number, sag: number): number => 4 * sag * t * (1 - t);

/**
 * How brightly a bulb burns (0.25 to 1). The string changes its pattern every 8 seconds: a soft twinkle, a chase
 * along the string, and every other colour blinking in turn. With reduced motion the bulbs stay lit.
 */
export const christmasBulbBrightness = (index: number, timeSeconds: number, reducedMotion = false): number => {
    if (reducedMotion) return 1;

    const pattern = Math.floor(timeSeconds / 8) % 3;
    let wave: number;

    if (pattern === 0) wave = 0.5 + 0.5 * Math.sin(timeSeconds * 2.4 + index * 1.7);
    else if (pattern === 1) wave = Math.max(0, Math.cos((timeSeconds * 6 - index) * 0.9)) ** 3;
    else wave = (Math.floor(timeSeconds * 1.5) + index) % 2 === 0 ? 1 : 0.1;

    return 0.25 + 0.75 * wave;
};

/**
 * The snow bank along the bottom: its height in art pixels for every art-pixel column. It is a row of round mounds
 * (half ellipses of different widths and heights) on a low base, so it has the soft humps of real piled-up snow.
 */
export const christmasSnowBankHeights = (columns: number, random: ChristmasRandom): number[] => {
    const count = Math.max(1, columns);
    const heights = new Array<number>(count).fill(5);
    let center = -10 + random() * 10;

    while (center < count + 20) {
        const radius = 14 + random() * 30;
        const height = 6 + random() * 10;

        for (let column = Math.max(0, Math.floor(center - radius)); column <= Math.min(count - 1, Math.ceil(center + radius)); column++) {
            const along = (column - center) / radius;

            if (Math.abs(along) < 1) heights[column] = Math.max(heights[column], 3 + height * Math.sqrt(1 - along * along));
        }

        // Far enough apart that every mound keeps its own round top, with a dip between them.
        center += radius * (1.1 + random() * 0.6);
    }

    return heights.map((value) => Math.round(value));
};

/** One coloured stretch of a snow bank column, in art pixels from the column's top (0 = its top pixel). */
export interface IChristmasSnowRun {
    from: number;
    to: number;
    color: string;
}

/**
 * How one column of the snow bank is painted, top to bottom, lit from the upper left: on a side rising to the right the
 * crest is two rows of white; on a side falling away it is shaded, the deeper the steeper the slope, so the shadow's
 * edge runs diagonally down the mound. Under that the bright body, a dithered row, the cool blue snow near the ground
 * and a deep blue base line.
 */
export const christmasSnowColumn = (heights: ReadonlyArray<number>, column: number): IChristmasSnowRun[] => {
    const height = heights[column] ?? 0;

    if (height <= 0) return [];

    const slope = (heights[column - 3] ?? height) - (heights[column + 3] ?? height);
    const coolFrom = Math.max(2, height - 4);
    const colors = new Array<string>(height).fill('v');

    if (slope < -1) colors.fill('w', 0, Math.min(2, height));
    else if (slope > 1) colors.fill('S', 0, Math.min(coolFrom, Math.round(slope * 1.5)));
    else colors[0] = 'w';

    if (slope > 1) colors[0] = 'i';

    for (let row = coolFrom; row < height - 1; row++) {
        colors[row] = row === coolFrom && column % 2 === 1 && colors[row] === 'v' ? 'v' : 'S';
    }

    if (height > 1) colors[height - 1] = 'D';

    const runs: IChristmasSnowRun[] = [];

    colors.forEach((color, row) => {
        const last = runs[runs.length - 1];

        if (last && last.color === color && last.to === row) last.to = row + 1;
        else runs.push({ from: row, to: row + 1, color });
    });

    return runs;
};

/** Glints on the snow bank: about one every 30 art pixels, on its crest. */
export const christmasSnowGlints = (heights: ReadonlyArray<number>, random: ChristmasRandom): { column: number; phase: number }[] => {
    const glints: { column: number; phase: number }[] = [];

    for (let column = 4; column < heights.length - 4; column += 20 + Math.floor(random() * 20)) {
        glints.push({ column, phase: random() * Math.PI * 2 });
    }

    return glints;
};

/** How much of its full depth the drift has: it builds up over the first `buildSeconds`, eased out. */
export const christmasDriftGrowth = (timeSeconds: number, buildSeconds = 25, reducedMotion = false): number => {
    if (reducedMotion || buildSeconds <= 0) return 1;

    const t = Math.max(0, Math.min(1, timeSeconds / buildSeconds));

    return 0.25 + 0.75 * (1 - (1 - t) ** 3);
};

/** Where the sleigh is: it crosses once every `periodSeconds`, taking `crossSeconds`, on a gentle arc high in the sky. */
export interface IChristmasSleigh {
    visible: boolean;
    x: number;
    y: number;
    /** True when it flies to the left (every other crossing). */
    leftward: boolean;
}

export const christmasSleigh = (
    timeSeconds: number,
    width: number,
    height: number,
    periodSeconds = 45,
    crossSeconds = 11,
    firstSeconds = 6
): IChristmasSleigh => {
    const hidden: IChristmasSleigh = { visible: false, x: 0, y: 0, leftward: false };

    if (width <= 0 || height <= 0 || timeSeconds < firstSeconds) return hidden;

    const since = timeSeconds - firstSeconds;
    const crossing = Math.floor(since / periodSeconds);
    const into = since - crossing * periodSeconds;

    if (into > crossSeconds) return hidden;

    const t = into / crossSeconds;
    const leftward = crossing % 2 === 1;
    const margin = 160;
    const along = -margin + (width + margin * 2) * t;
    const top = height * 0.12;
    const lift = height * 0.08;
    const y = top + lift * (1 - Math.sin(Math.PI * t)) + Math.sin(t * Math.PI * 6) * 4;
    return { visible: true, x: leftward ? width - along : along, y, leftward };
};

/** Pixel maps: one pixel per character, `.` nothing, the others a colour of CHRISTMAS_PIXEL_COLORS. */
export type ChristmasPixelMap = ReadonlyArray<string>;

export const CHRISTMAS_PIXEL_COLORS: Readonly<Record<string, number>> = {
    // Outline, snow and ice.
    o: 0x18203a,
    w: 0xffffff,
    i: 0xdcecff,
    l: 0x9fc4ec,
    // The snow bank: body, shade and deep base.
    v: 0xf4f9ff,
    S: 0xc9ddf3,
    D: 0x9dbde3,
    // Santa and the sleigh.
    r: 0xe0363c,
    R: 0x9c1f2b,
    s: 0xf6c9a2,
    g: 0xf2c94c,
    G: 0xb98a1c,
    p: 0x3e9a46,
    P: 0x26682e,
    // The reindeer.
    b: 0x9a6534,
    B: 0x63401f,
    t: 0xe9d3b0,
    n: 0xff2a2a,
    // The metal caps of the bulbs.
    c: 0x8d93a1,
    // The tree's star, wrapping paper; `x` is a light spot on the tree (drawn as the
    // tree's dark green, the light itself is a sprite of its own).
    y: 0xfff096,
    u: 0x3c6ed2,
    U: 0x23468c,
    m: 0xc83ca0,
    M: 0x821e64,
    x: 0x26682e,
    // The lit side of the tree.
    h: 0x60be60
};

/** Snowflakes per depth: a single pixel far away, a small cross, and a six-armed flake close by. */
export const CHRISTMAS_FLAKE_PIXELS: ReadonlyArray<ChristmasPixelMap> = [['w'], ['.i.', 'iwi', '.i.'], ['w.i.w', '.iwi.', 'iwwwi', '.iwi.', 'w.i.w']];

/** The same picture with a one-pixel dark outline around it (one pixel bigger on every side), as the hotel's art has. */
export const outlineChristmasPixels = (map: ChristmasPixelMap, outline = 'o'): string[] => {
    const height = map.length + 2;
    const width = (map[0]?.length ?? 0) + 2;
    const at = (x: number, y: number) => map[y - 1]?.[x - 1] ?? '.';

    return Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x) => {
            const own = at(x, y);

            if (own !== '.') return own;

            const touches = at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.';

            return touches ? outline : '.';
        }).join('')
    );
};

/** A pixel map as horizontal runs of one colour, so it is drawn with a rectangle per run instead of one per pixel. */
export const christmasPixelRuns = (map: ChristmasPixelMap): { x: number; y: number; width: number; color: string }[] => {
    const runs: { x: number; y: number; width: number; color: string }[] = [];

    map.forEach((row, y) => {
        let x = 0;

        while (x < row.length) {
            const color = row[x];
            let end = x + 1;

            while (end < row.length && row[end] === color) end++;

            if (color !== '.') runs.push({ x, y, width: end - x, color });

            x = end;
        }
    });

    return runs;
};

/** A bulb's colour as it burns: the full colour at brightness 1, darkened towards a third of it as it dims. */
export const christmasDimColor = (color: number, brightness: number): number => {
    const factor = 0.3 + 0.7 * Math.max(0, Math.min(1, brightness));
    const channel = (shift: number) => Math.round(((color >> shift) & 0xff) * factor);

    return (channel(16) << 16) | (channel(8) << 8) | channel(0);
};

/** An icicle hanging under the string of lights: its top middle and its length, in art pixels. */
export interface IChristmasIcicle {
    x: number;
    y: number;
    length: number;
}

/**
 * Icicles along the wire, about every `spacing` px, never right under a bulb or a hook. Their tops sit on the wire (in
 * whole art pixels) and they are 2 to 6 art pixels long.
 */
export const christmasIcicles = (garland: IChristmasGarland, random: ChristmasRandom, spacing = 9): IChristmasIcicle[] => {
    const icicles: IChristmasIcicle[] = [];
    const clear = (x: number) => garland.bulbs.every((bulb) => Math.abs(bulb.x - x) > 7) && garland.hooks.every((hook) => Math.abs(hook.x - x) > 4);

    for (const swag of garland.swags) {
        const span = swag.toX - swag.fromX;

        for (let x = swag.fromX + spacing / 2; x < swag.toX; x += spacing) {
            const jitteredX = x + (random() - 0.5) * 4;

            if (!clear(jitteredX) || random() < 0.35) continue;

            const t = (jitteredX - swag.fromX) / span;
            const snapped = Math.round(jitteredX / CHRISTMAS_PIXEL) * CHRISTMAS_PIXEL;

            icicles.push({
                x: snapped,
                y: Math.round((swag.y + christmasSwagDrop(t, swag.sag)) / CHRISTMAS_PIXEL) * CHRISTMAS_PIXEL + CHRISTMAS_PIXEL,
                length: 2 + Math.floor(random() * 5)
            });
        }
    }

    return icicles;
};

/** An icicle as a pixel map: two pixels wide (lit left, shaded right) for its top half, then a one-pixel point. */
export const christmasIciclePixels = (length: number): string[] =>
    Array.from({ length: Math.max(1, length) }, (_, row) => (row < Math.ceil(length / 2) ? 'wl' : row < length - 1 ? 'i.' : 'l.'));

/**
 * A Christmas tree with a star, drawn at the same pixel size as Santa's sleigh: five tiers lit from the left (light,
 * middle and dark green), snow on the tops, a gold garland winding down and a light on every `x`.
 */
export const CHRISTMAS_TREE_PIXELS: ChristmasPixelMap = [
    '....................y....................',
    '...................yyy...................',
    '................yyygggyyy................',
    '.................yggggy..................',
    '..................ygggy..................',
    '.................yy...yy.................',
    '.................y.....y.................',
    '...................wwP...................',
    '..................wwwPP..................',
    '.................whppPGP.................',
    '................hhpppPPPP................',
    '...............hgppxpPPPPP...............',
    '..............hGgpppppPPPPP..............',
    '.............hhxpppxppPxPPPP.............',
    '................wwwwwiPPP................',
    '...............wwwpwpPPPPP...............',
    '..............whhppGgpPPPPP..............',
    '.............hhhpppppGgPPPPP.............',
    '............hhhhxpppppPxgPPPP............',
    '...........hhhhpppppppPPPGgPPP...........',
    '..........hhhhppppppppPPPPPGgPP..........',
    '.........hhxhhpxpppxpppxPPPxPPPP.........',
    '..............wwwwwwwiPPPPP..............',
    '.............wwwpppwppPPPPPP.............',
    '............whhhpGgpppPPPPPPP............',
    '...........hhhhppppGgpPPPPPPPP...........',
    '..........hhhhpppppppGgPPPPPPPP..........',
    '.........hhhhxppppppxppGgPPxPPPP.........',
    '........hhhhhppppppppppPPGgPPPPPP........',
    '.......hhhhhhppppppppppPPPPGgPPPPP.......',
    '......hhxhhhxpppxpppxppPxPPPxPPPxPP......',
    '............wwwwwwwwwiPPPPPPP............',
    '...........wwwhppppwppPPPPPPPP...........',
    '..........whhhpGgpppppPPPPPPPPP..........',
    '.........hhhhhpppGgppppPPPPPPPPP.........',
    '........hhhhhppppppGgppPPPPPPPPPP........',
    '.......hhhhxhpppppxppGgPPxPPPPPPPP.......',
    '......hhhhhhpppppppppppGgPPPPPPPPPP......',
    '.....hhhhhhppppppppppppPPGgPPPPPPPPP.....',
    '....hhhhhhhpppppppppppppPPPGgPPPPPPPP....',
    '...hhxhhhxpppxpppxpppxppPxPPPxPPPxPPPP...',
    '..........wwwwwwwwwwwiPPPPPPPPP..........',
    '.........wwwhhpppppwpppPPPPPPPPP.........',
    '........whhhhGgppppppppPPPPPPPPPP........',
    '.......hhhhhhppGgppppppPPPPPPPPPPP.......',
    '......hhhhhhpppppGgppppPPPPPPPPPPPP......',
    '.....hhhhhhppppppppGgppPPPPPPPPPPPPP.....',
    '....hhhhxhhppppxpppppGxpPPPPPxPPPPPPP....',
    '...hhhhhhhpppppppppppppGgPPPPPPPPPPPPP...',
    '..hhhhhhhhppppppppppppppPGgPPPPPPPPPPPP..',
    '.hhhhhhhhpppppppppppppppPPPGgPPPPPPPPPPP.',
    'hhxhhhxhppxpppxpppxpppxpPPxPPPxPPPxPPPxPP',
    '.................BBbbBBB.................',
    '.................BBbbBBB.................',
    '.................BBbbBBB.................',
    '.................BBbbBBB.................'
];

/** A present wrapped in `paper` (with `shade` on its right side), a gold ribbon and bow. */
export const christmasPresentPixels = (paper: string, shade: string): string[] => [
    '.g...g.',
    '..g.g..',
    `${paper.repeat(3)}g${shade.repeat(3)}`,
    `${paper.repeat(3)}g${shade.repeat(3)}`,
    'ggggggg',
    `${paper.repeat(3)}g${shade.repeat(3)}`,
    `${paper.repeat(3)}g${shade.repeat(3)}`
];

/** Where a colour sits in a pixel map, in art pixels. */
export const christmasPixelPositions = (map: ChristmasPixelMap, color: string): { x: number; y: number }[] =>
    map.flatMap((row, y) => [...row].flatMap((pixel, x) => (pixel === color ? [{ x, y }] : [])));

/**
 * A gust of wind: every 32 seconds (the first after 14) the snow is swept sideways for 5 seconds, rising and dying away
 * smoothly. 0 is calm, 1 the height of the gust.
 */
export const christmasGust = (timeSeconds: number, periodSeconds = 32, lengthSeconds = 5, firstSeconds = 14): number => {
    if (timeSeconds < firstSeconds) return 0;

    const into = (timeSeconds - firstSeconds) % periodSeconds;

    return into > lengthSeconds ? 0 : Math.sin((Math.PI * into) / lengthSeconds) ** 2;
};

/** One column of a band of the northern lights: where its curtain hangs, how long it is, its colour mix and strength. */
export interface IChristmasAuroraColumn {
    /** The curtain's bottom edge, in px from the top of the view. */
    bottom: number;
    /** How far the curtain reaches up from its bottom edge, in px. */
    length: number;
    /** 0 is green, 1 is violet. */
    hue: number;
    /** 0 to 1. */
    alpha: number;
}

/**
 * The northern lights: two slow waving curtains high in the sky (`band` 0 and 1), their bottom edges in the top third of
 * the view, rippling and brightening in waves that travel along them.
 */
export const christmasAuroraColumn = (x: number, width: number, height: number, timeSeconds: number, band: number): IChristmasAuroraColumn => {
    const u = width > 0 ? x / width : 0;
    const offset = band * 2.1;
    const wave = Math.sin(u * 5.2 + timeSeconds * 0.23 + offset) * 0.6 + Math.sin(u * 11.7 - timeSeconds * 0.37 + offset * 1.7) * 0.4;
    const bottom = height * (0.2 + band * 0.07) + wave * height * 0.05;
    const length = height * (0.1 + 0.07 * (0.5 + 0.5 * Math.sin(u * 7.3 + timeSeconds * 0.5 + offset)));
    const glow = 0.5 + 0.5 * Math.sin(u * 9.1 - timeSeconds * 0.8 + offset * 2.3);
    const fade = Math.min(1, u * 6, (1 - u) * 6);

    return {
        bottom,
        length,
        hue: Math.max(0, Math.min(1, 0.5 + 0.5 * Math.sin(u * 3.1 + timeSeconds * 0.15 + offset) + band * 0.25)),
        alpha: Math.max(0, fade) * (0.25 + 0.75 * glow ** 2)
    };
};

/** A speck of the glitter the sleigh leaves behind: where it is, how it drifts and how much of its life is left. */
export interface IChristmasGlitter {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    gold: boolean;
}

export const createChristmasGlitter = (x: number, y: number, leftward: boolean, random: ChristmasRandom): IChristmasGlitter => ({
    x: x + (random() - 0.5) * 8,
    y: y + (random() - 0.5) * 6,
    vx: (leftward ? 1 : -1) * (10 + random() * 20),
    vy: 8 + random() * 22,
    life: 1,
    gold: random() < 0.7
});

/** Moves a speck on; it slows, sinks and fades out over 1.6 seconds. Returns false once it is gone. */
export const stepChristmasGlitter = (speck: IChristmasGlitter, deltaSeconds: number): boolean => {
    speck.x += speck.vx * deltaSeconds;
    speck.y += speck.vy * deltaSeconds;
    speck.vx *= 1 - Math.min(1, deltaSeconds * 1.5);
    speck.life -= deltaSeconds / 1.6;

    return speck.life > 0;
};
