import type { ThumbnailStatusMessageParser } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { RoomWidgetThumbnailEvent } from '../../../../events';
import { useNavigatorUiStore } from '../../../../hooks/navigator/navigatorUiStore';
import { useHandheldStore } from '../../../../state/handheldStore';
import { RoomThumbnailWidgetView } from './RoomThumbnailWidgetView';

type ThumbnailStatus = { getParser: () => Pick<ThumbnailStatusMessageParser, 'isRenderLimitHit' | 'ok'> };

const mocks = vi.hoisted(() => ({
    captureCameraRenderMessage: vi.fn((): unknown => ({ id: 'thumbnail-scene' })),
    viewFits: true,
    octaneHandler: null as null | ((event: { roomId: number }) => void),
    renderMode: 'upload' as 'upload' | 'server',
    messageHandler: null as null | ((event: ThumbnailStatus) => void),
    refreshRoomThumbnail: vi.fn(),
    saveTextureAsScreenshot: vi.fn(() => Promise.resolve()),
    sendMessageComposer: vi.fn(),
    simpleAlert: vi.fn(),
    uiHandler: null as null | ((event: { type: string }) => void)
}));

vi.mock('@octane/renderer', async () => {
    const actual = await vi.importActual<typeof import('@octane/renderer')>('@octane/renderer');

    return {
        ...actual,
        GetRoomEngine: () => ({ saveTextureAsScreenshot: mocks.saveTextureAsScreenshot })
    };
});

vi.mock('../../../../api', () => ({
    CaptureCameraRenderMessage: mocks.captureCameraRenderMessage,
    GetCameraRenderMode: () => mocks.renderMode,
    isRoomViewFitForCamera: () => mocks.viewFits,
    LocalizeText: (key: string) => key,
    RefreshRoomThumbnail: mocks.refreshRoomThumbnail,
    SendMessageComposer: mocks.sendMessageComposer
}));

vi.mock('../../../../common', () => ({
    LayoutMiniCameraView: ({
        isSaving,
        onClose,
        textureReceiver
    }: {
        isSaving?: boolean;
        onClose: () => void;
        textureReceiver: (texture: unknown, frame: unknown) => void;
    }) => (
        <div role="dialog" aria-label="room-thumbnail-camera">
            <button
                type="button"
                disabled={isSaving}
                onClick={() => textureReceiver({ id: 'texture', destroy: vi.fn() }, { x: 10, y: 20, width: 110, height: 110 })}
            >
                navigator.thumbeditor.save
            </button>
            <button type="button" disabled={isSaving} onClick={onClose}>
                cancel
            </button>
        </div>
    )
}));

vi.mock('../../../../hooks', () => ({
    useMessageEvent: (_eventType: unknown, handler: (event: ThumbnailStatus) => void) => {
        mocks.messageHandler = handler;
    },
    useOctaneEvent: (_type: string, handler: (event: { roomId: number }) => void) => {
        mocks.octaneHandler = handler;
    },
    useNotificationActions: () => ({ simpleAlert: mocks.simpleAlert }),
    useRoom: () => ({ roomSession: { roomId: 42 }, roomBackgroundColor: 0x123456 }),
    useUiEvent: (_types: string[], handler: (event: { type: string }) => void) => {
        mocks.uiHandler = handler;
    }
}));

afterEach(() => {
    vi.useRealTimers();
    cleanup();
    mocks.messageHandler = null;
    mocks.renderMode = 'upload';
    mocks.viewFits = true;
    mocks.captureCameraRenderMessage.mockClear();
    mocks.refreshRoomThumbnail.mockClear();
    mocks.saveTextureAsScreenshot.mockClear();
    mocks.sendMessageComposer.mockClear();
    mocks.simpleAlert.mockClear();
    mocks.uiHandler = null;
    useHandheldStore.setState({ layout: DESKTOP_LAYOUT });
    useNavigatorUiStore.setState({ isRoomInfoOpen: false });
});

const openCamera = () => {
    render(<RoomThumbnailWidgetView />);
    act(() => mocks.uiHandler?.({ type: RoomWidgetThumbnailEvent.SHOW_THUMBNAIL }));
};

describe('the room info the camera was opened from', () => {
    const toggle = () => act(() => mocks.uiHandler?.({ type: RoomWidgetThumbnailEvent.TOGGLE_THUMBNAIL }));
    const isRoomInfoOpen = () => useNavigatorUiStore.getState().isRoomInfoOpen;

    it('steps aside on a phone and comes back after cancel and after saving', async () => {
        useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } });
        useNavigatorUiStore.setState({ isRoomInfoOpen: true });
        render(<RoomThumbnailWidgetView />);

        toggle();
        expect(isRoomInfoOpen()).toBe(false);
        fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
        expect(isRoomInfoOpen()).toBe(true);

        toggle();
        expect(isRoomInfoOpen()).toBe(false);
        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbeditor.save' }));
        await waitFor(() => expect(mocks.saveTextureAsScreenshot).toHaveBeenCalledTimes(1));
        act(() => mocks.messageHandler?.({ getParser: () => ({ isRenderLimitHit: false, ok: true }) }));
        expect(isRoomInfoOpen()).toBe(true);
    });

    it('stays open on the desktop, and is not opened when it was closed', () => {
        useNavigatorUiStore.setState({ isRoomInfoOpen: true });
        render(<RoomThumbnailWidgetView />);
        toggle();
        expect(isRoomInfoOpen()).toBe(true);
        toggle();

        useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } });
        useNavigatorUiStore.setState({ isRoomInfoOpen: false });
        toggle();
        fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
        expect(isRoomInfoOpen()).toBe(false);
    });
});

describe('the room view the thumbnail is taken of', () => {
    it('has to be upright and not zoomed out', () => {
        mocks.viewFits = false;
        openCamera();

        expect(screen.queryByRole('dialog', { name: 'room-thumbnail-camera' })).not.toBeInTheDocument();
        expect(mocks.simpleAlert).toHaveBeenCalledWith('camera.zoom.missing.body', null, null, null, 'camera.zoom.missing.header');
    });

    it('closes the camera when it changes', () => {
        openCamera();
        act(() => mocks.octaneHandler?.({ roomId: 42 }));
        expect(screen.getByRole('dialog', { name: 'room-thumbnail-camera' })).toBeInTheDocument();
        mocks.viewFits = false;
        act(() => mocks.octaneHandler?.({ roomId: 42 }));
        expect(screen.queryByRole('dialog', { name: 'room-thumbnail-camera' })).not.toBeInTheDocument();
    });
});

describe('AIR room thumbnail server handshake', () => {
    it('keeps the camera open and locked until the server acknowledges the upload', async () => {
        openCamera();

        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbeditor.save' }));

        await waitFor(() => expect(screen.getByRole('dialog', { name: 'room-thumbnail-camera' })).toBeInTheDocument());
        expect(screen.getByRole('button', { name: 'navigator.thumbeditor.save' })).toBeDisabled();
    });

    it('closes and refreshes the saved room thumbnail after server success', async () => {
        openCamera();
        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbeditor.save' }));
        await waitFor(() => expect(mocks.saveTextureAsScreenshot).toHaveBeenCalledTimes(1));

        act(() => mocks.messageHandler?.({ getParser: () => ({ isRenderLimitHit: false, ok: true }) }));

        expect(screen.queryByRole('dialog', { name: 'room-thumbnail-camera' })).not.toBeInTheDocument();
        expect(mocks.refreshRoomThumbnail).toHaveBeenCalledWith(42);
        expect(mocks.simpleAlert).toHaveBeenCalledWith('navigator.thumbnail.camera.success');
    });

    it('keeps the camera usable when the server rejects the thumbnail', async () => {
        openCamera();
        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbeditor.save' }));
        await waitFor(() => expect(mocks.saveTextureAsScreenshot).toHaveBeenCalledTimes(1));

        act(() => mocks.messageHandler?.({ getParser: () => ({ isRenderLimitHit: true, ok: false }) }));

        expect(screen.getByRole('dialog', { name: 'room-thumbnail-camera' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'navigator.thumbeditor.save' })).toBeEnabled();
        expect(mocks.simpleAlert).toHaveBeenCalledWith('camera.render.count.info');
    });

    it('unlocks the camera if the server never sends a thumbnail status', async () => {
        vi.useFakeTimers();
        openCamera();
        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbeditor.save' }));
        await act(async () => Promise.resolve());

        act(() => vi.advanceTimersByTime(10_000));

        expect(screen.getByRole('button', { name: 'navigator.thumbeditor.save' })).toBeEnabled();
        expect(mocks.simpleAlert).toHaveBeenCalledWith('camera.error.creation');
    });

    it('sends the AIR thumbnail scene from the viewfinder frame when the server renders', async () => {
        mocks.renderMode = 'server';
        openCamera();
        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbeditor.save' }));

        await waitFor(() => expect(mocks.sendMessageComposer).toHaveBeenCalledWith({ id: 'thumbnail-scene' }));
        expect(mocks.captureCameraRenderMessage).toHaveBeenCalledWith({ x: 10, y: 20, width: 110, height: 110 }, 0x123456, true);
        expect(mocks.saveTextureAsScreenshot).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'navigator.thumbeditor.save' })).toBeDisabled();
    });

    it('alerts like AIR when the thumbnail scene cannot be built', async () => {
        mocks.renderMode = 'server';
        mocks.captureCameraRenderMessage.mockReturnValueOnce(null);
        openCamera();
        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbeditor.save' }));

        await waitFor(() => expect(mocks.simpleAlert).toHaveBeenCalledWith('camera.alert.too_much_stuff'));
        expect(mocks.sendMessageComposer).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'navigator.thumbeditor.save' })).toBeEnabled();
    });
});
