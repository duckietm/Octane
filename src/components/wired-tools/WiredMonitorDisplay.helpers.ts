import { localizeWithFallback } from '../../api/utils/localizeWithFallback';
import { MONITOR_ERROR_INFO } from './WiredCreatorTools.constants';
import {
    formatMonitorHistoryOccurrence,
    normalizeMonitorReason,
    resolveMonitorErrorDescription,
    type resolveMonitorRoomCounters,
    splitMonitorStatLine,
    WIRED_MONITOR_COLOR,
    WIRED_MONITOR_THRESHOLDS,
    wiredMonitorColor
} from './WiredCreatorTools.helpers';
import type { MonitorSnapshot, MonitorStat } from './WiredCreatorTools.types';

/** What the monitor tab of the Wired creator tools shows, worked out from the monitor snapshot and the room counters. */

type MonitorCounters = ReturnType<typeof resolveMonitorRoomCounters>;

export interface MonitorErrorInfo {
    title: string;
    severity: string;
    description: string[];
}

/** AIR WiredErrorInfoView: the name, then the text `wiredmenu.error_info.<id>`; our own rows (and an id without a text) use ours. */
export const resolveMonitorErrorInfo = (type: string | null, errorId: number | undefined): MonitorErrorInfo | null => {
    if (!type) return null;

    const ours = MONITOR_ERROR_INFO[type];
    const official = errorId === undefined ? '' : localizeWithFallback(`wiredmenu.error_info.${errorId}`, '');
    const description = resolveMonitorErrorDescription(official, ours?.description ?? []);

    if (!ours && !description.length) return null;

    return {
        title: ours?.title ?? type,
        severity: ours?.severity ?? 'ERROR',
        description
    };
};

/**
 * AIR's picture of the monitor: Frank panics when the room is heavy, when its usage or its furni are no longer in the
 * green, or when any error happened. The limits on variables do not count.
 */
export const isMonitorInTrouble = (snapshot: MonitorSnapshot, counters: MonitorCounters): boolean =>
    snapshot.isHeavy ||
    wiredMonitorColor(snapshot.usageCurrentWindow, snapshot.usageLimitPerWindow, WIRED_MONITOR_THRESHOLDS.usage) !== WIRED_MONITOR_COLOR.GREEN ||
    wiredMonitorColor(counters.floorCount, counters.floorLimit, WIRED_MONITOR_THRESHOLDS.furni) !== WIRED_MONITOR_COLOR.GREEN ||
    wiredMonitorColor(counters.wallCount, counters.wallLimit, WIRED_MONITOR_THRESHOLDS.furni) !== WIRED_MONITOR_COLOR.GREEN ||
    snapshot.errors.some((error) => error.amount > 0);

/** The statistics lines: the official ones (with their colour, amount and limit), then ours. */
export const buildMonitorStats = (monitorSnapshot: MonitorSnapshot, counters: MonitorCounters, hasRoom: boolean): MonitorStat[] => {
    // Official statistics lines: localized HTML with the colour, amount and limit (WiredMenuMonitorTab).
    const officialLine = (key: string, fallbackLabel: string, color: string, value: string, parameters: string[], replacements: string[]): MonitorStat => {
        const line = localizeWithFallback(key, `${fallbackLabel}: <font color="#${color}">${value}</font>`, ['color', ...parameters], [color, ...replacements]);
        const { label, value: shown } = splitMonitorStatLine(line);

        return { label, value: shown || value, color: `#${color}` };
    };
    const amountLine = (key: string, fallbackLabel: string, amount: number, limit: number, thresholds: readonly [number, number]) =>
        officialLine(
            key,
            fallbackLabel,
            wiredMonitorColor(amount, limit, thresholds),
            `${amount}/${limit}`,
            ['amount', 'limit'],
            [String(amount), String(limit)]
        );
    const yesNo = (value: boolean) => (value ? localizeWithFallback('wiredmenu.bool.yes', 'Yes') : localizeWithFallback('wiredmenu.bool.no', 'No'));
    const official = (usage: number, usageLimit: number, isHeavy: boolean, counters: ReturnType<typeof resolveMonitorRoomCounters>) => [
        amountLine(
            'wiredmenu.monitor.statistics.usage',
            localizeWithFallback('octane.wired_tools.wired_usage', 'Wired usage'),
            usage,
            usageLimit,
            WIRED_MONITOR_THRESHOLDS.usage
        ),
        officialLine(
            'wiredmenu.monitor.statistics.is_heavy',
            localizeWithFallback('octane.wired_tools.is_heavy', 'Is heavy'),
            isHeavy ? WIRED_MONITOR_COLOR.ORANGE : WIRED_MONITOR_COLOR.GREEN,
            yesNo(isHeavy),
            ['bool'],
            [yesNo(isHeavy)]
        ),
        amountLine(
            'wiredmenu.monitor.statistics.floorfurni',
            localizeWithFallback('octane.wired_tools.floor_furni', 'Floor furni'),
            counters.floorCount,
            counters.floorLimit,
            WIRED_MONITOR_THRESHOLDS.furni
        ),
        amountLine(
            'wiredmenu.monitor.statistics.wallfurni',
            localizeWithFallback('octane.wired_tools.wall_furni', 'Wall furni'),
            counters.wallCount,
            counters.wallLimit,
            WIRED_MONITOR_THRESHOLDS.furni
        ),
        amountLine(
            'wiredmenu.monitor.statistics.perm_furni_vars',
            localizeWithFallback('octane.wired_tools.permanent_furni_vars', 'Permanent furni vars'),
            counters.permanentFurniVariables,
            counters.permanentFurniVariablesLimit,
            WIRED_MONITOR_THRESHOLDS.variables
        ),
        // The user and global lines need the server's totals; an older server does not send them.
        ...(counters.hasVariableTotals
            ? [
                  amountLine(
                      'wiredmenu.monitor.statistics.perm_user_vars',
                      localizeWithFallback('octane.wired_tools.permanent_user_vars', 'Permanent user vars'),
                      counters.permanentUserVariables,
                      counters.permanentUserVariablesLimit,
                      WIRED_MONITOR_THRESHOLDS.variables
                  ),
                  amountLine(
                      'wiredmenu.monitor.statistics.perm_global_vars',
                      localizeWithFallback('octane.wired_tools.permanent_global_vars', 'Permanent global vars'),
                      counters.permanentGlobalVariables,
                      counters.permanentGlobalVariablesLimit,
                      WIRED_MONITOR_THRESHOLDS.variables
                  )
              ]
            : [])
    ];

    if (!hasRoom) {
        return [
            ...official(0, 0, false, counters),
            { label: localizeWithFallback('octane.wired_tools.delayed_events', 'Delayed events'), value: '0/0' },
            { label: localizeWithFallback('octane.wired_tools.average_execution', 'Average execution'), value: '0ms' },
            { label: localizeWithFallback('octane.wired_tools.peak_execution', 'Peak execution'), value: '0ms' },
            { label: 'Recursion', value: '0/0' },
            { label: localizeWithFallback('octane.wired_tools.killed_remaining', 'Killed remaining'), value: '0s' }
        ];
    }

    const delayedValue = `${monitorSnapshot.delayedEventsPending}/${Math.max(0, monitorSnapshot.delayedEventsLimit)}`;

    // AIR reads usage and heavy from its room stats packet; until one arrives our monitor packet's are shown.
    const roomStats = monitorSnapshot.roomStats;

    // The official lines first; the rows after them are ours (the official tab has no such rows).
    return [
        ...official(
            roomStats ? Math.round(roomStats.usage) : monitorSnapshot.usageCurrentWindow,
            Math.max(0, roomStats ? Math.round(roomStats.usageLimit) : monitorSnapshot.usageLimitPerWindow),
            roomStats ? roomStats.isHeavy : monitorSnapshot.isHeavy,
            counters
        ),
        { label: localizeWithFallback('octane.wired_tools.delayed_events', 'Delayed events'), value: delayedValue },
        { label: localizeWithFallback('octane.wired_tools.average_execution', 'Average execution'), value: `${monitorSnapshot.averageExecutionMs}ms` },
        { label: localizeWithFallback('octane.wired_tools.peak_execution', 'Peak execution'), value: `${monitorSnapshot.peakExecutionMs}ms` },
        { label: 'Recursion', value: `${monitorSnapshot.recursionDepthCurrent}/${Math.max(0, monitorSnapshot.recursionDepthLimit)}` },
        {
            label: localizeWithFallback('octane.wired_tools.killed_remaining', 'Killed remaining'),
            value: `${Math.max(0, monitorSnapshot.killedRemainingSeconds)}s`
        }
    ];
};

export interface MonitorHistoryRow {
    id: string;
    type: string;
    category: string;
    occurredAt: string;
    occurredAtSeconds: number;
    reason: string;
    sourceLabel: string;
    sourceId: number;
}

export const buildMonitorHistoryRows = (history: MonitorSnapshot['history']): MonitorHistoryRow[] => {
    return history.map((entry, index) => ({
        id: `${entry.type}-${entry.occurredAtSeconds}-${index}`,
        type: entry.type,
        category: entry.severity,
        occurredAt: formatMonitorHistoryOccurrence(Number(entry.occurredAtSeconds ?? 0)),
        occurredAtSeconds: Number(entry.occurredAtSeconds ?? 0),
        reason: normalizeMonitorReason(entry.reason),
        sourceLabel: String(entry.sourceLabel ?? ''),
        sourceId: Number(entry.sourceId ?? 0)
    }));
};

/** The history rows of one severity and one type ('ALL' for any). */
export const filterMonitorHistoryRows = (rows: ReadonlyArray<MonitorHistoryRow>, severity: string, type: string): MonitorHistoryRow[] =>
    rows.filter((row) => {
        if (severity !== 'ALL' && row.category !== severity) return false;
        if (type !== 'ALL' && row.type !== type) return false;

        return true;
    });

/** The monitor's info window: what each number means, with the server's current thresholds. */
export const buildMonitorInfoSections = (monitorSnapshot: MonitorSnapshot, counters: MonitorCounters): { title: string; lines: string[] }[] => {
    return [
        {
            title: localizeWithFallback('octane.wired_tools.wired_usage', 'Wired usage'),
            lines: [
                `Current value: ${monitorSnapshot.usageCurrentWindow}/${Math.max(0, monitorSnapshot.usageLimitPerWindow)}`,
                `This is the room execution budget used inside a ${Math.max(0, monitorSnapshot.usageWindowMs)}ms server window.`,
                localizeWithFallback(
                    'octane.wired_tools.each_triggered_stack_consumes_cost_based',
                    'Each triggered stack consumes cost based on conditions, selectors, effects, delayed effects, and recursion depth.'
                )
            ]
        },
        {
            title: localizeWithFallback('octane.wired_tools.heavy_overload', 'Heavy / overload'),
            lines: [
                `Heavy warning starts when usage stays above ${Math.max(0, monitorSnapshot.heavyUsageThresholdPercent)}% for ${Math.max(0, monitorSnapshot.heavyConsecutiveWindowsThreshold)} consecutive window(s).`,
                `Delayed pressure also contributes when the queue stays above ${Math.max(0, monitorSnapshot.heavyDelayedThresholdPercent)}% of its limit.`,
                `Overload is tracked from execution time and currently trips after ${Math.max(0, monitorSnapshot.overloadConsecutiveWindowsThreshold)} consecutive overloaded window(s).`
            ]
        },
        {
            title: localizeWithFallback('octane.wired_tools.execution_times', 'Execution times'),
            lines: [
                `Average execution: ${monitorSnapshot.averageExecutionMs}ms (threshold ${Math.max(0, monitorSnapshot.overloadAverageThresholdMs)}ms)`,
                `Peak execution: ${monitorSnapshot.peakExecutionMs}ms (threshold ${Math.max(0, monitorSnapshot.overloadPeakThresholdMs)}ms)`,
                localizeWithFallback('octane.wired_tools.these_values_reset_with_each_server', 'These values reset with each server usage window.')
            ]
        },
        {
            title: localizeWithFallback('octane.wired_tools.other_numbers', 'Other numbers'),
            lines: [
                `Delayed events: ${monitorSnapshot.delayedEventsPending}/${Math.max(0, monitorSnapshot.delayedEventsLimit)} pending scheduled execution(s).`,
                `Recursion: ${monitorSnapshot.recursionDepthCurrent}/${Math.max(0, monitorSnapshot.recursionDepthLimit)} nested wired call(s).`,
                `Killed remaining: ${Math.max(0, monitorSnapshot.killedRemainingSeconds)} second(s) of room cooldown when protection has halted execution.`
            ]
        },
        {
            title: localizeWithFallback('octane.wired_tools.room_counters', 'Room counters'),
            lines: [
                localizeWithFallback(
                    'octane.wired_tools.floor_furni_floor_count_floor_limit',
                    'Floor furni: %floor_count%/%floor_limit%',
                    ['floor_count', 'floor_limit'],
                    [String(counters.floorCount), String(counters.floorLimit)]
                ),
                localizeWithFallback(
                    'octane.wired_tools.wall_furni_wall_count_wall_limit',
                    'Wall furni: %wall_count%/%wall_limit%',
                    ['wall_count', 'wall_limit'],
                    [String(counters.wallCount), String(counters.wallLimit)]
                ),
                localizeWithFallback(
                    'octane.wired_tools.permanent_furni_vars_permanent_furni_variables',
                    'Permanent furni vars: %permanent_furni_variables%/%permanent_furni_variables_limit%',
                    ['permanent_furni_variables', 'permanent_furni_variables_limit'],
                    [String(counters.permanentFurniVariables), String(counters.permanentFurniVariablesLimit)]
                ),
                ...(counters.hasVariableTotals
                    ? [
                          localizeWithFallback(
                              'octane.wired_tools.permanent_user_vars_permanent_user_variables',
                              'Permanent user vars: %permanent_user_variables%/%permanent_user_variables_limit%',
                              ['permanent_user_variables', 'permanent_user_variables_limit'],
                              [String(counters.permanentUserVariables), String(counters.permanentUserVariablesLimit)]
                          ),
                          localizeWithFallback(
                              'octane.wired_tools.permanent_global_vars_permanent_global_variables',
                              'Permanent global vars: %permanent_global_variables%/%permanent_global_variables_limit%',
                              ['permanent_global_variables', 'permanent_global_variables_limit'],
                              [String(counters.permanentGlobalVariables), String(counters.permanentGlobalVariablesLimit)]
                          )
                      ]
                    : [])
            ]
        }
    ];
};
