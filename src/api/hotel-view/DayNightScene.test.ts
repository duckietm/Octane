import { describe, expect, it } from 'vitest';
import { getDayNightDetailScale } from './DayNightScene';
import { DAY_NIGHT_MOMENTS, getDayNightMomentSlot, isDayNightMoment } from './DayNightScene';
import { DAY_NIGHT_ART_HEIGHT, DAY_NIGHT_ART_WIDTH, DAY_NIGHT_ROOMS, DAY_NIGHT_FOCUS, getDayNightAssetUrl, getDayNightFit, getDayNightRoomTarget, getDayNightScene, getDayNightSceneImages, getDayNightSceneOfSlot, getDayNightSlot, getDayNightTapAreas, getMsUntilNextDayNightSlot } from './DayNightScene';

const at = (hour: number, minute = 0, second = 0, ms = 0) => new Date(2026, 5, 1, hour, minute, second, ms);

describe('getDayNightSlot', () =>
{
    it('counts the half hours of the day', () =>
    {
        expect(getDayNightSlot(at(0))).toBe(0);
        expect(getDayNightSlot(at(0, 29))).toBe(0);
        expect(getDayNightSlot(at(0, 30))).toBe(1);
        expect(getDayNightSlot(at(23, 59))).toBe(47);
    });
});

describe('getMsUntilNextDayNightSlot', () =>
{
    it('is the time left in the running half hour', () =>
    {
        expect(getMsUntilNextDayNightSlot(at(8, 0))).toBe(30 * 60 * 1000);
        expect(getMsUntilNextDayNightSlot(at(8, 29, 59, 500))).toBe(500);
        expect(getMsUntilNextDayNightSlot(at(8, 45))).toBe(15 * 60 * 1000);
    });
});

describe('getDayNightScene', () =>
{
    it('shows the lit night hotel with its open door at night', () =>
    {
        const scene = getDayNightScene(at(3));

        expect(scene.look).toBe('night');
        expect(scene.behind[0].image).toBe('stretch/stretch_night.png');
        expect(scene.hotel.image).toBe('common/night/hotelview-night.png');
        expect(scene.doors.map((door) => door.image)).toEqual(['common/night/night-door.gif']);
    });

    it('adds the guests at the door in the evening', () =>
    {
        expect(getDayNightScene(at(21)).doors).toHaveLength(2);
        expect(getDayNightScene(at(23, 59)).look).toBe('night');
    });

    it('shows the plain day hotel between sunrise and sunset', () =>
    {
        const scene = getDayNightScene(at(13));

        expect(scene.look).toBe('day');
        expect(scene.behind.map((layer) => layer.image)).toEqual(['stretch/stretch_blue.png', 'hours/back/ee.png']);
        expect(scene.tints).toEqual([]);
        expect(scene.doors).toEqual([]);
        expect(getDayNightScene(at(10, 30))).toBe(scene);
        expect(getDayNightScene(at(15, 59))).toBe(scene);
    });

    it('gives every half hour of sunrise and sunset a look of its own', () =>
    {
        const twilight = [12, 13, 14, 15, 16, 17, 18, 19, 20, 32, 33, 34, 35, 36, 37, 38, 39].map(getDayNightSceneOfSlot);

        expect(new Set(twilight).size).toBe(twilight.length);
        expect(getDayNightScene(at(6)).look).toBe('night');
        expect(getDayNightScene(at(6, 30)).look).toBe('day');
        expect(getDayNightScene(at(19, 30)).look).toBe('day');
        expect(getDayNightScene(at(20)).look).toBe('night');
    });

    it('moves through the six sunset skies in order', () =>
    {
        expect([32, 33, 34, 35, 36, 37].map((slot) => getDayNightSceneOfSlot(slot).behind[0].image))
            .toEqual([1, 2, 3, 4, 5, 6].map((step) => `stretch/stretch_blue_af_${step}.png`));
    });

    it('covers the hotel exactly with every tint, on every half hour', () =>
    {
        for(let slot = 0; slot < 48; slot++)
        {
            const scene = getDayNightSceneOfSlot(slot);

            for(const layer of [scene.hotel, ...scene.tints])
            {
                expect([layer.x, layer.y, layer.width, layer.height]).toEqual([0, 0, DAY_NIGHT_ART_WIDTH, DAY_NIGHT_ART_HEIGHT]);
            }

            // The sky is the bottom picture and is drawn as it is.
            expect(scene.behind[0].image.startsWith('stretch/')).toBe(true);
            expect(scene.behind[0].blend).toBe('normal');
        }
    });
});

describe('getDayNightSceneImages', () =>
{
    it('lists every picture once, rooms in the look of the scene', () =>
    {
        const images = getDayNightSceneImages(getDayNightScene(at(17, 30)));

        expect(new Set(images).size).toBe(images.length);
        expect(images).toContain('hours/front/j.png');
        expect(images).toContain('common/orange/pool.gif');
        expect(getDayNightSceneImages(getDayNightScene(at(2)))).toContain('common/night/night-pool.gif');
    });
});

describe('rooms', () =>
{
    it('stand inside the hotel artwork', () =>
    {
        for(const room of DAY_NIGHT_ROOMS)
        {
            expect(room.x).toBeGreaterThanOrEqual(0);
            expect(room.x + room.width).toBeLessThanOrEqual(DAY_NIGHT_ART_WIDTH);
            expect(room.y + room.height).toBeLessThanOrEqual(DAY_NIGHT_ART_HEIGHT);
        }
    });

    it('open the configured room only', () =>
    {
        expect(getDayNightRoomTarget({ pool: 12 }, 'pool')).toBe(12);
        expect(getDayNightRoomTarget({ pool: '34' }, 'pool')).toBe(34);
        expect(getDayNightRoomTarget({ pool: 12 }, 'lobby')).toBe(0);
        expect(getDayNightRoomTarget({ pool: -1 }, 'pool')).toBe(0);
        expect(getDayNightRoomTarget({ pool: 'abc' }, 'pool')).toBe(0);
        expect(getDayNightRoomTarget(null, 'pool')).toBe(0);
    });
});

describe('getDayNightAssetUrl', () =>
{
    it('joins folder and picture with one slash', () =>
    {
        expect(getDayNightAssetUrl('https://cdn.example/hv', 'stretch/a.png')).toBe('https://cdn.example/hv/stretch/a.png');
        expect(getDayNightAssetUrl('https://cdn.example/hv//', 'stretch/a.png')).toBe('https://cdn.example/hv/stretch/a.png');
    });
});

describe('getDayNightFit', () =>
{
    it('shows the whole hotel in a phone-sized box, centred and standing on its bottom', () =>
    {
        const fit = getDayNightFit(390, 300);

        expect(fit.scale).toBeCloseTo(390 / DAY_NIGHT_FOCUS.width);
        // The middle of the focus area lands in the middle of the box, its bottom on the bottom of the box.
        expect(fit.x + ((DAY_NIGHT_FOCUS.x + (DAY_NIGHT_FOCUS.width / 2)) * fit.scale)).toBeCloseTo(195);
        expect(fit.y + ((DAY_NIGHT_FOCUS.y + DAY_NIGHT_FOCUS.height) * fit.scale)).toBeCloseTo(300);
    });

    it('is limited by the height in a wide, low box', () =>
    {
        expect(getDayNightFit(900, 300).scale).toBeCloseTo(300 / DAY_NIGHT_FOCUS.height);
    });

    it('never enlarges the artwork and survives an empty box', () =>
    {
        expect(getDayNightFit(4000, 3000).scale).toBe(1);
        expect(getDayNightFit(0, 0)).toEqual({ scale: 1, x: 0, y: 0 });
    });
});

describe('getDayNightTapAreas', () =>
{
    it('keeps a room its own box at full size', () =>
    {
        const lobby = getDayNightTapAreas(1).find((area) => area.id === 'lobby');

        expect(lobby).toEqual({ id: 'lobby', x: 1464, y: 636, width: 73, height: 65 });
    });

    it('grows a small room around its middle to a finger on screen', () =>
    {
        const scale = 0.25;
        const lobby = getDayNightTapAreas(scale).find((area) => area.id === 'lobby');

        expect(lobby.width * scale).toBeCloseTo(44);
        expect(lobby.height * scale).toBeCloseTo(44);
        expect(lobby.x + (lobby.width / 2)).toBeCloseTo(1464 + (73 / 2));
        expect(lobby.y + (lobby.height / 2)).toBeCloseTo(636 + (65 / 2));
    });

    it('lists every room, the largest first so small rooms lie on top', () =>
    {
        const areas = getDayNightTapAreas(0.28);
        const sizes = areas.map((area) => area.width * area.height);

        expect(areas).toHaveLength(DAY_NIGHT_ROOMS.length);
        expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
        expect(areas[0].id).toBe('picnic');
    });
});

describe('picked times of day', () =>
{
    it('each stand for a scene of their own', () =>
    {
        const scenes = DAY_NIGHT_MOMENTS.map((moment) => getDayNightSceneOfSlot(getDayNightMomentSlot(moment)));

        expect(DAY_NIGHT_MOMENTS).toEqual(['sunrise', 'day', 'sunset', 'evening', 'night']);
        expect(new Set(scenes).size).toBe(5);
        expect(scenes.map((scene) => scene.look)).toEqual(['day', 'day', 'day', 'night', 'night']);
        // The evening has the guests at the door, the night only the door.
        expect(scenes[3].doors).toHaveLength(2);
        expect(scenes[4].doors).toHaveLength(1);
    });

    it('are told apart from anything else', () =>
    {
        expect(isDayNightMoment('sunset')).toBe(true);
        expect(isDayNightMoment('noon')).toBe(false);
        expect(isDayNightMoment('toString')).toBe(false);
        expect(isDayNightMoment(null)).toBe(false);
    });
});

describe('getDayNightDetailScale', () =>
{
    it('makes up for a scaled-down scene, within limits', () =>
    {
        expect(getDayNightDetailScale(1)).toBe(1);
        expect(getDayNightDetailScale(0.5)).toBe(2);
        expect(getDayNightDetailScale(0.28)).toBe(2.5);
        expect(getDayNightDetailScale(0)).toBe(1);
    });
});
