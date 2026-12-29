import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Capture handlers registered by useMessageEvent / useOctaneEvent so we can fire fake events.
const simpleAlert = vi.fn();
const messageHandlers = new Map<unknown, (event: unknown) => void>();
const octaneHandlers = new Map<unknown, (event: unknown) => void>();

vi.mock('../../hooks', async () => {
    return {
        useMessageEvent: (eventClass: unknown, handler: (event: unknown) => void) => {
            messageHandlers.set(eventClass, handler);
        },
        useOctaneEvent: (eventType: unknown, handler: (event: unknown) => void) => {
            octaneHandlers.set(eventType, handler);
        },
        useNotificationActions: () => ({ simpleAlert })
    };
});

// Spy SendMessageComposer — use importOriginal to keep all other api exports intact
// (DraggableWindow et al. rely on GetLocalStorage and others at mount time).
const sendMessageComposer = vi.fn();
vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();
    return {
        ...actual,
        SendMessageComposer: (...args: unknown[]) => sendMessageComposer(...args),
        LocalizeText: (key: string) => key
    };
});

import {
    AddLinkEventTracker,
    CreateLinkEvent,
    FloorHeightMapEvent,
    GetOccupiedTilesMessageComposer,
    GetRoomEntryTileMessageComposer,
    RemoveLinkEventTracker,
    RoomEngineEvent,
    RoomEntryTileMessageEvent,
    RoomOccupiedTilesMessageEvent,
    RoomVisualizationSettingsEvent,
    UpdateFloorPropertiesMessageComposer
} from '@octane/renderer';
import { useHandheldStore } from '../../state/handheldStore';
import { FloorplanEditorView } from './FloorplanEditorView';

// The Button component in this codebase renders as a <div> (via Base), not <button>.
// OctaneCardView portals everything into #draggable-windows-container.
// Find a clickable element by its exact trimmed text content in the portal.
const findByExactText = (text: string): Element | undefined => {
    const container = document.getElementById('draggable-windows-container') ?? document.body;
    return Array.from(container.querySelectorAll('button, div')).find((el: Element) => el.textContent?.trim() === text);
};

describe('FloorplanEditorView container', () => {
    // Load the editor once up front, so the first open is not also waiting for its module.
    beforeAll(async () => {
        await import('./FloorplanEditorPanel');
    });

    beforeEach(() => {
        messageHandlers.clear();
        octaneHandlers.clear();
        sendMessageComposer.mockClear();
        (AddLinkEventTracker as ReturnType<typeof vi.fn>).mockClear();
        (RemoveLinkEventTracker as ReturnType<typeof vi.fn>).mockClear();
    });

    afterEach(() => cleanup());

    // The editor itself sits behind a Suspense boundary: its module is fetched on the first open,
    // which is a real import and not a microtask, so the window has to be waited for.
    const waitForPanel = () => waitFor(() => expect(document.getElementById('draggable-windows-container')?.childElementCount ?? 0).toBeGreaterThan(0));

    const openEditor = async () => {
        render(<FloorplanEditorView />);
        // Trigger link tracker: 'floor-editor/show' to make editor visible
        const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
        act(() => tracker.linkReceived('floor-editor/show'));
        await waitForPanel();
    };

    it('registers a link tracker on mount with floor-editor/ prefix', () => {
        render(<FloorplanEditorView />);
        expect(AddLinkEventTracker).toHaveBeenCalledTimes(1);
        const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
        expect(tracker.eventUrlPrefix).toBe('floor-editor/');
    });

    it('has a help button beside the close button that opens the Builders Club info page', async () => {
        await openEditor();
        const help = document.querySelector('.fp-header-help') as HTMLElement;

        expect(help?.getAttribute('aria-label')).toBe('Help');
        fireEvent.click(help);
        expect(CreateLinkEvent).toHaveBeenCalledWith('habbopages/builders-club/info');
    });

    it('dispatches GetRoomEntryTileMessageComposer when editor becomes visible', async () => {
        await openEditor();
        const composers = sendMessageComposer.mock.calls.map((c: unknown[]) => c[0]);
        const entryComposer = composers.find((c: unknown) => c instanceof GetRoomEntryTileMessageComposer);
        expect(entryComposer).toBeTruthy();
    });

    it('dispatches GetOccupiedTilesMessageComposer when editor becomes visible', async () => {
        await openEditor();
        const composers = sendMessageComposer.mock.calls.map((c: unknown[]) => c[0]);
        const occupiedComposer = composers.find((c: unknown) => c instanceof GetOccupiedTilesMessageComposer);
        expect(occupiedComposer).toBeTruthy();
    });

    it('seeds door from RoomEntryTileMessageEvent', async () => {
        await openEditor();
        const handler = messageHandlers.get(RoomEntryTileMessageEvent);
        expect(handler).toBeTruthy();
        act(() => handler({ getParser: () => ({ x: 3, y: 4, direction: 6 }) }));
        // Seed tilemap + thickness so Save is callable
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        act(() => fhmHandler({ getParser: () => ({ model: '00\rxq', wallHeight: 5 }) }));
        const rvsHandler = messageHandlers.get(RoomVisualizationSettingsEvent);
        act(() => rvsHandler({ getParser: () => ({ thicknessWall: 1, thicknessFloor: 1 }) }));
        // With LocalizeText mocked to identity, the button text is literally the i18n key.
        // findByExactText matches by exact label, whatever element renders it.
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn);
        expect(sendMessageComposer).toHaveBeenCalledTimes(1);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.doorX).toBe(3);
        expect(composer.doorY).toBe(4);
        expect(composer.dir).toBe(6);
    });

    it('Save composer carries wallHeight - 1 from the reducer state', async () => {
        await openEditor();
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        // parser.wallHeight = 4 → state.wallHeight = 4 + 1 = 5 → Save sends 5 - 1 = 4
        act(() => fhmHandler({ getParser: () => ({ model: '0', wallHeight: 4 }) }));
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.wallHeight).toBe(4);
    });

    it('Save composer thickness goes through convertNumbersForSaving', async () => {
        await openEditor();
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        act(() => fhmHandler({ getParser: () => ({ model: '0', wallHeight: 0 }) }));
        const rvsHandler = messageHandlers.get(RoomVisualizationSettingsEvent);
        // server sends 2 for both; convertSettingToNumber(2) = 3; reducer stores thickness=3
        // Save applies convertNumbersForSaving(3) = 1
        act(() => rvsHandler({ getParser: () => ({ thicknessWall: 2, thicknessFloor: 2 }) }));
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.thicknessWall).toBe(1);
        expect(composer.thicknessFloor).toBe(1);
    });

    it('loads the floor plan and thickness the server sent on room entry, before the editor was opened', async () => {
        render(<FloorplanEditorView />);
        // The room was entered long before the editor's module loads: the packets reach only the shell.
        act(() => messageHandlers.get(FloorHeightMapEvent)({ getParser: () => ({ model: '00\r0x', wallHeight: 3 }) }));
        act(() => messageHandlers.get(RoomVisualizationSettingsEvent)({ getParser: () => ({ thicknessWall: 2, thicknessFloor: 0.5 }) }));
        const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
        act(() => tracker.linkReceived('floor-editor/show'));
        await waitForPanel();
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.tilemap).toBe('00\r0x');
        expect(composer.wallHeight).toBe(3);
        expect(composer.thicknessWall).toBe(1);
        expect(composer.thicknessFloor).toBe(-1);
    });

    it('RoomOccupiedTilesMessageEvent marks tiles occupied without altering the saved tilemap', async () => {
        await openEditor();
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        // 2x2 grid: '00\r00' → rows 0 and 1, each with 2 walkable tiles
        act(() => fhmHandler({ getParser: () => ({ model: '00\r00', wallHeight: 0 }) }));
        const occHandler = messageHandlers.get(RoomOccupiedTilesMessageEvent);
        expect(occHandler).toBeTruthy();
        // Mark col 1 of row 0 as occupied; blockedTilesMap[row][col]
        const blockedTilesMap = [
            [false, true],
            [false, false]
        ];
        act(() => occHandler({ getParser: () => ({ blockedTilesMap }) }));
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        // Occupied is purely informational: the tile stays walkable and the
        // saved tilemap is unchanged (row 0 stays '00', NOT voided to '0x').
        expect(composer.tilemap.split(/\r/)[0]).toBe('00');
    });

    it('the pick-up switch reaches the save', async () => {
        await openEditor();
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        act(() => fhmHandler({ getParser: () => ({ model: '00', wallHeight: 0 }) }));
        const saveBtn = findByExactText('floor.plan.editor.save');

        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn);
        expect(sendMessageComposer.mock.calls[0][0].autoPickup).toBe(false);

        const toggle = document.querySelector('[data-testid="floorplan-auto-pickup"]');
        expect(toggle?.getAttribute('data-active')).toBe('false');
        fireEvent.click(toggle);
        expect(toggle?.getAttribute('data-active')).toBe('true');

        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn);
        expect(sendMessageComposer.mock.calls[0][0].autoPickup).toBe(true);
    });

    it('RoomEngineEvent.DISPOSED hides the editor', async () => {
        render(<FloorplanEditorView />);
        const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
        act(() => tracker.linkReceived('floor-editor/show'));
        await waitForPanel();
        // Editor should be visible — OctaneCardHeaderView renders the title
        expect(document.body.textContent).toContain('floor.plan.editor.title');
        const disposeHandler = octaneHandlers.get(RoomEngineEvent.DISPOSED);
        expect(disposeHandler).toBeTruthy();
        act(() => disposeHandler({}));
        expect(document.body.textContent).not.toContain('floor.plan.editor.title');
    });

    it('a closed inventory or catalog preview does not hide the editor', async () => {
        render(<FloorplanEditorView />);
        const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
        act(() => tracker.linkReceived('floor-editor/show'));
        await waitForPanel();
        const disposeHandler = octaneHandlers.get(RoomEngineEvent.DISPOSED);
        act(() => disposeHandler({ roomId: 0x7fff0001 }));
        expect(document.body.textContent).toContain('floor.plan.editor.title');
    });

    it('cleans up the link tracker on unmount', () => {
        const { unmount } = render(<FloorplanEditorView />);
        expect(RemoveLinkEventTracker).not.toHaveBeenCalled();
        unmount();
        expect(RemoveLinkEventTracker).toHaveBeenCalledTimes(1);
    });

    it('shows only the flat preview, with no 3D switch (WebGL is too heavy for some devices)', async () => {
        window.localStorage.setItem('octane.floorplan.preview3d', 'true');
        try {
            await openEditor();
            const container = document.getElementById('draggable-windows-container') ?? document.body;

            expect(container.querySelector('[data-testid="floorplan-preview-2d"]')).toBeTruthy();
            expect(container.querySelector('[data-testid="floorplan-3d"]')).toBeNull();
            expect(container.querySelector('[data-testid="floorplan-view-switch"]')).toBeNull();
        } finally {
            window.localStorage.removeItem('octane.floorplan.preview3d');
        }
    });

    const click = (testId: string) => fireEvent.click(document.querySelector(`[data-testid="${testId}"]`) as HTMLElement);
    const sent = () => sendMessageComposer.mock.calls.map((call: unknown[]) => call[0]);

    it('sends a plan typed as text the way the server reads it, and keeps the text window open', async () => {
        await openEditor();
        act(() => messageHandlers.get(FloorHeightMapEvent)({ getParser: () => ({ model: '00', wallHeight: -1 }) }));
        fireEvent.click(findByExactText('floor.plan.editor.import.export'));
        fireEvent.change(document.querySelector('textarea') as HTMLTextAreaElement, { target: { value: '00\n000\n' } });
        sendMessageComposer.mockClear();
        click('import-save');

        const composer = sendMessageComposer.mock.calls[0][0];

        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.tilemap).toBe('00x\r000');
        expect(composer.wallHeight).toBe(-1);
        expect(document.querySelector('textarea')).toBeTruthy();
    });

    it('asks the room for its door and its furni again when the changes are undone', async () => {
        await openEditor();
        act(() => messageHandlers.get(FloorHeightMapEvent)({ getParser: () => ({ model: '00', wallHeight: 0 }) }));
        sendMessageComposer.mockClear();
        fireEvent.click(findByExactText('floor.plan.editor.reload'));

        expect(sent().some((composer) => composer instanceof GetRoomEntryTileMessageComposer)).toBe(true);
        expect(sent().some((composer) => composer instanceof GetOccupiedTilesMessageComposer)).toBe(true);
    });

    it('has the sheet with its three pages on a phone', async () => {
        document.documentElement.setAttribute('data-handheld', 'portrait');
        useHandheldStore.setState({ layout: { ...useHandheldStore.getState().layout, active: true } });

        try {
            await openEditor();
            act(() => messageHandlers.get(FloorHeightMapEvent)({ getParser: () => ({ model: '00', wallHeight: 3 }) }));

            const tabs = Array.from(document.querySelectorAll('.octane-handheld-sheet__tab'));

            expect(tabs).toHaveLength(3);
            fireEvent.click(tabs[1]);
            expect(document.querySelector('[data-testid="wall-height-badge"]')?.textContent).toBe('4');
            click('floorplan-auto-pickup');
            sendMessageComposer.mockClear();
            click('floorplan-save');
            expect(sendMessageComposer.mock.calls[0][0]).toMatchObject({ tilemap: '00', wallHeight: 3, autoPickup: true });

            fireEvent.click(tabs[2]);
            fireEvent.change(document.querySelector('textarea') as HTMLTextAreaElement, { target: { value: '00\n00' } });
            click('import-load');
            click('floorplan-save');
            expect(sendMessageComposer.mock.calls[1][0].tilemap).toBe('00\r00');
        } finally {
            document.documentElement.removeAttribute('data-handheld');
            useHandheldStore.setState({ layout: { ...useHandheldStore.getState().layout, active: false } });
        }
    });
});
