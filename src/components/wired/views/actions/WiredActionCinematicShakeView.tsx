import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { CINEMATIC_LIMITS, type IWiredCinematicShakeBox, readWiredCinematicShake, writeWiredCinematicShake } from '../../../../api/wired/WiredCinematicBoxes';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredActionBaseView } from './WiredActionBaseView';
import { CinematicNumberField, CinematicViewersSelector, cinematicNumberText, cinematicText } from './WiredCinematicParts';

/** Official wf_act_cine_camera_shake (71, AIR `?_-l2h?`): intParams `[duration ms, strength px]`; user slot 0 the viewers. */
export const WiredActionCinematicShakeView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [box, setBox] = useState<IWiredCinematicShakeBox>(() => readWiredCinematicShake([]));
    const [viewers, setViewers] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        setBox(readWiredCinematicShake(trigger.intData));
        setViewers(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams(writeWiredCinematicShake(box));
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
                    max={CINEMATIC_LIMITS.shakeDuration.max}
                    min={CINEMATIC_LIMITS.shakeDuration.min}
                    testId="wired-cinematic-shake-duration"
                    value={cinematicNumberText(box.duration)}
                    onChange={(duration) => setBox((current) => ({ ...current, duration }))}
                />
                <CinematicNumberField
                    label={cinematicText('shake_strength', 'Shake strength (pixels)')}
                    max={CINEMATIC_LIMITS.shakeStrength.max}
                    min={CINEMATIC_LIMITS.shakeStrength.min}
                    testId="wired-cinematic-shake-strength"
                    value={cinematicNumberText(box.strength)}
                    onChange={(strength) => setBox((current) => ({ ...current, strength }))}
                />
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
