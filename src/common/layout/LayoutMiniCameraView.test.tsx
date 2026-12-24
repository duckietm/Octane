import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blitRoomCanvasToViewfinder } from '../../api';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';
import { LayoutMiniCameraView } from './LayoutMiniCameraView';

const mocks = vi.hoisted(() => ({
    createTextureFromRoom: vi.fn(() => ({ id: 'texture' }))
}));

vi.mock('@octane/renderer', async () => {
    const actual = await vi.importActual<typeof import('@octane/renderer')>('@octane/renderer');

    return {
        ...actual,
        GetRoomEngine: () => ({ createTextureFromRoom: mocks.createTextureFromRoom }),
        OctaneRectangle: class {}
    };
});

vi.mock('../../api', () => ({
    LocalizeText: (key: string) => key,
    PlaySound: vi.fn(),
    SoundNames: { CAMERA_SHUTTER: 'camera-shutter' },
    blitRoomCanvasToViewfinder: vi.fn(),
    getViewfinderRoomFrame: vi.fn(() => ({ x: 3, y: 30, width: 110, height: 110 }))
}));

const mirror = vi.mocked(blitRoomCanvasToViewfinder);

describe('AIR room thumbnail viewfinder', () => {
    afterEach(() => {
        cleanup();
        useHandheldStore.setState({ layout: DESKTOP_LAYOUT });
    });

    it('submits at most one screenshot while the server request is pending', () => {
        const textureReceiver = vi.fn(() => new Promise<void>(() => undefined));
        render(<LayoutMiniCameraView roomId={42} textureReceiver={textureReceiver} onClose={vi.fn()} />);

        const saveButton = screen.getByRole('button', { name: 'navigator.thumbnail.camera.title.capture' });
        fireEvent.click(saveButton);
        fireEvent.click(saveButton);

        expect(textureReceiver).toHaveBeenCalledTimes(1);
        expect(saveButton).toBeDisabled();
    });

    it('is a clear frame over the room on a phone, with the same capture', async () => {
        useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } });
        mirror.mockClear();

        const textureReceiver = vi.fn(() => Promise.resolve());
        const onClose = vi.fn();
        const { baseElement } = render(<LayoutMiniCameraView roomId={42} textureReceiver={textureReceiver} onClose={onClose} />);

        expect(baseElement.querySelector('.octane-handheld-camera.is-thumbnail')).toBeInTheDocument();
        expect(baseElement.querySelector('.octane-room-thumbnail-camera')).toBeNull();

        const shutter = screen.getByRole('button', { name: 'navigator.thumbnail.camera.title.capture' });

        fireEvent.click(shutter);
        expect(textureReceiver).toHaveBeenCalledWith({ id: 'texture' }, { x: 3, y: 30, width: 110, height: 110 });
        await waitFor(() => expect(shutter).toBeEnabled());
        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbnail.camera.title.cancel' }));
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mirror).not.toHaveBeenCalled();
    });
});
