import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type MessageHandler = (event: { getParser: () => { cameraDisabled: boolean } }) => void;

const mocks = vi.hoisted(() => ({
    cameraDisabled: false,
    cameraAllowed: true,
    viewFits: true,
    roomId: 7,
    pictureRoomId: 7,
    simpleAlert: vi.fn(),
    links: [] as { linkReceived: (url: string) => void }[],
    messageHandlers: [] as { type: unknown; handler: MessageHandler }[]
}));

vi.mock('@octane/renderer', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@octane/renderer');

    return {
        ...actual,
        AddLinkEventTracker: (tracker: { linkReceived: (url: string) => void }) => mocks.links.push(tracker),
        RemoveLinkEventTracker: (tracker: { linkReceived: (url: string) => void }) => {
            mocks.links = mocks.links.filter((entry) => entry !== tracker);
        },
        GetRoomEngine: () => ({
            get activeRoomHasCameraDisabled() {
                return mocks.cameraDisabled;
            }
        }),
        GetSessionDataManager: () => ({ isSafetyLocked: false })
    };
});

vi.mock('../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    isRoomViewFitForCamera: () => mocks.viewFits,
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

vi.mock('../../hooks', () => ({
    useAchievements: () => ({ achievementCategories: [] }),
    useCamera: () => ({
        cameraRoll: [{ roomId: mocks.pictureRoomId }],
        selectedPictureIndex: 0,
        setSelectedPictureIndex: vi.fn(),
        setActivePictureSlotIndex: vi.fn(),
        setCameraRoll: vi.fn()
    }),
    useMessageEvent: (type: unknown, handler: MessageHandler) => mocks.messageHandlers.push({ type, handler }),
    useNotificationActions: () => ({ simpleAlert: mocks.simpleAlert }),
    useOctaneEvent: vi.fn(),
    usePerkAllowed: () => mocks.cameraAllowed,
    useRoom: () => ({ roomSession: { roomId: mocks.roomId } })
}));

vi.mock('./views/CameraWidgetCaptureView', () => ({
    CameraWidgetCaptureView: ({ onEdit }: { onEdit: () => void }) => (
        <button type="button" onClick={onEdit}>
            viewfinder
        </button>
    )
}));
vi.mock('./views/CameraWidgetCheckoutView', () => ({ CameraWidgetCheckoutView: () => <div>checkout</div> }));
vi.mock('./views/editor/CameraWidgetEditorView', () => ({
    CameraWidgetEditorView: ({ onCheckout }: { onCheckout: (url: string, effects: unknown[], zoom: boolean) => void }) => (
        <button type="button" onClick={() => onCheckout('data:image/png;base64,A', [], false)}>
            editor
        </button>
    )
}));

import { ConfigurationItemStatesEvent } from '@octane/renderer';
import { CameraWidgetView } from './CameraWidgetView';

const openLink = (url: string) =>
    act(() => {
        for (const tracker of [...mocks.links]) tracker.linkReceived(url);
    });

describe('CameraWidgetView camera disabler (AIR ConfigurationItemStates.cameraDisabled)', () => {
    beforeEach(() => {
        mocks.cameraDisabled = false;
        mocks.cameraAllowed = true;
        mocks.viewFits = true;
        mocks.pictureRoomId = 7;
        mocks.simpleAlert.mockClear();
        mocks.links = [];
        mocks.messageHandlers = [];
    });

    afterEach(() => cleanup());

    it('refuses to open the camera in a room whose camera is off', () => {
        mocks.cameraDisabled = true;
        render(<CameraWidgetView />);

        openLink('camera/show');

        expect(screen.queryByText('viewfinder')).toBeNull();
        expect(mocks.simpleAlert).toHaveBeenCalledWith('The camera is turned off in this room.', null, null, null, 'Camera');
    });

    it('closes an open camera when the room turns its camera off', () => {
        render(<CameraWidgetView />);

        openLink('camera/show');
        expect(screen.getByText('viewfinder')).toBeTruthy();

        const handlers = mocks.messageHandlers.filter((entry) => entry.type === ConfigurationItemStatesEvent);

        act(() => {
            for (const { handler } of handlers) handler({ getParser: () => ({ cameraDisabled: false }) });
        });
        expect(screen.getByText('viewfinder')).toBeTruthy();

        act(() => {
            for (const { handler } of handlers) handler({ getParser: () => ({ cameraDisabled: true }) });
        });
        expect(screen.queryByText('viewfinder')).toBeNull();
    });

    it('stays shut without the camera permission', () => {
        mocks.cameraAllowed = false;
        render(<CameraWidgetView />);

        openLink('camera/show');
        openLink('camera/toggle');

        expect(screen.queryByText('viewfinder')).toBeNull();
    });

    it('stays shut in a zoomed-out or flipped room and says so', () => {
        mocks.viewFits = false;
        render(<CameraWidgetView />);

        openLink('camera/toggle');

        expect(screen.queryByText('viewfinder')).toBeNull();
        expect(mocks.simpleAlert).toHaveBeenCalledWith('camera.zoom.missing.body', null, null, null, 'camera.zoom.missing.header');
    });

    it('goes back to the viewfinder from the editor and the checkout', () => {
        render(<CameraWidgetView />);

        openLink('camera/toggle');
        fireEvent.click(screen.getByText('viewfinder'));
        openLink('camera/toggle');
        fireEvent.click(screen.getByText('viewfinder'));
        fireEvent.click(screen.getByText('editor'));
        expect(screen.getByText('checkout')).toBeTruthy();
        openLink('camera/toggle');
        expect(screen.getByText('viewfinder')).toBeTruthy();
        openLink('camera/toggle');
        expect(screen.queryByText('viewfinder')).toBeNull();
    });

    it('does not take a picture of another room to the checkout', () => {
        mocks.pictureRoomId = 9;
        render(<CameraWidgetView />);

        openLink('camera/toggle');
        fireEvent.click(screen.getByText('viewfinder'));
        fireEvent.click(screen.getByText('editor'));

        expect(screen.queryByText('checkout')).toBeNull();
        expect(mocks.simpleAlert).toHaveBeenCalledWith(
            'You can only buy or publish a photo in the room where you took it.',
            null,
            null,
            null,
            'generic.alert.title'
        );
    });
});
