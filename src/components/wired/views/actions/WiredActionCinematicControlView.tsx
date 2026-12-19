import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import {
    CINEMATIC_LIMITS,
    cinematicZoomText,
    type IWiredCinematicControlBox,
    parseCinematicZoomText,
    readWiredCinematicControl,
    writeWiredCinematicControl
} from '../../../../api/wired/WiredCinematicBoxes';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredActionBaseView } from './WiredActionBaseView';
import { CinematicCheck, CinematicNumberField, CinematicViewersSelector, cinematicNumberText, cinematicText } from './WiredCinematicParts';

/**
 * Official wf_act_cine_control_camera (76, AIR `?_-u1K?`): WIRED takes the viewers' camera. intParams
 * `[walk, chat (only with keep speech), zoom, initial zoom ×100, zoom ms, furni interaction, skip, keep speech,
 * click users, click furni]`; user slot 0 the viewers.
 */
export const WiredActionCinematicControlView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [box, setBox] = useState<IWiredCinematicControlBox>(() => readWiredCinematicControl([]));
    const [zoomText, setZoomText] = useState(cinematicZoomText(CINEMATIC_LIMITS.zoom.initial));
    const [viewers, setViewers] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        const stored = readWiredCinematicControl(trigger.intData);

        setBox(stored);
        setZoomText(cinematicZoomText(stored.initialZoom));
        setViewers(slotUserSource(trigger));
    }, [trigger]);

    const update = (patch: Partial<IWiredCinematicControlBox>) => setBox((current) => ({ ...current, ...patch }));

    const save = () => {
        setIntParams(writeWiredCinematicControl({ ...box, initialZoom: parseCinematicZoomText(zoomText) }));
        setStringParam('');
        setSourceTypes({ furni: [], users: [viewers] });
    };

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={<CinematicViewersSelector source={viewers} onChange={setViewers} />}
            >
                <div className="flex flex-col gap-1">
                    <Text bold>{cinematicText('permissions', 'User controls')}</Text>
                    <CinematicCheck
                        checked={box.allowWalking}
                        label={cinematicText('allow_walking', 'Allow walking')}
                        testId="wired-cinematic-allow-walking"
                        onChange={(allowWalking) => update({ allowWalking })}
                    />
                    <CinematicCheck
                        checked={box.keepRoomSpeech}
                        label={cinematicText('keep_room_speech_visible', 'Keep speech bubbles in the room visible')}
                        testId="wired-cinematic-keep-speech"
                        onChange={(keepRoomSpeech) => update({ keepRoomSpeech, allowChat: keepRoomSpeech && box.allowChat })}
                    >
                        <CinematicCheck
                            checked={box.keepRoomSpeech && box.allowChat}
                            disabled={!box.keepRoomSpeech}
                            label={cinematicText('allow_chat', 'Chat bar stays active')}
                            testId="wired-cinematic-allow-chat"
                            onChange={(allowChat) => update({ allowChat })}
                        />
                    </CinematicCheck>
                    <CinematicCheck
                        checked={box.allowZoom}
                        label={cinematicText('allow_zoom', 'User can zoom')}
                        testId="wired-cinematic-allow-zoom"
                        onChange={(allowZoom) => update({ allowZoom })}
                    />
                    <CinematicCheck
                        checked={box.allowFurniInteraction}
                        label={cinematicText('allow_furniture_interaction', 'Allow interacting with furni')}
                        testId="wired-cinematic-allow-interaction"
                        onChange={(allowFurniInteraction) => update({ allowFurniInteraction })}
                    />
                    <CinematicCheck
                        checked={box.allowClickUsers}
                        label={cinematicText('allow_clicking_users', 'Allow clicking users')}
                        testId="wired-cinematic-allow-click-users"
                        onChange={(allowClickUsers) => update({ allowClickUsers })}
                    />
                    <CinematicCheck
                        checked={box.allowClickFurni}
                        label={cinematicText('allow_clicking_furni', 'Allow clicking furni')}
                        testId="wired-cinematic-allow-click-furni"
                        onChange={(allowClickFurni) => update({ allowClickFurni })}
                    />
                    <CinematicCheck
                        checked={box.allowSkip}
                        label={cinematicText('allow_skip', 'Allow users to take back control with "Skip"')}
                        testId="wired-cinematic-allow-skip"
                        onChange={(allowSkip) => update({ allowSkip })}
                    >
                        <Text small className="opacity-75">
                            {cinematicText('allow_skip.info', 'Users with WIRED write rights can always skip, except in play-test mode.')}
                        </Text>
                    </CinematicCheck>
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{cinematicText('camera', 'Camera')}</Text>
                    <CinematicNumberField
                        label={cinematicText('initial_zoom', 'Initial zoom level')}
                        max={CINEMATIC_LIMITS.zoom.max / 100}
                        min={CINEMATIC_LIMITS.zoom.min / 100}
                        step={0.01}
                        testId="wired-cinematic-initial-zoom"
                        value={zoomText}
                        onChange={(_, text) => setZoomText(text)}
                    />
                    <CinematicNumberField
                        label={cinematicText('zoom_duration', 'Zoom duration (ms)')}
                        max={CINEMATIC_LIMITS.zoomDuration.max}
                        min={CINEMATIC_LIMITS.zoomDuration.min}
                        testId="wired-cinematic-zoom-duration"
                        value={cinematicNumberText(box.zoomDuration)}
                        onChange={(zoomDuration) => update({ zoomDuration })}
                    />
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
