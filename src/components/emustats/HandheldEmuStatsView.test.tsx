/* @vitest-environment jsdom */
import { AddLinkEventTracker, type ILinkEventTracker } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmuStatsSnapshot } from '../../api';

const snapshot = vi.hoisted(
    () =>
        ({
            overview: {
                uptimeSeconds: 3725,
                lastRefreshEpochMs: 0,
                guiStatus: 'Online',
                memoryUsedMb: 512,
                memoryMaxMb: 2048,
                memoryAllocatedMb: 1024,
                memoryUsagePercent: 25,
                cpuLoadPercent: 12.5,
                activeOsThreads: 40,
                connectedPlayers: 12,
                loadedRooms: 4,
                wiredTickables: 30,
                peakPlayers: 20,
                activeWebSocketSessions: 10,
                peakWebSocketSessions: 15,
                averageRoomCycleMs: 1.5,
                worstRoomCycleMs: 4,
                worstRoomCycleRoomId: 7,
                worstRoomCycleRoomName: 'Lobby',
                delayedEventsPending: 2,
                overloadedWiredRooms: 0,
                heavyWiredRooms: 1,
                wiredActivityPerSecond: 3.25
            },
            memoryHistory: [],
            users: [{ id: 1, username: 'Alice', rank: 'Admin', roomId: 7 }],
            rooms: [{ roomId: 7, name: 'Lobby', players: 3, items: 80, tickables: 5, cpuMs: 0.5, estimatedRamKb: 900, thread: 'room-1' }],
            wired: [{ roomId: 7, averageTickMs: 1, peakTickMs: 3, usagePercent: 40, delayedEventsPending: 0, overloaded: true, heavy: false }],
            wiredTopRooms: [
                { roomId: 7, name: 'Lobby', usagePercent: 40, averageTickMs: 1, peakTickMs: 3, delayedEventsPending: 0, activityPerSecond: 2, heavy: true }
            ],
            databasePool: { activeConnections: 1, idleConnections: 2, totalConnections: 3, waitingThreads: 0, maxConnections: 10 },
            scheduler: { queuedTasks: 0, activeThreads: 1, poolSize: 4, completedTasks: 100, running: true },
            network: {
                incomingPacketsPerSecond: 1,
                outgoingPacketsPerSecond: 2,
                incomingKilobytesPerSecond: 3,
                outgoingKilobytesPerSecond: 4,
                totalIncomingPackets: 5,
                totalOutgoingPackets: 6
            },
            garbageCollector: { totalCollections: 1, collectionsSinceLastSample: 0, totalCollectionTimeMs: 10, lastObservedPauseMs: 5, sampledAtEpochMs: 0 }
        }) as unknown as EmuStatsSnapshot
);

vi.mock('../../api', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    fetchEmuStats: vi.fn(async () => snapshot),
    getCachedEmuStats: () => snapshot,
    localizeWithFallback: (_key: string, fallback: string, keys: string[] = [], values: string[] = []) =>
        keys.reduce((text, key, index) => text.replace(`%${key}%`, values[index]), fallback)
}));

import { useHandheldStore } from '../../state/handheldStore';
import { EmuStatsView } from './EmuStatsView';
import { HandheldEmuStatsView } from './HandheldEmuStatsView';

const closeButton = () => document.querySelector('.octane-handheld-sheet__caption-button.is-close') as HTMLButtonElement;
const phone = (active: boolean) => act(() => useHandheldStore.setState({ layout: { active, orientation: 'portrait' } as never }));

beforeEach(() => {
    if (!document.getElementById('draggable-windows-container')) {
        const container = document.createElement('div');

        container.id = 'draggable-windows-container';
        document.body.appendChild(container);
    }
    phone(true);
});

afterEach(() => {
    cleanup();
    phone(false);
});

const format: ComponentProps<typeof HandheldEmuStatsView>['format'] = {
    boolean: (value) => (value ? 'Yes' : 'No'),
    throughput: (value, suffix) => `${value.toFixed(1)} ${suffix}`,
    compact: (value) => String(value),
    roomLabel: (roomId, roomName) => `${roomName} (#${roomId})`
};

const renderStats = (overrides: Partial<ComponentProps<typeof HandheldEmuStatsView>> = {}) => {
    const props: ComponentProps<typeof HandheldEmuStatsView> = {
        title: 'Emulator Stats',
        operator: 'Alice',
        tabs: [
            { key: 'overview', label: 'Overview' },
            { key: 'system', label: 'System Health' },
            { key: 'wiredInsights', label: 'Wired Insights', count: 1 },
            { key: 'wired', label: 'Wired Diagnostics', count: 1 },
            { key: 'users', label: 'Online Users', count: 1 },
            { key: 'rooms', label: 'Active Rooms', count: 1 }
        ],
        section: 'overview',
        snapshot,
        isLoading: false,
        error: null,
        autoRefreshText: 'Auto refresh every 2.5s',
        desktopContent: <div data-testid="desktop-overview" />,
        format,
        onSection: vi.fn(),
        onRefresh: vi.fn(),
        onClose: vi.fn(),
        ...overrides
    };

    render(<HandheldEmuStatsView {...props} />);

    return props;
};

describe('HandheldEmuStatsView', () => {
    it('shows the sections as tabs and hands the overview to the desktop cards', () => {
        const props = renderStats();

        expect(screen.getByTestId('desktop-overview')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Online');
        fireEvent.click(screen.getByRole('tab', { name: /Online Users/ }));
        expect(props.onSection).toHaveBeenCalledWith('users');
        fireEvent.click(screen.getByTestId('emustats-refresh'));
        expect(props.onRefresh).toHaveBeenCalledTimes(1);
        fireEvent.click(closeButton());
        expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    it('turns the tables into cards', () => {
        renderStats({ section: 'rooms' });
        const room = screen.getByTestId('emustats-room');

        expect(within(room).getByText('Lobby (#7)')).toBeInTheDocument();
        expect(within(room).getByText('room-1')).toBeInTheDocument();
        cleanup();

        renderStats({ section: 'wired' });
        expect(within(screen.getByTestId('emustats-wired')).getByText('Overloaded').nextSibling).toHaveAttribute('data-tone', 'warn');
        cleanup();

        renderStats({ section: 'wiredInsights' });
        expect(screen.getByText('3.3 ops')).toBeInTheDocument();
        expect(within(screen.getByTestId('emustats-wired-top')).getByText('Yes')).toBeInTheDocument();
        cleanup();

        renderStats({ section: 'users', snapshot: { ...snapshot, users: [] } });
        expect(screen.getByText('Nothing to show right now.')).toBeInTheDocument();
    });

    it('shows the error and the loading line', () => {
        renderStats({ snapshot: null, isLoading: true, error: 'Timed out' });

        expect(screen.getByRole('alert')).toHaveTextContent('Timed out');
        expect(screen.getByText('Loading emulator stats...')).toBeInTheDocument();
    });
});

describe('EmuStatsView on a phone', () => {
    it('opens the phone sheet instead of the desktop window', async () => {
        render(<EmuStatsView />);
        const tracker = vi
            .mocked(AddLinkEventTracker)
            .mock.calls.map(([value]) => value as ILinkEventTracker)
            .find((value) => value.eventUrlPrefix === 'emustats/');

        await act(async () => tracker?.linkReceived('emustats/show'));

        expect(document.querySelector('.octane-handheld-staff-stats')).not.toBeNull();
        expect(document.querySelector('.octane-emustats-window')).toBeNull();

        fireEvent.click(screen.getByRole('tab', { name: /Active Rooms/ }));
        expect(within(screen.getByTestId('emustats-room')).getByText('Lobby (#7)')).toBeInTheDocument();

        fireEvent.click(closeButton());
        expect(document.querySelector('.octane-handheld-staff-stats')).toBeNull();
    });
});
