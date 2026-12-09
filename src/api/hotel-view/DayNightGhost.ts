/**
 * The ghost that drifts past the day and night hotel in the dead of night. It is drawn here, pixel by pixel, in the
 * hotel's own style (dark outline, flat colours, a shaded side) and handed to the view as one small SVG picture, so
 * it needs no file on the asset server.
 */

/** One pixel per character: `.` nothing, the others a colour of DAY_NIGHT_GHOST_COLORS. It looks left, the way it flies. */
export const DAY_NIGHT_GHOST_PIXELS: ReadonlyArray<string> = [
    '......oooooooo......',
    '....oohhwwwwwwoo....',
    '...ohhwwwwwwwwwso...',
    '..ohwwwwwwwwwwwsso..',
    '.ohwwwwwwwwwwwwwsso.',
    '.owwwwwwwwwwwwwwssdo',
    'owweewwweewwwwwwssdo',
    'oweeeewweeeewwwwssdo',
    'oweeeewweeeewwwwssdo',
    'owweewwweewwwwwwssdo',
    'owwwwwwwwwwwwwwwssdo',
    'owwwwmmmmwwwwwwwssdo',
    'owwwwmppmwwwwwwwssdo',
    'owwwwwmmwwwwwwwwssdo',
    'owwwwwwwwwwwwwwwssdo',
    'owwwwwwwwwwwwwwwssdo',
    'owwwwwwwwwwwwwwsssdo',
    'owwwwwwwwwwwwwwsssdo',
    'owwwwwwwwwwwwwwsssdo',
    'owwwowwwwowwwwosssdo',
    'owwo.owwo.owwo.ossdo',
    '.oo...oo...oo...ooo.'
];

export const DAY_NIGHT_GHOST_COLORS: Readonly<Record<string, string>> = {
    o: '#1c2740',
    h: '#ffffff',
    w: '#eef4ff',
    s: '#c3d2ee',
    d: '#97abd3',
    e: '#101624',
    m: '#27314f',
    p: '#e2788f'
};

export const DAY_NIGHT_GHOST_SIZE = { width: DAY_NIGHT_GHOST_PIXELS[0].length, height: DAY_NIGHT_GHOST_PIXELS.length } as const;

/** The ghost as an SVG document: one rectangle per run of pixels of one colour, edges kept crisp. */
export const getDayNightGhostSvg = (): string =>
{
    const rects: string[] = [];

    DAY_NIGHT_GHOST_PIXELS.forEach((row, y) =>
    {
        let x = 0;

        while(x < row.length)
        {
            const pixel = row[x];
            let end = x + 1;

            while(end < row.length && row[end] === pixel) end++;

            const color = DAY_NIGHT_GHOST_COLORS[pixel];

            if(color) rects.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${color}"/>`);

            x = end;
        }
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DAY_NIGHT_GHOST_SIZE.width} ${DAY_NIGHT_GHOST_SIZE.height}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
};

/** The ghost as a picture address for CSS or an `<img>`. */
export const DAY_NIGHT_GHOST_IMAGE = `data:image/svg+xml,${encodeURIComponent(getDayNightGhostSvg())}`;
