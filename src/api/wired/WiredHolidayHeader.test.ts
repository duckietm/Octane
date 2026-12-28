import { describe, expect, it } from 'vitest';
import { isWiredHolidayShaded, isWiredNewYear, WIRED_NEW_YEAR_SHOW, WIRED_WINTER_SHOW, wiredHolidaySnow, wiredHolidaySpark } from './WiredHolidayHeader';

describe('the winter header', () => {
    it('shows the city around New Year and the gingerbread house before', () => {
        expect(isWiredNewYear(new Date('2026-12-25T23:59:59Z'))).toBe(false);
        expect(isWiredNewYear(new Date('2026-12-26T00:00:00Z'))).toBe(true);
        expect(isWiredNewYear(new Date('2027-01-31T12:00:00Z'))).toBe(true);
        expect(isWiredNewYear(new Date('2027-02-01T00:00:00Z'))).toBe(false);
    });

    it('takes the next firework each show, with a pause after it', () => {
        expect(wiredHolidaySpark(WIRED_WINTER_SHOW, 0)).toEqual({ sourceX: 0, sourceY: 0, fromRight: 77 });
        expect(wiredHolidaySpark(WIRED_WINTER_SHOW, 23)?.sourceX).toBe(1104);
        expect(wiredHolidaySpark(WIRED_WINTER_SHOW, 24)).toBeNull();
        expect(wiredHolidaySpark(WIRED_WINTER_SHOW, 96)).toEqual({ sourceX: 0, sourceY: 48, fromRight: 67 });
        expect(wiredHolidaySpark(WIRED_NEW_YEAR_SHOW, 63)).toEqual({ sourceX: 1440, sourceY: 192, fromRight: 96 });
    });

    it('dims the gingerbread house only where something lies on it', () => {
        expect(isWiredHolidayShaded(100, 240, 60, false)).toBe(false);
        expect(isWiredHolidayShaded(150, 240, 60, false)).toBe(true);
        expect(isWiredHolidayShaded(100, 240, 80, false)).toBe(true);
        expect(isWiredHolidayShaded(100, 400, 80, false)).toBe(false);
        expect(isWiredHolidayShaded(100, 400, 60, true)).toBe(true);
    });

    it('stays inside the 768 x 448 snow sheet for the tallest header', () => {
        for (let frame = 0; frame < 2000; frame += 7)
            for (const layer of [0, 1]) {
                const { sourceX, sourceY } = wiredHolidaySnow(layer, frame, 160);

                expect(sourceX).toBeGreaterThanOrEqual(1);
                expect(sourceX).toBeLessThanOrEqual(16);
                expect(sourceY).toBeGreaterThanOrEqual(0);
                expect(sourceY + 160).toBeLessThanOrEqual(448);
            }
    });
});
