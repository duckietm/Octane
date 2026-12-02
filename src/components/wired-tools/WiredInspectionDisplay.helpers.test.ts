// @vitest-environment jsdom
import { GetLocalizationManager, GetRoomEngine, GetSessionDataManager } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    getDayOfYear,
    getDanceDisplayName,
    getIsoWeekOfYear,
    getMondayBasedWeekday,
    getRoomEntryMethodNumericValue,
    getRoomTeamScore,
    getSelectedUserTeamData,
    getSignDisplayName,
    getTeamEffectData,
    getTeamTypeDisplayName,
    getTimeZoneOffsetMinutes,
    parseWallLocation
} from './WiredInspectionDisplay.helpers';

const texts: Record<string, string> = { 'widget.memenu.dance2': 'Pogo Mogo' };

beforeEach(() => {
    vi.mocked(GetLocalizationManager).mockReturnValue({
        getValueWithParameters: (key: string) => texts[key] ?? key
    } as never);
});

const at = (year: number, month: number, day: number) => ({ year, month, day, hour: 12, minute: 0, second: 0, millisecond: 0 });

describe('the inspection tab values', () => {
    it('reads a wall location and refuses anything else', () => {
        expect(parseWallLocation(':w=3,7 l=12,-4 r')).toEqual({ width: 3, height: 7, localX: 12, localY: -4, direction: 'r' });
        expect(parseWallLocation('3 7 r')).toBeNull();
        expect(parseWallLocation('')).toBeNull();
    });

    it('names a dance from the hotel texts, falls back to a number, and has no name for "none"', () => {
        expect(getDanceDisplayName(2)).toBe('Pogo Mogo');
        expect(getDanceDisplayName(3)).toBe('Dance 3');
        expect(getDanceDisplayName(0)).toBe('');
        expect(getSignDisplayName(-1)).toBe('');
        expect(getSignDisplayName(4)).toBe('Sign 4');
    });

    it('numbers the room entry method as the server does', () => {
        expect(getRoomEntryMethodNumericValue('Door')).toBe(1);
        expect(getRoomEntryMethodNumericValue('teleport')).toBe(2);
        expect(getRoomEntryMethodNumericValue('')).toBe(0);
        expect(getRoomEntryMethodNumericValue('hotel_view')).toBe(3);
    });

    it('works out a time zone offset in minutes', () => {
        const winter = Date.UTC(2026, 0, 15);
        const summer = Date.UTC(2026, 6, 15);

        expect(getTimeZoneOffsetMinutes(winter, 'Europe/Amsterdam')).toBe(60);
        expect(getTimeZoneOffsetMinutes(summer, 'Europe/Amsterdam')).toBe(120);
        expect(getTimeZoneOffsetMinutes(winter, 'Asia/Kolkata')).toBe(330);
        expect(getTimeZoneOffsetMinutes(winter, 'Not/AZone')).toBe(0);
    });

    it('counts weekdays from Monday, days of the year and ISO weeks', () => {
        expect(getMondayBasedWeekday(at(2026, 12, 6))).toBe(7); // a Sunday
        expect(getMondayBasedWeekday(at(2026, 12, 7))).toBe(1);
        expect(getDayOfYear(at(2026, 1, 1))).toBe(1);
        expect(getDayOfYear(at(2024, 12, 31))).toBe(366);
        expect(getIsoWeekOfYear(at(2021, 1, 3))).toBe(53);
        expect(getIsoWeekOfYear(at(2026, 12, 2))).toBe(49);
    });

    it('reads the team from a team effect, but only inside a room', () => {
        expect(getTeamEffectData(5, 224)).toEqual({ colorId: 2, typeId: 0 });
        expect(getTeamEffectData(5, 35)).toEqual({ colorId: 3, typeId: 1 });
        expect(getTeamEffectData(5, 43)).toEqual({ colorId: 4, typeId: 2 });
        expect(getTeamEffectData(5, 100)).toBeNull();
        expect(getTeamEffectData(null, 224)).toBeNull();
        expect(getTeamTypeDisplayName(2)).toBe('Freeze');
    });

    it('takes a team score from the counter furni of the room', () => {
        const counter = { getState: () => 17, model: { getValue: () => 99 } };
        vi.mocked(GetRoomEngine).mockReturnValue({ getRoomObjects: () => [counter] } as never);
        vi.mocked(GetSessionDataManager).mockReturnValue({ getFloorItemData: () => ({ className: 'freeze_counter_blue' }) } as never);

        expect(getRoomTeamScore(5, 3)).toBe(17);
        expect(getRoomTeamScore(5, 1)).toBe(0);
        expect(getRoomTeamScore(null, 3)).toBe(0);
        // Banzai (type 0) keeps no score of its own; freeze reads the counter.
        expect(getSelectedUserTeamData(5, 225)).toEqual({ colorId: 3, typeId: 0, score: 0 });
        expect(getSelectedUserTeamData(5, 35)).toEqual({ colorId: 3, typeId: 1, score: 17 });
    });
});
