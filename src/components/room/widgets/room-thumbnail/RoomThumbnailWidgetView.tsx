import { GetGuestRoomMessageComposer, GetRoomEngine, type OctaneRectangle, type OctaneRenderTexture, ThumbnailStatusMessageEvent } from '@octane/renderer';
import { type FC, useCallback, useEffect, useRef, useState } from 'react';
import { CaptureCameraRenderMessage, GetCameraRenderMode, LocalizeText, RefreshRoomThumbnail, SendMessageComposer } from '../../../../api';
import { LayoutMiniCameraView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { RoomWidgetThumbnailEvent } from '../../../../events';
import { useMessageEvent, useNotificationActions, useRoom, useUiEvent } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useNavigatorUiStore } from '../../../../hooks/navigator/navigatorUiStore';

const THUMBNAIL_UPLOAD_TIMEOUT_MS = 10_000;

/**
 * The room thumbnail camera. On a phone the room info it is opened from fills the screen: it steps aside, so the room can
 * be seen and is drawn, and comes back when the camera closes.
 */
export const RoomThumbnailWidgetView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const uploadTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);
    const { roomSession = null, roomBackgroundColor = 0 } = useRoom('roomSession', 'roomBackgroundColor');
    const { simpleAlert = null } = useNotificationActions();
    const isHandheld = useIsHandheld();
    const roomInfoAsideRef = useRef(false);

    const open = () => {
        const navigator = useNavigatorUiStore.getState();

        if (isHandheld && navigator.isRoomInfoOpen) {
            roomInfoAsideRef.current = true;
            navigator.setRoomInfoOpen(false);
        }

        setIsVisible(true);
    };

    const close = () => {
        setIsVisible(false);

        if (!roomInfoAsideRef.current) return;

        roomInfoAsideRef.current = false;
        useNavigatorUiStore.getState().setRoomInfoOpen(true);
    };

    const clearUploadTimeout = useCallback(() => {
        if (!uploadTimeoutRef.current) return;

        clearTimeout(uploadTimeoutRef.current);
        uploadTimeoutRef.current = null;
    }, []);

    useEffect(() => clearUploadTimeout, [clearUploadTimeout]);

    useUiEvent([RoomWidgetThumbnailEvent.SHOW_THUMBNAIL, RoomWidgetThumbnailEvent.HIDE_THUMBNAIL, RoomWidgetThumbnailEvent.TOGGLE_THUMBNAIL], (event) => {
        switch (event.type) {
            case RoomWidgetThumbnailEvent.SHOW_THUMBNAIL:
                clearUploadTimeout();
                setIsSaving(false);
                open();
                return;
            case RoomWidgetThumbnailEvent.HIDE_THUMBNAIL:
                if (isSaving) return;
                close();
                return;
            case RoomWidgetThumbnailEvent.TOGGLE_THUMBNAIL:
                if (isSaving) return;
                if (isVisible) close();
                else open();
                return;
        }
    });

    const receiveTexture = async (texture: OctaneRenderTexture, frame?: InstanceType<typeof OctaneRectangle>) => {
        if (isSaving) return;

        // camera.render.mode "server": AIR RoomThumbnailCameraWidget sends the thumbnail scene at capture.
        const thumbnailMessage = GetCameraRenderMode() === 'server' ? CaptureCameraRenderMessage(frame, roomBackgroundColor, true) : null;

        if (GetCameraRenderMode() === 'server' && !thumbnailMessage) {
            texture?.destroy?.(true);
            simpleAlert(LocalizeText('camera.alert.too_much_stuff'));
            return;
        }

        setIsSaving(true);
        clearUploadTimeout();
        uploadTimeoutRef.current = setTimeout(() => {
            uploadTimeoutRef.current = null;
            setIsSaving(false);
            simpleAlert(LocalizeText('camera.error.creation'));
        }, THUMBNAIL_UPLOAD_TIMEOUT_MS);

        try {
            if (thumbnailMessage) SendMessageComposer(thumbnailMessage);
            else await GetRoomEngine().saveTextureAsScreenshot(texture, true);
        } catch {
            clearUploadTimeout();
            setIsSaving(false);
            simpleAlert(LocalizeText('camera.error.creation'));
        } finally {
            // createTextureFromRoom hands us a fresh render texture; it is ours to release.
            texture?.destroy?.(true);
        }
    };

    useMessageEvent<ThumbnailStatusMessageEvent>(ThumbnailStatusMessageEvent, (event) => {
        if (!isSaving) return;

        clearUploadTimeout();
        const parser = event.getParser();

        if (!parser.ok) {
            setIsSaving(false);
            simpleAlert(LocalizeText(parser.isRenderLimitHit ? 'camera.render.count.info' : 'camera.error.creation'));
            return;
        }

        const roomId = roomSession?.roomId ?? -1;

        setIsSaving(false);
        close();

        if (roomId > 0) {
            RefreshRoomThumbnail(roomId);
            SendMessageComposer(new GetGuestRoomMessageComposer(roomId, false, false));
        }

        simpleAlert(LocalizeText('navigator.thumbnail.camera.success'));
    });

    if (!isVisible) return null;

    return (
        <NativeTextTree>
            <LayoutMiniCameraView roomId={roomSession.roomId} textureReceiver={receiveTexture} isSaving={isSaving} onClose={() => !isSaving && close()} />
        </NativeTextTree>
    );
};
