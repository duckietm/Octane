import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import {
    CINEMATIC_LIMITS,
    cinematicZoomText,
    parseCinematicZoomText,
    readWiredCinematicZoom,
    writeWiredCinematicZoom
} from '../../../../api/wired/WiredCinematicBoxes';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredActionBaseView } from './WiredActionBaseView';
import { CinematicNumberField, CinematicViewersSelector, cinematicNumberText, cinematicText } from './WiredCinematicParts';

/** Official wf_act_cine_zoom_camera (74, AIR `?_-F2Q?`): intParams `[duration ms, zoom ×100]`; user slot 0 the viewers. */
export const WiredActionCinematicZoomView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [duration, setDuration] = useState<number>(CINEMATIC_LIMITS.zoomDuration.initial);
    const [zoomText, setZoomText] = useState(cinematicZoomText(CINEMATIC_LIMITS.zoom.initial));
    const [viewers, setViewers] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        const stored = readWiredCinematicZoom(trigger.intData);

        setDuration(stored.duration);
        setZoomText(cinematicZoomText(stored.zoom));
        setViewers(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams(writeWiredCinematicZoom({ duration, zoom: parseCinematicZoomText(zoomText) }));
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
                    label={cinematicText('duration', 'Duration (ms)')}
                    max={CINEMATIC_LIMITS.zoomDuration.max}
                    min={CINEMATIC_LIMITS.zoomDuration.min}
                    testId="wired-cinematic-zoom-duration"
                    value={cinematicNumberText(duration)}
                    onChange={setDuration}
                />
                <CinematicNumberField
                    label={cinematicText('zoom', 'Zoom level')}
                    max={CINEMATIC_LIMITS.zoom.max / 100}
                    min={CINEMATIC_LIMITS.zoom.min / 100}
                    step={0.01}
                    testId="wired-cinematic-zoom"
                    value={zoomText}
                    onChange={(_, text) => setZoomText(text)}
                />
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
