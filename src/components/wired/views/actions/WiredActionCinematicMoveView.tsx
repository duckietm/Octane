import { type FC, useEffect, useState } from 'react';
import {
    CINEMATIC_EASING_FALLBACKS,
    CINEMATIC_EASINGS,
    CINEMATIC_LIMITS,
    readWiredCinematicMove,
    writeWiredCinematicMove
} from '../../../../api/wired/WiredCinematicBoxes';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useWired } from '../../../../hooks';
import { WiredActionBaseView } from './WiredActionBaseView';
import {
    CinematicTargetSourcesFooter,
    cinematicTargetRequiresFurni,
    type ICinematicTargetSources,
    readCinematicTargetSources,
    writeCinematicTargetSources
} from './WiredActionCinematicTargetView';
import { CinematicNumberField, cinematicNumberText, cinematicText } from './WiredCinematicParts';

/**
 * Official wf_act_cine_move_camera (72, AIR `?_-C2r?`): the camera glides to the target. intParams `[duration ms,
 * easing 1-4, targetIsUser]`; merged target [furni 0, user 1]; user slot 0 the viewers.
 */
export const WiredActionCinematicMoveView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [duration, setDuration] = useState<number>(CINEMATIC_LIMITS.moveDuration.initial);
    const [easing, setEasing] = useState(1);
    const [sources, setSources] = useState<ICinematicTargetSources>(() => readCinematicTargetSources(null));

    useEffect(() => {
        if (!trigger) return;

        const stored = readWiredCinematicMove(trigger.intData);

        setDuration(stored.duration);
        setEasing(stored.easing);
        setSources({ ...readCinematicTargetSources(trigger), targetIsUser: stored.targetIsUser });
    }, [trigger]);

    const save = () => {
        setIntParams(writeWiredCinematicMove({ duration, easing, targetIsUser: sources.targetIsUser }));
        setStringParam('');
        setSourceTypes(writeCinematicTargetSources(sources));
    };

    const movementLabel = cinematicText('movement', 'Camera movement');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={cinematicTargetRequiresFurni(sources)}
                save={save}
                footer={
                    <CinematicTargetSourcesFooter
                        sources={sources}
                        testId="wired-cinematic-move-target"
                        titleFallback="Camera target"
                        titleKey="wiredfurni.params.cinematic.subject"
                        onChange={(patch) => setSources((current) => ({ ...current, ...patch }))}
                    />
                }
            >
                <CinematicNumberField
                    label={cinematicText('duration', 'Duration (ms)')}
                    max={CINEMATIC_LIMITS.moveDuration.max}
                    min={CINEMATIC_LIMITS.moveDuration.min}
                    testId="wired-cinematic-move-duration"
                    value={cinematicNumberText(duration)}
                    onChange={setDuration}
                />
                <div className="flex flex-col gap-1">
                    <Text bold>{movementLabel}</Text>
                    <Select
                        aria-label={movementLabel}
                        className="form-select form-select-sm"
                        data-testid="wired-cinematic-move-easing"
                        value={easing}
                        onChange={(event) => setEasing(parseInt(event.target.value, 10))}
                    >
                        {CINEMATIC_EASINGS.map((value) => (
                            <option key={value} value={value}>
                                {cinematicText(`easing.${value}`, CINEMATIC_EASING_FALLBACKS[value])}
                            </option>
                        ))}
                    </Select>
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
