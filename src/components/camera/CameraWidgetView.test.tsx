import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type MessageHandler = (event: { getParser: () => { cameraDisabled: boolean } }) => void;

const mocks = vi.hoisted(() => ({
    cameraDisabled: false,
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
            },
            getRoomInstanceRenderingCanvasScale: () => 1,
            getRoomInstanceGeometry: () => null
        }),
        GetSessionDataManager: () => ({ isSafetyLocked: false })
    };
});

vi.mock('../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

vi.mock('../../hooks', () => ({
    useAchievements: () => ({ achievementCategories: [] }),
    useCamera: () => ({ setSelectedPictureIndex: vi.fn(), setActivePictureSlotIndex: vi.fn(), setCameraRoll: vi.fn() }),
    useMessageEvent: (type: unknown, handler: MessageHandler) => mocks.messageHandlers.push({ type, handler }),
    useNotificationActions: () => ({ simpleAlert: mocks.simpleAlert }),
    useOctaneEvent: vi.fn(),
    useRoom: () => ({ roomSession: { roomId: 7 } })
}));

vi.mock('./views/CameraWidgetCaptureView', () => ({ CameraWidgetCaptureView: () => <div>viewfinder</div> }));
vi.mock('./views/CameraWidgetCheckoutView', () => ({ CameraWidgetCheckoutView: () => null }));
vi.mock('./views/editor/CameraWidgetEditorView', () => ({ CameraWidgetEditorView: () => null }));

import { ConfigurationItemStatesEvent } from '@octane/renderer';
import { CameraWidgetView } from './CameraWidgetView';

const openLink = (url: string) =>
    act(() => {
        for (const tracker of [...mocks.links]) tracker.linkReceived(url);
    });

describe('CameraWidgetView camera disabler (AIR ConfigurationItemStates.cameraDisabled)', () => {
    beforeEach(() => {
        mocks.cameraDisabled = false;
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
});
