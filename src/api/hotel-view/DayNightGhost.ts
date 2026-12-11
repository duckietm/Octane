/**
 * The ghost that drifts past the day and night hotel in the dead of night. It is drawn here, pixel by pixel, in the
 * hotel's own style (dark outline, flat colours, a shaded side): a round sheet ghost with two small arms and a tail
 * that trails behind it and handed to the view as one small SVG picture, so
 * it needs no file on the asset server.
 */

/** One pixel per character: `.` nothing, the others a colour of DAY_NIGHT_GHOST_COLORS. It looks left, the way it flies. */
export const DAY_NIGHT_GHOST_PIXELS: ReadonlyArray<string> = [
    '............oooooo............',
    '..........oohhwssdoo..........',
    '........oohhhhwwwssdoo........',
    '.......ohhhhwwwwwwwssdo.......',
    '.......ohhwwwwwwwwwssdo.......',
    '......ohhwwwwwwwwwwwssdo......',
    '.....ohhwwwwwwwwwwwwwssdo.....',
    '.....ohhwwwwwwwwwwwwwssdo.....',
    '.....ohhwewwwwwwewwwwssdo.....',
    '....owwwegewwwwegewwwwssdo....',
    '....owwweeewwwweeewwwwssdo....',
    '....owwweeewwwweeewwwwssdo....',
    '...oowwwwewwwwwwewwwwwssdo....',
    '.oowwwwwwwwwwwwwwwwwwwssdo....',
    'owwwwwbbwwwwwwwwwwbbwwssdoo...',
    'osswwwwwwwwwmmmwwwwwwwwwssdo..',
    'odssswwwwwwwmpmwwwwwwwsssssdo.',
    '.oodswwwwwwwwwwwwwwwwwsssssddo',
    '...oowwwwwwwwwwwwwwwwwssddddo.',
    '....osswwwwwwwwwwwwwwsssdooo..',
    '....odsswwwwwwwwwwwwwsssdo....',
    '.....oossswwwwwwwwwwwwsddo....',
    '.......odsswwwwwwwwwwssdo.....',
    '........oossswwwwwwwwssdo.....',
    '..........odssswwwwwwwssdo....',
    '...........oodsssswwwwssdo....',
    '.............ooddssswwssdo....',
    '...............ooodssssssdo...',
    '..................ooddsssdo...',
    '....................ooodddo...',
    '.......................ooo....'
];

export const DAY_NIGHT_GHOST_COLORS: Readonly<Record<string, string>> = {
    // Outline, then the sheet from its lit top left to its shaded right side.
    o: '#141c31',
    h: '#ffffff',
    w: '#eef4ff',
    s: '#c3d2ee',
    d: '#97abd3',
    // Eyes with a glint, mouth with a tongue, blushing cheeks.
    e: '#101624',
    g: '#ffffff',
    m: '#27314f',
    p: '#e2788f',
    b: '#f6b9c8'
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
