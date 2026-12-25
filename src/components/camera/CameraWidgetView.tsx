import {
    AddLinkEventTracker,
    ConfigurationItemStatesEvent,
    GetRoomEngine,
    GetSessionDataManager,
    type ILinkEventTracker,
    type IRoomCameraWidgetSelectedEffect,
    PerkEnum,
    RemoveLinkEventTracker,
    RoomEngineEvent,
    RoomSessionEvent
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useMemo, useState } from 'react';
import { type CameraPicture, GetConfigurationValue, isRoomViewFitForCamera, LocalizeText, localizeWithFallback } from '../../api';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useAchievements, useCamera, useMessageEvent, useNotificationActions, useOctaneEvent, usePerkAllowed, useRoom } from '../../hooks';
import { getCameraAchievementLevel } from './CameraAirUtilities';
import { CameraWidgetCaptureView } from './views/CameraWidgetCaptureView';
import { CameraWidgetCheckoutView } from './views/CameraWidgetCheckoutView';
import { CameraWidgetEditorView } from './views/editor/CameraWidgetEditorView';

const MODE_NONE: number = 0;
const MODE_CAPTURE: number = 1;
const MODE_EDITOR: number = 2;
const MODE_CHECKOUT: number = 3;

/** AIR RoomSession.cameraDisabled: the room's camera disabler is on (ConfigurationItemStates). False on an older renderer. */
const isCameraDisabledInRoom = (): boolean => GetRoomEngine()?.activeRoomHasCameraDisabled === true;

export const CameraWidgetView: FC = () => {
    const [mode, setMode] = useState<number>(MODE_NONE);
    const [base64Url, setSavedPictureUrl] = useState<string>(null);
    // What the checkout sends when the server renders (camera.render.mode "server"): the photo's scene, effects, zoom.
    const [checkout, setCheckout] = useState<{ picture: CameraPicture; effects: IRoomCameraWidgetSelectedEffect[]; zoom: number }>(null);
    const {
        availableEffects = [],
        selectedPictureIndex = -1,
        setSelectedPictureIndex = null,
        setActivePictureSlotIndex = null,
        cameraRoll = Array(5).fill(null),
        setCameraRoll = null,
        price = { credits: 0, duckets: 0, publishDucketPrice: 0 }
    } = useCamera();
    const { achievementCategories = [] } = useAchievements('achievementCategories');
    const { simpleAlert = null } = useNotificationActions();
    const { roomSession = null } = useRoom('roomSession');
    const isCameraAllowed = usePerkAllowed(PerkEnum.CAMERA);

    const myLevel = useMemo(() => getCameraAchievementLevel(achievementCategories), [achievementCategories]);

    const openCamera = useCallback(() => {
        if (!roomSession || !isCameraAllowed) return;

        // AIR CameraWidget.startTakingPhoto refuses before anything else while the room's camera is off.
        if (isCameraDisabledInRoom()) {
            simpleAlert(
                localizeWithFallback('camera.alert.disabled_in_room', 'The camera is turned off in this room.'),
                null,
                null,
                null,
                localizeWithFallback('camera.interface.title', 'Camera')
            );
            return;
        }

        if (!isRoomViewFitForCamera(roomSession.roomId)) {
            simpleAlert(LocalizeText('camera.zoom.missing.body'), null, null, null, LocalizeText('camera.zoom.missing.header'));
            return;
        }

        setSelectedPictureIndex(-1);
        setMode(MODE_CAPTURE);
    }, [isCameraAllowed, roomSession, setSelectedPictureIndex, simpleAlert]);

    const processAction = (type: string) => {
        switch (type) {
            case 'close':
                setSelectedPictureIndex(-1);
                setMode(MODE_NONE);
                return;
            case 'edit':
                if (selectedPictureIndex < 0 || !cameraRoll[selectedPictureIndex]) return;

                if (!GetConfigurationValue<boolean>('camera.effects.enabled', true)) {
                    checkoutPictureUrl(cameraRoll[selectedPictureIndex].imageUrl);
                    return;
                }

                setMode(MODE_EDITOR);
                return;
            case 'delete':
                if (selectedPictureIndex < 0) return;

                cameraRoll[selectedPictureIndex]?.texture?.destroy?.(true);
                setCameraRoll((previous) => previous.map((picture, index) => (index === selectedPictureIndex ? null : picture)));
                setActivePictureSlotIndex(selectedPictureIndex);
                // AIR returns to the live viewfinder after deleting the selected
                // roll slot; it never previews whichever photo shifted into it.
                setSelectedPictureIndex(-1);
                return;
            case 'editor_cancel':
                openCamera();
                return;
        }
    };

    const checkoutPictureUrl = (pictureUrl: string, effects: IRoomCameraWidgetSelectedEffect[] = [], zoom: number = 1) => {
        if (GetSessionDataManager().isSafetyLocked) {
            simpleAlert(LocalizeText('notifications.text.safety_locked'), null, null, null, LocalizeText('generic.alert.title'));

            // With effects disabled AIR enters the (headless) lab directly from
            // the viewfinder, then disposes it when the safety check refuses
            // checkout. There is no editor window to return to in that path.
            if (!GetConfigurationValue<boolean>('camera.effects.enabled', true)) {
                setSelectedPictureIndex(-1);
                setMode(MODE_NONE);
            }

            return;
        }

        const picture = cameraRoll[selectedPictureIndex] ?? null;

        if (picture?.roomId && picture.roomId !== roomSession?.roomId) {
            simpleAlert(
                localizeWithFallback('camera.alert.other_room', 'You can only buy or publish a photo in the room where you took it.'),
                null,
                null,
                null,
                LocalizeText('generic.alert.title')
            );
            return;
        }

        setSavedPictureUrl(pictureUrl);
        setCheckout({ picture, effects, zoom });
        setMode(MODE_CHECKOUT);
    };

    useOctaneEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, () => {
        setSelectedPictureIndex(-1);
        setMode(MODE_NONE);
    });

    // AIR CameraWidgetHandler.onConfigurationItemStates: a camera disabler switched on closes the open camera.
    useMessageEvent<ConfigurationItemStatesEvent>(ConfigurationItemStatesEvent, (event) => {
        if (!event.getParser()?.cameraDisabled) return;

        setSelectedPictureIndex(-1);
        setMode(MODE_NONE);
    });

    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.ROOM_ZOOMED, (event) => {
        if (!roomSession || event.roomId !== roomSession.roomId || isRoomViewFitForCamera(event.roomId)) return;

        setSelectedPictureIndex(-1);
        setMode(MODE_NONE);
    });

    /** AIR CameraWidget.startTakingPhoto: the camera button in the editor or the checkout goes back to the viewfinder. */
    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        openCamera();
                        return;
                    case 'hide':
                        setSelectedPictureIndex(-1);
                        setMode(MODE_NONE);
                        return;
                    case 'toggle':
                        setSelectedPictureIndex(-1);

                        if (mode === MODE_CAPTURE) setMode(MODE_NONE);
                        else openCamera();
                        return;
                }
            },
            eventUrlPrefix: 'camera/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [mode, openCamera, setSelectedPictureIndex]);

    if (mode === MODE_NONE) return null;

    return (
        <NativeTextTree>
            {mode === MODE_CAPTURE && (
                <CameraWidgetCaptureView onClose={() => processAction('close')} onDelete={() => processAction('delete')} onEdit={() => processAction('edit')} />
            )}
            {mode === MODE_EDITOR && cameraRoll[selectedPictureIndex] && (
                <CameraWidgetEditorView
                    availableEffects={availableEffects}
                    myLevel={myLevel}
                    picture={cameraRoll[selectedPictureIndex]}
                    onCancel={() => processAction('editor_cancel')}
                    onCheckout={checkoutPictureUrl}
                    onClose={() => processAction('close')}
                />
            )}
            {mode === MODE_CHECKOUT && (
                <CameraWidgetCheckoutView
                    availableEffects={availableEffects}
                    base64Url={base64Url}
                    effects={checkout?.effects}
                    picture={checkout?.picture}
                    zoom={checkout?.zoom}
                    price={price}
                    onCancelClick={() => processAction('editor_cancel')}
                    onCloseClick={() => processAction('editor_cancel')}
                ></CameraWidgetCheckoutView>
            )}
        </NativeTextTree>
    );
};
