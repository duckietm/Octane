import {
    CreateLinkEvent,
    GetRoomCameraWidgetManager,
    type IRoomCameraWidgetEffect,
    type IRoomCameraWidgetSelectedEffect,
    OctaneLogger,
    RoomCameraWidgetSelectedEffect
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CameraEditorTabs, type CameraPicture, CameraPictureThumbnail, LocalizeText } from '../../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { OctaneCardView, Slider } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { TabBar, TabBarTab } from '../../../../common/TabBar';
import { ToggleButton } from '../../../../common/ToggleButton';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { CAMERA_BOX_COLOR, CameraCenteredText, CameraNativeText } from '../CameraNativeText';
import { CameraSkinButton } from '../CameraSkinButton';
import { CameraWidgetEffectListView } from './effect-list';
import { HandheldCameraEditorView } from './HandheldCameraEditorView';

export interface CameraWidgetEditorViewProps {
    picture: CameraPicture;
    availableEffects: IRoomCameraWidgetEffect[];
    myLevel: number;
    onClose: () => void;
    onCancel: () => void;
    // The edited preview, plus what the AIR scene needs when the server renders: the effects that are on and the zoom (1 or 2).
    onCheckout: (pictureUrl: string, effects: IRoomCameraWidgetSelectedEffect[], zoom: number) => void;
}

const TABS: string[] = [CameraEditorTabs.COLORMATRIX, CameraEditorTabs.COMPOSITE];
const DEFAULT_EFFECT_STRENGTH: number = 0.5;
const EFFECT_RENDER_DEBOUNCE: number = 50;

const getDownloadName = (): string => {
    const now = new Date();
    const pad = (value: number) => value.toString().padStart(2, '0');

    return `Habbo_${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}.png`;
};

export const CameraWidgetEditorView: FC<CameraWidgetEditorViewProps> = (props) => {
    const { picture = null, availableEffects = [], myLevel = 1, onClose = null, onCancel = null, onCheckout = null } = props;
    const [currentTab, setCurrentTab] = useState(TABS[0]);
    const [selectedEffectName, setSelectedEffectName] = useState<string>(null);
    const [selectedEffects, setSelectedEffects] = useState<IRoomCameraWidgetSelectedEffect[]>([]);
    const [effectsThumbnails, setEffectsThumbnails] = useState<CameraPictureThumbnail[]>([]);
    const [isZoomed, setIsZoomed] = useState(false);
    const [isRendering, setIsRendering] = useState(false);
    const [currentPictureUrl, setCurrentPictureUrl] = useState<string>(picture?.imageUrl ?? '');
    const requestIdRef = useRef<number>(0);
    /** AIR CameraEffect: taking an effect off keeps its strength until the editor closes. */
    const strengthsRef = useRef(new Map<string, number>());
    const stableTexture = picture?.texture ?? null;
    const isHandheld = useIsHandheld();

    const colorMatrixEffects = useMemo(() => availableEffects.filter((effect) => effect.colorMatrix), [availableEffects]);
    const compositeEffects = useMemo(() => availableEffects.filter((effect) => effect.texture), [availableEffects]);
    const visibleEffects = currentTab === CameraEditorTabs.COLORMATRIX ? colorMatrixEffects : compositeEffects;

    const getSelectedEffectIndex = useCallback(
        (name: string) => {
            if (!name || !selectedEffects.length) return -1;

            return selectedEffects.findIndex((effect) => effect.effect.name === name);
        },
        [selectedEffects]
    );

    const currentEffectIndex = getSelectedEffectIndex(selectedEffectName);
    const currentEffect = currentEffectIndex >= 0 ? selectedEffects[currentEffectIndex] : null;

    const setSelectedEffectAlpha = useCallback(
        (alpha: number) => {
            if (currentEffectIndex < 0) return;

            strengthsRef.current.set(selectedEffectName, alpha);
            setIsRendering(true);
            setSelectedEffects((previous) => {
                const next = [...previous];
                const selectedEffect = next[currentEffectIndex];

                next[currentEffectIndex] = new RoomCameraWidgetSelectedEffect(selectedEffect.effect, alpha);

                return next;
            });
        },
        [currentEffectIndex, selectedEffectName]
    );

    const processAction = useCallback(
        (type: string, effectName: string = null) => {
            switch (type) {
                case 'close':
                    onClose();
                    return;
                case 'cancel':
                    onCancel();
                    return;
                case 'checkout':
                    if (!isRendering && currentPictureUrl) onCheckout(currentPictureUrl, selectedEffects, isZoomed ? 2 : 1);
                    return;
                case 'change_tab':
                    setCurrentTab(String(effectName));
                    setSelectedEffectName(null);
                    return;
                case 'select_effect': {
                    const effect = availableEffects.find((availableEffect) => availableEffect.name === effectName);

                    if (!effect || effect.minLevel > myLevel) return;

                    setSelectedEffectName(effect.name);

                    if (getSelectedEffectIndex(effectName) >= 0) return;

                    const strength = effect.type === 'frame' ? 1 : (strengthsRef.current.get(effect.name) ?? DEFAULT_EFFECT_STRENGTH);

                    setIsRendering(true);
                    setSelectedEffects((previous) => {
                        const effectsWithoutAnotherFrame =
                            effect.type === 'frame' ? previous.filter((selectedEffect) => selectedEffect.effect.type !== 'frame') : previous;

                        return [...effectsWithoutAnotherFrame, new RoomCameraWidgetSelectedEffect(effect, strength)];
                    });
                    return;
                }
                case 'remove_effect': {
                    const existingIndex = getSelectedEffectIndex(effectName);

                    if (existingIndex < 0) return;

                    setIsRendering(true);
                    setSelectedEffects((previous) => previous.filter((_, index) => index !== existingIndex));

                    if (selectedEffectName === effectName) setSelectedEffectName(null);
                    return;
                }
                // The phone editor's "Clear all": every effect off the picture at once.
                case 'clear_effects':
                    if (!selectedEffects.length) return;

                    setIsRendering(true);
                    setSelectedEffects([]);
                    setSelectedEffectName(null);
                    return;
                case 'download': {
                    if (!currentPictureUrl) return;

                    const link = document.createElement('a');

                    link.href = currentPictureUrl;
                    link.download = getDownloadName();
                    link.rel = 'noopener';
                    link.click();
                    return;
                }
                case 'zoom':
                    setIsRendering(true);
                    setIsZoomed((previous) => !previous);
                    return;
            }
        },
        [
            availableEffects,
            currentPictureUrl,
            getSelectedEffectIndex,
            isRendering,
            myLevel,
            onCancel,
            onCheckout,
            onClose,
            isZoomed,
            selectedEffectName,
            selectedEffects
        ]
    );

    // useCamera loads the effects once the hotel is idle; opening the editor first loads them now.
    useEffect(() => {
        const manager = GetRoomCameraWidgetManager();

        if (!manager.isLoaded) void manager.init();
    }, []);

    useEffect(() => {
        if (!stableTexture) return;

        let cancelled = false;

        const processThumbnails = async () => {
            for (const effect of availableEffects) {
                if (effect.minLevel > myLevel) continue;

                try {
                    const image = await GetRoomCameraWidgetManager().applyEffects(stableTexture, [new RoomCameraWidgetSelectedEffect(effect, 1)], false);

                    if (cancelled) return;

                    setEffectsThumbnails((previous) => [
                        ...previous.filter((thumbnail) => thumbnail.effectName !== effect.name),
                        new CameraPictureThumbnail(effect.name, image.src)
                    ]);
                } catch (error) {
                    OctaneLogger.error(`Failed to render camera effect thumbnail ${effect.name}`, error);
                }
            }
        };

        void processThumbnails();

        return () => {
            cancelled = true;
        };
    }, [stableTexture, availableEffects, myLevel]);

    useEffect(() => {
        if (!stableTexture) return;

        const requestId = ++requestIdRef.current;

        const debounceTimer = setTimeout(() => {
            if (!selectedEffects.length && !isZoomed) {
                if (requestId === requestIdRef.current) {
                    setCurrentPictureUrl(picture.imageUrl);
                    setIsRendering(false);
                }

                return;
            }

            GetRoomCameraWidgetManager()
                .applyEffects(stableTexture, selectedEffects, isZoomed)
                .then((imageElement) => {
                    if (requestId !== requestIdRef.current) return;

                    setCurrentPictureUrl(imageElement.src);
                    setIsRendering(false);
                })
                .catch((error) => {
                    if (requestId === requestIdRef.current) {
                        setCurrentPictureUrl('');
                        setIsRendering(false);
                    }

                    OctaneLogger.error('Failed to apply effects to picture', error);
                });
        }, EFFECT_RENDER_DEBOUNCE);

        return () => clearTimeout(debounceTimer);
    }, [stableTexture, selectedEffects, isZoomed, picture]);

    useEffect(() => {
        return () => {
            requestIdRef.current++;
        };
    }, []);

    if (isHandheld) {
        return (
            <HandheldCameraEditorView
                currentEffect={currentEffect}
                currentTab={currentTab}
                effects={visibleEffects}
                isRendering={isRendering}
                isZoomed={isZoomed}
                myLevel={myLevel}
                pictureUrl={currentPictureUrl}
                processAction={processAction}
                selectedEffectName={selectedEffectName}
                selectedEffects={selectedEffects}
                tabs={TABS}
                thumbnails={effectsThumbnails}
                onDeselect={() => setSelectedEffectName(null)}
                onHelp={() => CreateLinkEvent('habbopages/camera')}
                onStrength={(value) => setSelectedEffectAlpha(value / 100)}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                uniqueKey="camera-editor"
                className="octane-camera-editor"
                frameStyle={3}
                isResizable={false}
                style={{ resize: 'none' }}
            >
                <div className="octane-card-header-shell">
                    <span className="octane-card-title">
                        <CameraCenteredText
                            background={0x484949}
                            color={0xffffff}
                            text={LocalizeText('camera.editor.button.text')}
                            textStyle="u_frame_title"
                            width={584}
                        />
                    </span>
                    <BaseButton
                        aria-label={LocalizeText('generic.help')}
                        className="octane-camera-editor__help"
                        type="button"
                        onClick={() => CreateLinkEvent('habbopages/camera')}
                    />
                    <BaseButton
                        aria-label={LocalizeText('generic.close')}
                        className="octane-card-close-button"
                        type="button"
                        onClick={() => processAction('close')}
                    />
                </div>
                <div className="octane-camera-editor__layout">
                    <TabBar className="octane-camera-editor__effect-tabs" value={currentTab}>
                        {TABS.map((tab) => (
                            <TabBarTab
                                key={tab}
                                value={tab}
                                className={`octane-camera-editor__effect-tab${currentTab === tab ? ' octane-camera-editor__effect-tab--active' : ''}`}
                                title={LocalizeText(`camera.effect.category.${tab}`)}
                                onClick={() => processAction('change_tab', tab)}
                            >
                                <i className={`octane-icon icon-camera-${tab}`} />
                            </TabBarTab>
                        ))}
                    </TabBar>

                    <div className="octane-camera-editor__effect-grid-frame has-classic-scrollbar">
                        <CameraWidgetEffectListView
                            myLevel={myLevel}
                            selectedEffectName={selectedEffectName}
                            selectedEffects={selectedEffects}
                            effects={visibleEffects}
                            thumbnails={effectsThumbnails}
                            processAction={processAction}
                        />
                    </div>

                    {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a click on the picture lets go of the selected effect, as that effect's own button does */}
                    <div className="octane-camera-editor__preview" onClick={() => setSelectedEffectName(null)}>
                        {currentPictureUrl && <img alt="" src={currentPictureUrl} />}
                    </div>

                    {currentEffect && currentEffect.effect.type !== 'frame' && (
                        <div className="octane-camera-editor__slider-panel">
                            <div className="octane-camera-editor__slider-label">
                                <CameraCenteredText
                                    background={0x000000}
                                    color={0xeeeeee}
                                    style={{ mixBlendMode: 'screen' }}
                                    text={`${LocalizeText(`camera.effect.name.${currentEffect.effect.name}`)} ${Math.round(currentEffect.strength * 100)}%`}
                                    textStyle="u_bold"
                                    width={320}
                                />
                            </div>
                            <Slider
                                disabledButton
                                className="octane-camera-editor__slider"
                                min={0}
                                max={100}
                                step={1}
                                value={Math.round(currentEffect.strength * 100)}
                                onChange={(value) => setSelectedEffectAlpha(value / 100)}
                                thumbAriaLabel={LocalizeText(`camera.effect.name.${currentEffect.effect.name}`)}
                            />
                        </div>
                    )}

                    <BaseButton type="button" className="octane-camera-editor__tool octane-camera-editor__tool--save" onClick={() => processAction('download')}>
                        <span className="octane-camera-editor__tool-icon" aria-hidden="true" />
                        <CameraNativeText
                            background={CAMERA_BOX_COLOR}
                            color={0x000000}
                            size={11}
                            text={LocalizeText('floor.plan.editor.save')}
                            textStyle="u_button_tab"
                            underline
                        />
                    </BaseButton>
                    <ToggleButton
                        type="button"
                        className="octane-camera-editor__tool octane-camera-editor__tool--zoom"
                        pressed={isZoomed}
                        onClick={() => processAction('zoom')}
                    >
                        <span className="octane-camera-editor__tool-icon" aria-hidden="true" />
                        <CameraNativeText
                            background={CAMERA_BOX_COLOR}
                            color={0x000000}
                            size={11}
                            text={LocalizeText('room.zoom.button.text')}
                            textStyle="u_button_tab"
                            underline
                        />
                    </ToggleButton>

                    <div className="octane-camera-editor__button-separator" />
                    <CameraSkinButton
                        className="octane-camera-editor__cancel"
                        label={LocalizeText('catalog.purchase_confirmation.cancel')}
                        labelWidth={152}
                        variant="gray-dark"
                        onClick={() => processAction('cancel')}
                    />
                    <CameraSkinButton
                        className="octane-camera-editor__purchase"
                        disabled={isRendering || !currentPictureUrl}
                        label={LocalizeText('camera.preview.button.text')}
                        labelWidth={152}
                        variant="thick-green"
                        onClick={() => processAction('checkout')}
                    />
                </div>
            </OctaneCardView>
        </NativeTextTree>
    );
};
