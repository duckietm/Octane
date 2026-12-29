/* @vitest-environment jsdom */
import { GetRoomEngine } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    session: null as { roomId: number } | null,
    roomSettings: { isLoaded: true, canInspect: true, canModify: true },
    catalogReady: false,
    clearVariable: vi.fn(),
    showConfirm: vi.fn(),
    refresh: vi.fn(),
    catalog: new Map()
}));

vi.mock('../../hooks', () => ({
    WIRED_VARIABLE_HOLDERS_POLL_MS: 500,
    useMessageEvent: () => undefined,
    useNotificationActions: () => ({ simpleAlert: null, showConfirm: mocks.showConfirm }),
    useRoom: () => ({ roomSession: mocks.session }),
    useWiredTools: () => ({ roomSettings: mocks.roomSettings, clearVariableForAllHolders: mocks.clearVariable }),
    useWiredVariableCatalog: () => ({ catalog: mocks.catalog, ready: mocks.catalogReady, refresh: mocks.refresh })
}));
vi.mock('../../hooks/wired-tools/useWiredMonitorFeed', () => ({ useWiredMonitorFeed: () => undefined }));
vi.mock('../../hooks/wired-tools/useWiredVariableHighlight', () => ({ useWiredVariableHighlight: () => undefined }));
vi.mock('../../hooks/wired-tools/useWiredInspectionTab', () => ({
    useWiredInspectionTab: () => ({ props: {}, inspectFurni: vi.fn(), inspectUser: vi.fn(), pickedKey: '' })
}));
vi.mock('./WiredInspectionTabView', () => ({ WiredInspectionTabView: () => <div>inspection tab</div> }));
vi.mock('./WiredVariablesTabView', () => ({
    WiredVariablesTabView: ({ onOpenManagePanel }: { onOpenManagePanel: () => void }) => (
        <button type="button" onClick={onOpenManagePanel}>
            manage
        </button>
    )
}));
vi.mock('./WiredToolsSettingsTabView', () => ({ WiredToolsSettingsTabView: () => <div>settings tab</div> }));
vi.mock('./WiredRoomLogsView', () => ({ WiredRoomLogsView: ({ request }: { request: number }) => <div>{`room log ${request}`}</div> }));
vi.mock('./WiredVariableOwnersView', () => ({
    HOLDER_TYPE_FURNI: 0,
    HOLDER_TYPE_USER: 1,
    WiredVariableOwnersView: ({ variableName }: { variableName: string }) => <div>{`owners of ${variableName}`}</div>
}));

import { WiredCreatorToolsView } from './WiredCreatorToolsView';
import { useWiredCreatorToolsUiStore } from './wiredCreatorToolsUiStore';

const store = () => useWiredCreatorToolsUiStore.getState();

beforeEach(() => {
    const windows = document.createElement('div');

    windows.id = 'draggable-windows-container';
    document.body.appendChild(windows);
    vi.mocked(GetRoomEngine).mockReturnValue({ getRoomObjects: () => [] } as never);
    mocks.session = { roomId: 1 };
    mocks.roomSettings = { isLoaded: true, canInspect: true, canModify: true };
    mocks.catalogReady = false;
    store().leaveRoom();
    store().setActiveTab('settings');
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

describe('WiredCreatorToolsView', () => {
    it('shows the open tab under its title', () => {
        render(<WiredCreatorToolsView />);
        expect(screen.queryByText('settings tab')).toBeNull();

        act(() => store().setIsVisible(true));
        expect(screen.getByText('settings tab')).toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Settings');
    });

    it('loads the variables tab until the catalogue came', () => {
        const view = render(<WiredCreatorToolsView />);

        act(() => {
            store().setActiveTab('variables');
            store().setIsVisible(true);
        });
        expect(document.querySelector('.octane-wired-loading')).not.toBeNull();

        mocks.catalogReady = true;
        view.rerender(<WiredCreatorToolsView key="loaded" />);
        act(() => store().setIsVisible(true));
        expect(document.querySelector('.octane-wired-loading')).toBeNull();
    });

    it('keeps the log and owners windows open without the menu, and closes all of it with the room', () => {
        const view = render(<WiredCreatorToolsView />);

        act(() => {
            store().setIsVisible(true);
            store().openRoomLogs();
            store().openManagedVariable({ variableId: '1', name: 'score', hasValue: true, type: 'user', isPersisted: true });
            store().setIsVisible(false);
        });
        expect(screen.queryByText('settings tab')).toBeNull();
        expect(screen.getByText(/room log/)).toBeInTheDocument();
        expect(screen.getByText('owners of score')).toBeInTheDocument();

        mocks.session = { roomId: 2 };
        view.rerender(<WiredCreatorToolsView />);
        expect(store()).toMatchObject({ isRoomLogsOpen: false, managedVariable: null });
    });

    it('closes when the right to read the wired is taken away', () => {
        const view = render(<WiredCreatorToolsView />);

        act(() => store().setIsVisible(true));
        mocks.roomSettings = { isLoaded: true, canInspect: false, canModify: false };
        view.rerender(<WiredCreatorToolsView />);
        expect(store().isVisible).toBe(false);
    });

    it('keeps the meaning of an error open when another tab is shown', () => {
        render(<WiredCreatorToolsView />);
        act(() => {
            store().setMonitorErrorLogs([{ errorId: 5, name: 'KILLED', category: 'ERROR', amount: 1, latestOccurredAtMs: 1_000 }]);
            store().setActiveTab('monitor');
            store().setIsVisible(true);
        });

        fireEvent.click(screen.getByRole('button', { name: 'KILLED' }));
        expect(document.querySelector('.octane-wired-error')).not.toBeNull();

        act(() => store().setActiveTab('settings'));
        expect(document.querySelector('.octane-wired-error')).not.toBeNull();
    });
});
