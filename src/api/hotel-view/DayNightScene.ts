/**
 * The day and night hotel view: which pictures make up the scene at a given time of day.
 *
 * The scene is a stack of pictures drawn in the coordinates of the hotel artwork (3000 x 1185): a sky, tinted
 * "back" pictures over the sky, the hotel itself, its animated rooms, and "front" / "light" pictures that tint the
 * hotel. Every half hour of the day has its own stack, so the light changes through the day. This file only
 * describes the stacks; `HotelDayNightSceneView` draws them.
 */

/** Size of the hotel artwork; every position below is measured from its top left corner. */
export const DAY_NIGHT_ART_WIDTH = 3000;
export const DAY_NIGHT_ART_HEIGHT = 1185;

export type DayNightBlend =
    | 'normal'
    | 'color'
    | 'color-dodge'
    | 'darken'
    | 'hard-light'
    | 'hue'
    | 'luminosity'
    | 'multiply'
    | 'overlay'
    | 'screen'
    | 'soft-light';

export interface DayNightLayer {
    /** Picture, relative to the scene's asset folder. */
    image: string;
    x: number;
    y: number;
    width: number;
    height: number;
    blend: DayNightBlend;
    opacity: number;
    brightness: number;
}

/** The two looks of the hotel and its rooms: lit by the sun, or by its own lamps. */
export type DayNightLook = 'day' | 'night';

export interface DayNightScene {
    look: DayNightLook;
    /** Sky first, then the pictures that tint it; all behind the hotel. */
    behind: DayNightLayer[];
    hotel: DayNightLayer;
    /** Animations standing on the hotel, under the rooms (the open door at night). */
    doors: DayNightLayer[];
    /** Pictures that tint the hotel and its rooms, bottom to top. */
    tints: DayNightLayer[];
}

export type DayNightRoomId = 'rooftop' | 'rooftopPool' | 'pool' | 'picnic' | 'peaceful' | 'infobus' | 'lobby';

export interface DayNightRoom {
    id: DayNightRoomId;
    x: number;
    y: number;
    width: number;
    height: number;
    images: Record<DayNightLook, string>;
}

/** The rooms of the hotel that can be clicked, back to front. */
export const DAY_NIGHT_ROOMS: ReadonlyArray<DayNightRoom> = [
    { id: 'rooftop', x: 1373, y: 90, width: 120, height: 164, images: { day: 'common/orange/rooftop.gif', night: 'common/night/night-rooftop.png' } },
    {
        id: 'rooftopPool',
        x: 1525,
        y: 311,
        width: 183,
        height: 164,
        images: { day: 'common/orange/rooftop_pool.gif', night: 'common/night/night-rooftop_pool.gif' }
    },
    { id: 'pool', x: 1633, y: 476, width: 433, height: 361, images: { day: 'common/orange/pool.gif', night: 'common/night/night-pool.gif' } },
    { id: 'picnic', x: 877, y: 488, width: 576, height: 436, images: { day: 'common/orange/picnic.gif', night: 'common/night/night-picnic.gif' } },
    { id: 'peaceful', x: 1728, y: 359, width: 384, height: 269, images: { day: 'common/orange/peacefulpark.gif', night: 'common/night/night-park.png' } },
    { id: 'infobus', x: 1691, y: 332, width: 181, height: 175, images: { day: 'common/orange/infobus.gif', night: 'common/night/night-infobus.gif' } },
    { id: 'lobby', x: 1464, y: 636, width: 73, height: 65, images: { day: 'common/lobby.png', night: 'common/night/night-lobby.png' } }
];

const layer = (
    image: string,
    x: number,
    y: number,
    width: number,
    height: number,
    blend: DayNightBlend = 'normal',
    opacity = 1,
    brightness = 1
): DayNightLayer => ({ image, x, y, width, height, blend, opacity, brightness });

/** The sky pictures are far wider than the hotel, so the sky also fills very wide windows. */
const SKY_BOX = [-2000, -2020, 7120, 3000] as const;

const sky = (name: string) => layer(`stretch/${name}.png`, ...SKY_BOX);

/** Where a 3000 x 3000 back picture stands; the old view used four places for them. */
const BACK_PLACES = {
    low: [-35, -901],
    lowRight: [65, -901],
    middle: [-35, -801],
    high: [175, -701]
} as const;

const back = (name: string, place: keyof typeof BACK_PLACES, blend: DayNightBlend, opacity = 1) =>
    layer(`hours/back/${name}.png`, BACK_PLACES[place][0], BACK_PLACES[place][1], 3000, 3000, blend, opacity);

/** A back picture as large as the sky. */
const wideBack = (name: string, blend: DayNightBlend, opacity = 1) => layer(`hours/back/${name}.png`, ...SKY_BOX, blend, opacity);

const overHotel = (image: string, blend: DayNightBlend, opacity = 1, brightness = 1) =>
    layer(image, 0, 0, DAY_NIGHT_ART_WIDTH, DAY_NIGHT_ART_HEIGHT, blend, opacity, brightness);

/** A shadow picture, laid over the hotel `times` times: every copy darkens it further. */
const front = (name: string, times = 1) => Array.from({ length: times }, () => overHotel(`hours/front/${name}.png`, 'multiply'));

const light = (name: string, blend: DayNightBlend, opacity = 1, brightness = 1) => overHotel(`hours/light/${name}.png`, blend, opacity, brightness);

const HOTEL: Record<DayNightLook, DayNightLayer> = {
    day: overHotel('hotelview-orange.png', 'normal'),
    night: overHotel('common/night/hotelview-night.png', 'normal')
};

const DOOR = layer('common/night/night-door.gif', 1433, 502, 136, 233);
const DOOR_GUESTS = layer('common/night/night-door-2.gif', 1160, 144, 786, 600);

const SKY_NIGHT = sky('stretch_night');
const SKY_DAY = sky('stretch_blue');
const NIGHT_GLOW = back('c', 'low', 'overlay');
const DAY_HAZE = back('ee', 'middle', 'overlay', 0.8);
const NIGHT_LIGHT = light('i', 'multiply', 0.2);

const scene = (look: DayNightLook, behind: DayNightLayer[], tints: DayNightLayer[] = [], doors: DayNightLayer[] = []): DayNightScene => ({
    look,
    behind,
    hotel: HOTEL[look],
    doors,
    tints
});

const NIGHT = scene('night', [SKY_NIGHT, NIGHT_GLOW], [NIGHT_LIGHT], [DOOR]);
const EVENING = scene('night', [SKY_NIGHT, NIGHT_GLOW], [NIGHT_LIGHT], [DOOR, DOOR_GUESTS]);
const DAY = scene('day', [SKY_DAY, DAY_HAZE]);

/** Half hours with a look of their own: sunrise (6:00 - 10:30) and sunset (16:00 - 20:00). Key: hour * 2, plus 1 from :30. */
const TWILIGHT: Readonly<Record<number, DayNightScene>> = {
    12: scene('night', [SKY_NIGHT, back('a', 'low', 'soft-light'), back('a', 'low', 'soft-light')], [light('a', 'overlay'), light('a', 'overlay')]),
    13: scene('day', [SKY_NIGHT, back('a', 'lowRight', 'luminosity', 0.7), back('b', 'middle', 'hard-light', 0.2)], [...front('a'), light('a', 'overlay')]),
    14: scene(
        'day',
        [SKY_NIGHT, back('a', 'lowRight', 'luminosity', 0.7), NIGHT_GLOW, back('b', 'middle', 'hard-light', 0.2)],
        [...front('c'), ...front('b'), light('b', 'overlay')]
    ),
    15: scene(
        'day',
        [SKY_DAY, back('d', 'middle', 'overlay'), back('c', 'middle', 'screen'), back('b', 'middle', 'hard-light', 0.2)],
        [...front('c'), ...front('b'), light('d', 'hard-light', 0.7)]
    ),
    16: scene('day', [SKY_DAY, back('d', 'middle', 'overlay'), DAY_HAZE], [...front('c', 4), light('e', 'multiply')]),
    17: scene('day', [SKY_DAY, back('ee', 'middle', 'overlay', 0.6), back('d', 'middle', 'overlay')], [...front('c', 3), light('f', 'multiply', 0.5)]),
    18: scene(
        'day',
        [SKY_DAY, back('ee', 'middle', 'overlay', 0.4), back('d', 'middle', 'overlay')],
        [...front('d'), light('g', 'darken', 0.1), light('g', 'multiply', 0.4), light('g', 'multiply', 0.4)]
    ),
    19: scene('day', [SKY_DAY, back('e', 'middle', 'overlay'), back('ee', 'middle', 'overlay', 0.2)], [light('g', 'darken', 0.1), light('g', 'multiply', 0.4)]),
    20: scene('day', [SKY_DAY, DAY_HAZE], [NIGHT_LIGHT]),
    32: scene(
        'day',
        [sky('stretch_blue_af_1'), back('f', 'high', 'screen'), back('f', 'high', 'hue')],
        [...front('j'), light('j', 'multiply'), light('j', 'multiply')]
    ),
    33: scene(
        'day',
        [sky('stretch_blue_af_2'), back('g', 'high', 'screen', 0.7), back('g', 'high', 'hue')],
        [...front('j', 2), light('l', 'multiply'), light('l', 'hue')]
    ),
    34: scene(
        'day',
        [sky('stretch_blue_af_3'), back('h', 'high', 'hue'), back('h', 'high', 'color')],
        [...front('j', 4), light('m', 'multiply'), light('m', 'hue')]
    ),
    35: scene('day', [sky('stretch_blue_af_4'), back('h', 'high', 'color')], [...front('j', 6), light('n', 'darken'), light('n', 'multiply')]),
    36: scene(
        'day',
        [sky('stretch_blue_af_5'), back('h', 'high', 'color'), wideBack('na', 'multiply', 0.5)],
        [...front('k'), ...front('j', 5), light('n', 'darken'), light('n', 'hue')]
    ),
    37: scene(
        'day',
        [sky('stretch_blue_af_6'), back('h', 'high', 'color'), wideBack('na', 'multiply', 0.5), wideBack('kkkk', 'screen', 0.2)],
        [...front('k'), ...front('j', 7), light('o', 'hue'), light('o', 'multiply'), light('o', 'darken')]
    ),
    38: scene(
        'day',
        [SKY_NIGHT, NIGHT_GLOW, NIGHT_GLOW, back('h', 'high', 'color'), wideBack('kkkk', 'screen', 0.8)],
        [...front('m', 2), ...front('j', 4), light('p', 'hue'), light('p', 'multiply'), light('p', 'color-dodge', 1, 0.6)]
    ),
    39: scene(
        'day',
        [SKY_NIGHT, back('e', 'middle', 'overlay'), wideBack('kkkk', 'screen', 0.2), back('l', 'high', 'soft-light'), back('l', 'high', 'soft-light')],
        [...front('a'), light('q', 'overlay'), light('q', 'hard-light')]
    )
};

const HALF_HOUR_MS = 30 * 60 * 1000;

/** The half hour of the day a moment falls in: 0 (00:00) to 47 (23:30). */
export const getDayNightSlot = (date: Date): number => date.getHours() * 2 + (date.getMinutes() >= 30 ? 1 : 0);

/** The scene of a half hour of the day (see `getDayNightSlot`). */
export const getDayNightSceneOfSlot = (slot: number): DayNightScene => {
    const twilight = TWILIGHT[slot];

    if (twilight) return twilight;
    if (slot < 12) return NIGHT;
    if (slot < 40) return DAY;

    return EVENING;
};

export const getDayNightScene = (date: Date): DayNightScene => getDayNightSceneOfSlot(getDayNightSlot(date));

/** Milliseconds until the next half hour starts, when the scene has to be looked up again. */
export const getMsUntilNextDayNightSlot = (date: Date): number => {
    const sinceSlotStart = (date.getMinutes() % 30) * 60 * 1000 + date.getSeconds() * 1000 + date.getMilliseconds();

    return HALF_HOUR_MS - sinceSlotStart;
};

/** Every picture a scene needs (hotel, layers and rooms), each once. */
export const getDayNightSceneImages = (value: DayNightScene): string[] => {
    const images = [...value.behind, value.hotel, ...value.doors, ...value.tints].map((entry) => entry.image);

    for (const room of DAY_NIGHT_ROOMS) images.push(room.images[value.look]);

    return [...new Set(images)];
};

/** Address of a scene picture below the configured asset folder. */
export const getDayNightAssetUrl = (baseUrl: string, image: string): string => `${baseUrl.replace(/\/+$/, '')}/${image}`;

/** The room a hotel room opens, from the `hotelview.daynight.rooms` setting; 0 when it opens none. */
export const getDayNightRoomTarget = (rooms: unknown, id: DayNightRoomId): number => {
    if (!rooms || typeof rooms !== 'object') return 0;

    const value = Number((rooms as Record<string, unknown>)[id]);

    return Number.isInteger(value) && value > 0 ? value : 0;
};

/** The part of the artwork a small screen has to show: the hotel with its gardens and pool. */
export const DAY_NIGHT_FOCUS = { x: 850, y: 30, width: 1400, height: 900 } as const;

export interface DayNightFit {
    scale: number;
    /** Where the artwork's top left corner goes inside the box, in box pixels. */
    x: number;
    y: number;
}

/**
 * How to draw the scene in a box smaller than the hotel (a phone): scaled so the whole focus area is seen, centred
 * sideways and standing on the bottom of the box. Never drawn larger than its real size.
 */
export const getDayNightFit = (boxWidth: number, boxHeight: number): DayNightFit => {
    if (!(boxWidth > 0) || !(boxHeight > 0)) return { scale: 1, x: 0, y: 0 };

    const scale = Math.min(1, boxWidth / DAY_NIGHT_FOCUS.width, boxHeight / DAY_NIGHT_FOCUS.height);
    const x = boxWidth / 2 - (DAY_NIGHT_FOCUS.x + DAY_NIGHT_FOCUS.width / 2) * scale;
    const y = boxHeight - (DAY_NIGHT_FOCUS.y + DAY_NIGHT_FOCUS.height) * scale;

    return { scale, x, y };
};

/** The smallest area a finger hits reliably, in screen pixels. */
export const DAY_NIGHT_MIN_TAP = 44;

export interface DayNightTapArea {
    id: DayNightRoomId;
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * Where a finger can tap each room when the scene is drawn at `scale` (a phone): the room's own box, grown around its
 * middle until it is finger-sized on screen. In artwork pixels, largest first, so a small room that lies inside the
 * area of a big one is laid on top of it and stays reachable.
 */
export const getDayNightTapAreas = (scale: number, minTap = DAY_NIGHT_MIN_TAP): DayNightTapArea[] => {
    const smallest = scale > 0 ? minTap / scale : 0;

    return DAY_NIGHT_ROOMS.map((room) => {
        const width = Math.max(room.width, smallest);
        const height = Math.max(room.height, smallest);

        return { id: room.id, x: room.x - (width - room.width) / 2, y: room.y - (height - room.height) / 2, width, height };
    }).sort((a, b) => b.width * b.height - a.width * a.height);
};

/** The times of day a player can pick by hand, in the order of the day. */
export type DayNightMoment = 'sunrise' | 'day' | 'sunset' | 'evening' | 'night';

/** The half hour that stands for each pickable time of day. */
const MOMENT_SLOTS: Readonly<Record<DayNightMoment, number>> = {
    sunrise: 15,
    day: 26,
    sunset: 36,
    evening: 42,
    night: 2
};

export const DAY_NIGHT_MOMENTS = Object.keys(MOMENT_SLOTS) as ReadonlyArray<DayNightMoment>;

export const isDayNightMoment = (value: unknown): value is DayNightMoment =>
    typeof value === 'string' && Object.prototype.hasOwnProperty.call(MOMENT_SLOTS, value);

/** The half hour drawn for a picked time of day. */
export const getDayNightMomentSlot = (moment: DayNightMoment): number => MOMENT_SLOTS[moment];

/**
 * How much larger the scene's small details (stars, fireflies) are drawn when the scene is scaled down, so they stay
 * about their size on screen: 1 at full size, never more than 2.5 times.
 */
export const getDayNightDetailScale = (scale: number): number => (scale > 0 ? Math.min(2.5, Math.max(1, 1 / scale)) : 1);
