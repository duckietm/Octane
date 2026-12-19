import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { CINEMATIC_LIMITS, type IWiredCinematicStopBox, readWiredCinematicStop, writeWiredCinematicStop } from '../../../../api/wired/WiredCinematicBoxes';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredActionBaseView } from './WiredActionBaseView';
import { CinematicCheck, CinematicNumberField, CinematicViewersSelector, cinematicNumberText, cinematicText } from './WiredCinematicParts';

/**
 * Official wf_act_cine_stop_camera (70, AIR `?_-3S?`): hands the viewers' camera back. intParams `[zoom back ms,
 * stop the effects that need no camera control]`; user slot 0 the viewers.
 */
export const WiredActionCinematicStopView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [box, setBox] = useState<IWiredCinematicStopBox>(() => readWiredCinematicStop([]));
    const [viewers, setViewers] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        setBox(readWiredCinematicStop(trigger.intData));
        setViewers(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams(writeWiredCinematicStop(box));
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
                <CinematicNumberField
                    label={cinematicText('zoom_back_duration', 'Zoom back duration (ms)')}
                    max={CINEMATIC_LIMITS.zoomDuration.max}
                    min={CINEMATIC_LIMITS.zoomDuration.min}
                    testId="wired-cinematic-zoom-back"
                    value={cinematicNumberText(box.zoomBackDuration)}
                    onChange={(zoomBackDuration) => setBox((current) => ({ ...current, zoomBackDuration }))}
                />
                <CinematicCheck
                    checked={box.stopEffects}
                    label={cinematicText('stop_effects', 'Stop all camera effects that do not need camera control')}
                    testId="wired-cinematic-stop-effects"
                    onChange={(stopEffects) => setBox((current) => ({ ...current, stopEffects }))}
                />
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
