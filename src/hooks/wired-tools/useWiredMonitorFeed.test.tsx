/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { handlers, sent } = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>(), sent: [] as unknown[] }));

vi.mock('@octane/renderer', async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const composer = (name: string) =>
        ({
            [name]: class {
                constructor(public readonly action?: number) {}
            }
        })[name];

    return {
        ...actual,
        WiredMonitorDataEvent: class {},
        WiredRoomStatsEvent: class {},
        WiredErrorLogsEvent: class {},
        WiredMonitorRequestComposer: composer('WiredMonitorRequestComposer'),
        WiredRoomStatsRequestComposer: composer('WiredRoomStatsRequestComposer'),
        WiredErrorLogsRequestComposer: composer('WiredErrorLogsRequestComposer')
    };
});
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    SendMessageComposer: (composer: unknown) => sent.push(composer)
}));
vi.mock('../events', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler) }));

import { WiredMonitorDataEvent, WiredRoomStatsEvent } from '@octane/renderer';
import { useWiredCreatorToolsUiStore } from '../../components/wired-tools/wiredCreatorToolsUiStore';
import { useWiredMonitorFeed } from './useWiredMonitorFeed';

const room = { roomId: 3 } as never;
const sentNames = () => sent.map((composer) => (composer as object).constructor.name);

afterEach(() => {
    sent.length = 0;
    handlers.clear();
    vi.useRealTimers();
    useWiredCreatorToolsUiStore.getState().resetMonitorSnapshot();
});

describe('the monitor feed', () => {
    it('asks for the snapshot, the room stats and the errors while the monitor tab is open', () => {
        const { rerender } = renderHook((props) => useWiredMonitorFeed(props), {
            initialProps: { roomSession: room, isVisible: true, activeTab: 'inspection' as const }
        });

        expect(sent).toEqual([]);

        rerender({ roomSession: room, isVisible: true, activeTab: 'monitor' as never });

        expect(sentNames()).toEqual(expect.arrayContaining(['WiredMonitorRequestComposer', 'WiredRoomStatsRequestComposer', 'WiredErrorLogsRequestComposer']));
    });

    it('keeps the monitor snapshot and the room stats the server sends', () => {
        renderHook(() => useWiredMonitorFeed({ roomSession: room, isVisible: false, activeTab: 'monitor' }));

        act(() =>
            handlers.get(WiredMonitorDataEvent)({
                getParser: () => ({ usageCurrentWindow: 40, usageLimitPerWindow: 100, isHeavy: true, logs: [], history: [] })
            })
        );
        act(() => handlers.get(WiredRoomStatsEvent)({ getParser: () => ({ roomStats: { furniCount: 8 } }) }));

        const snapshot = useWiredCreatorToolsUiStore.getState().monitorSnapshot;
        expect(snapshot).toMatchObject({ usageCurrentWindow: 40, usageLimitPerWindow: 100, isHeavy: true });
        expect(snapshot.roomStats).toEqual({ furniCount: 8 });
    });
});
