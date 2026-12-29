import {
    type IRoomSession,
    WiredErrorLogsEvent,
    WiredErrorLogsRequestComposer,
    WiredMonitorDataEvent,
    WiredMonitorRequestComposer,
    WiredRoomStatsEvent,
    WiredRoomStatsRequestComposer
} from '@octane/renderer';
import { useCallback, useEffect, useRef } from 'react';
import { createPacketCooldownGate, SendMessageComposer } from '../../api';
import { WIRED_MONITOR_ACTION_FETCH, WIRED_MONITOR_POLL_MS, WIRED_MONITOR_ROOM_STATS_POLL_MS } from '../../components/wired-tools/WiredCreatorTools.constants';
import { toMonitorErrorLogs } from '../../components/wired-tools/WiredCreatorTools.helpers';
import type { WiredToolsTab } from '../../components/wired-tools/WiredCreatorTools.types';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useMessageEvent } from '../events';

/**
 * The monitor tab's data: the monitor snapshot, the room stats and the error list land in the creator tools store,
 * and while the tab is open the client asks for them as AIR does (the snapshot through a cooldown gate).
 */
export const useWiredMonitorFeed = ({
    roomSession,
    isVisible,
    activeTab
}: {
    roomSession: IRoomSession | null;
    isVisible: boolean;
    activeTab: WiredToolsTab;
}) => {
    const setMonitorSnapshot = useWiredCreatorToolsUiStore((s) => s.setMonitorSnapshot);
    const setMonitorRoomStats = useWiredCreatorToolsUiStore((s) => s.setMonitorRoomStats);
    const setMonitorErrorLogs = useWiredCreatorToolsUiStore((s) => s.setMonitorErrorLogs);
    const resetMonitorSnapshot = useWiredCreatorToolsUiStore((s) => s.resetMonitorSnapshot);
    const monitorRequestGateRef = useRef<ReturnType<typeof createPacketCooldownGate> | null>(null);

    if (!monitorRequestGateRef.current) {
        monitorRequestGateRef.current = createPacketCooldownGate();
    }

    useMessageEvent<WiredMonitorDataEvent>(WiredMonitorDataEvent, (event) => {
        const parser = event.getParser();

        setMonitorSnapshot({
            usageCurrentWindow: Number(parser.usageCurrentWindow ?? 0),
            usageLimitPerWindow: Number(parser.usageLimitPerWindow ?? 0),
            isHeavy: !!parser.isHeavy,
            delayedEventsPending: Number(parser.delayedEventsPending ?? 0),
            delayedEventsLimit: Number(parser.delayedEventsLimit ?? 0),
            averageExecutionMs: Number(parser.averageExecutionMs ?? 0),
            peakExecutionMs: Number(parser.peakExecutionMs ?? 0),
            recursionDepthCurrent: Number(parser.recursionDepthCurrent ?? 0),
            recursionDepthLimit: Number(parser.recursionDepthLimit ?? 0),
            killedRemainingSeconds: Number(parser.killedRemainingSeconds ?? 0),
            usageWindowMs: Number(parser.usageWindowMs ?? 0),
            overloadAverageThresholdMs: Number(parser.overloadAverageThresholdMs ?? 0),
            overloadPeakThresholdMs: Number(parser.overloadPeakThresholdMs ?? 0),
            heavyUsageThresholdPercent: Number(parser.heavyUsageThresholdPercent ?? 0),
            heavyConsecutiveWindowsThreshold: Number(parser.heavyConsecutiveWindowsThreshold ?? 0),
            overloadConsecutiveWindowsThreshold: Number(parser.overloadConsecutiveWindowsThreshold ?? 0),
            heavyDelayedThresholdPercent: Number(parser.heavyDelayedThresholdPercent ?? 0),
            logs: [...(parser.logs ?? [])],
            history: [...(parser.history ?? [])],
            // The room stats (1891) and the error list (15) come in their own packets; the store keeps the last ones.
            roomStats: null,
            errors: []
        });
    });

    useMessageEvent<WiredRoomStatsEvent>(WiredRoomStatsEvent, (event) => {
        const roomStats = event.getParser().roomStats;

        setMonitorRoomStats(roomStats ? { ...roomStats } : null);
    });

    // AIR's error list (15): the answer to 1132 and to "Clear all" (1632).
    useMessageEvent<WiredErrorLogsEvent>(WiredErrorLogsEvent, (event) => {
        setMonitorErrorLogs(toMonitorErrorLogs(event.getParser().errors, Date.now()));
    });

    const requestMonitorSnapshot = useCallback(() => {
        monitorRequestGateRef.current?.request(() => {
            SendMessageComposer(new WiredMonitorRequestComposer(WIRED_MONITOR_ACTION_FETCH));
        });
    }, []);

    useEffect(() => {
        if (!isVisible || activeTab !== 'monitor' || !roomSession?.roomId) return;

        resetMonitorSnapshot();
        requestMonitorSnapshot();

        const interval = window.setInterval(requestMonitorSnapshot, WIRED_MONITOR_POLL_MS);

        return () => window.clearInterval(interval);
    }, [isVisible, activeTab, roomSession?.roomId, requestMonitorSnapshot, resetMonitorSnapshot]);

    // AIR WiredMenuMonitorTab.requestData(): the room stats (1957) and error list (1132) requests go out every POLL_MONITOR_MS.
    useEffect(() => {
        if (!isVisible || activeTab !== 'monitor' || !roomSession?.roomId) return;

        const requestRoomStats = () => {
            SendMessageComposer(new WiredRoomStatsRequestComposer());
            SendMessageComposer(new WiredErrorLogsRequestComposer());
        };

        requestRoomStats();

        const interval = window.setInterval(requestRoomStats, WIRED_MONITOR_ROOM_STATS_POLL_MS);

        return () => window.clearInterval(interval);
    }, [isVisible, activeTab, roomSession?.roomId]);
};
