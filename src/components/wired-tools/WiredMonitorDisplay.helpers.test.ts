// @vitest-environment jsdom
import { GetLocalizationManager } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyMonitorSnapshot, resolveMonitorRoomCounters } from './WiredCreatorTools.helpers';
import {
    buildMonitorHistoryRows,
    buildMonitorInfoSections,
    buildMonitorStats,
    filterMonitorHistoryRows,
    resolveMonitorErrorInfo
} from './WiredMonitorDisplay.helpers';

const texts: Record<string, string> = {};

beforeEach(() => {
    vi.mocked(GetLocalizationManager).mockReturnValue({ getValueWithParameters: (key: string) => texts[key] ?? key } as never);
});

const counters = resolveMonitorRoomCounters(null, { floorCount: 12, wallCount: 3, itemLimit: 100, permanentFurniVariables: 2 });

describe('the monitor tab', () => {
    it("shows the room's numbers, with the snapshot's usage until the room stats arrive", () => {
        const snapshot = {
            ...createEmptyMonitorSnapshot(),
            usageCurrentWindow: 90,
            usageLimitPerWindow: 100,
            averageExecutionMs: 4,
            recursionDepthCurrent: 1,
            recursionDepthLimit: 8
        };
        const stats = buildMonitorStats(snapshot, counters, true);

        expect(stats[0]).toMatchObject({ value: '90/100' });
        expect(stats.find((stat) => stat.label === 'Recursion').value).toBe('1/8');
        expect(stats.find((stat) => stat.value === '4ms')).toBeTruthy();
        expect(stats.some((stat) => stat.value === '12/100')).toBe(true);

        const withRoomStats = buildMonitorStats({ ...snapshot, roomStats: { usage: 10.4, usageLimit: 50, isHeavy: false } as never }, counters, true);
        expect(withRoomStats[0]).toMatchObject({ value: '10/50' });
    });

    it('shows zeros outside a room', () => {
        const stats = buildMonitorStats({ ...createEmptyMonitorSnapshot(), averageExecutionMs: 9 }, counters, false);

        expect(stats[0]).toMatchObject({ value: '0/0' });
        expect(stats.some((stat) => stat.value === '9ms')).toBe(false);
    });

    it('lists the history in the order the server sent it, and filters it by severity and type', () => {
        const rows = buildMonitorHistoryRows([
            { type: 'EXECUTION_CAP', severity: 'WARNING', occurredAtSeconds: 100, reason: 'cap', sourceLabel: 'stack', sourceId: 4 },
            { type: 'KILLED', severity: 'ERROR', occurredAtSeconds: 200, reason: 'killed', sourceLabel: '', sourceId: 0 }
        ] as never);

        expect(rows.map((row) => row.id)).toEqual(['EXECUTION_CAP-100-0', 'KILLED-200-1']);
        expect(filterMonitorHistoryRows(rows, 'ERROR', 'ALL').map((row) => row.type)).toEqual(['KILLED']);
        expect(filterMonitorHistoryRows(rows, 'ALL', 'EXECUTION_CAP').map((row) => row.type)).toEqual(['EXECUTION_CAP']);
        expect(filterMonitorHistoryRows(rows, 'ALL', 'ALL')).toHaveLength(2);
    });

    it('explains an error by the official text when the hotel has one, and knows nothing of an unknown type', () => {
        texts['wiredmenu.error_info.7'] = 'Official explanation';

        expect(resolveMonitorErrorInfo(null, 7)).toBeNull();
        expect(resolveMonitorErrorInfo('SOMETHING_UNKNOWN', undefined)).toBeNull();
        expect(resolveMonitorErrorInfo('SOMETHING_UNKNOWN', 7)).toMatchObject({
            title: 'SOMETHING_UNKNOWN',
            severity: 'ERROR',
            description: ['Official explanation']
        });
    });

    it("fills the info window with the server's thresholds and the room counters", () => {
        const sections = buildMonitorInfoSections({ ...createEmptyMonitorSnapshot(), usageWindowMs: 1000, overloadPeakThresholdMs: 75 }, counters);

        expect(sections).toHaveLength(5);
        expect(sections[0].lines[1]).toContain('1000ms');
        expect(sections[2].lines[1]).toContain('threshold 75ms');
        expect(sections[4].lines[0]).toBe('Floor furni: 12/100');
    });
});
