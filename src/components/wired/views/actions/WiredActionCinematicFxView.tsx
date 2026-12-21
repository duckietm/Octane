import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import {
    CINEMATIC_FX_FALLBACKS,
    CINEMATIC_LIMITS,
    type IWiredCinematicFxBox,
    readWiredCinematicFx,
    wiredCinematicFxCanStay,
    wiredCinematicFxNeedsControl,
    writeWiredCinematicFx
} from '../../../../api/wired/WiredCinematicBoxes';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredActionBaseView } from './WiredActionBaseView';
import { CinematicCheck, CinematicNumberField, CinematicViewersSelector, cinematicNumberText, cinematicText } from './WiredCinematicParts';

/** The dropdown's types, in AIR's order (7 does not exist). */
export const CINEMATIC_FX_EDITOR_TYPES = [0, 1, 2, 3, 4, 5, 6, 8, 9];

const FX_CLEAR = 8;
const FX_SHOCK = 5;

/**
 * Official wf_act_cine_camera_fx (75, AIR `?_-5X?` + CinematicFxPreset): a screen effect for the viewers. intParams
 * `[type, duration ms (0 = stay active, types 1 2 6 9), strength %, add camera shake (shock)]`; user slot 0 the viewers.
 * Dizziness, flash and blur only work while WIRED controls the camera (a warning says so).
 */
export const WiredActionCinematicFxView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [box, setBox] = useState<IWiredCinematicFxBox>(() => readWiredCinematicFx([]));
    const [viewers, setViewers] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        setBox(readWiredCinematicFx(trigger.intData));
        setViewers(slotUserSource(trigger));
    }, [trigger]);

    const update = (patch: Partial<IWiredCinematicFxBox>) => setBox((current) => ({ ...current, ...patch }));

    const save = () => {
        setIntParams(writeWiredCinematicFx(box));
        setStringParam('');
        setSourceTypes({ furni: [], users: [viewers] });
    };

    const typeLabel = cinematicText('fx.type', 'Effect');
    const canStay = wiredCinematicFxCanStay(box.type);
    const staying = canStay && box.stayActive;
    const durationLabel = cinematicText('duration', 'Duration (ms)');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={<CinematicViewersSelector source={viewers} onChange={setViewers} />}
            >
                <div className="flex flex-col gap-1">
                    <Text bold>{typeLabel}</Text>
                    <Select
                        aria-label={typeLabel}
                        className="form-select form-select-sm"
                        data-testid="wired-cinematic-fx-type"
                        value={box.type}
                        onChange={(event) => update({ type: parseInt(event.target.value, 10) })}
                    >
                        {CINEMATIC_FX_EDITOR_TYPES.map((type) => (
                            <option key={type} value={type}>
                                {cinematicText(`fx.${type}`, CINEMATIC_FX_FALLBACKS[type])}
                            </option>
                        ))}
                    </Select>
                    {wiredCinematicFxNeedsControl(box.type) && (
                        <Text small className="text-danger" data-testid="wired-cinematic-fx-warning">
                            {cinematicText('fx.camera_control_warning', "This effect only works while WIRED controls the user's camera.")}
                        </Text>
                    )}
                </div>
                {box.type !== FX_CLEAR && (
                    <div className="flex flex-col gap-1">
                        <Text bold>{cinematicText('fx.settings', 'Effect settings')}</Text>
                        {canStay ? (
                            <>
                                <label className="flex items-center gap-1 cursor-pointer">
                                    <Radio checked={!staying} name="wiredCinematicFxDuration" onCheckedChange={() => update({ stayActive: false })} />
                                    <Text>{durationLabel}</Text>
                                </label>
                                <div className="ml-5">
                                    <CinematicNumberField
                                        disabled={staying}
                                        label={durationLabel}
                                        max={CINEMATIC_LIMITS.fxDuration.max}
                                        min={CINEMATIC_LIMITS.fxDuration.min}
                                        testId="wired-cinematic-fx-duration"
                                        value={cinematicNumberText(box.duration)}
                                        onChange={(duration) => update({ duration })}
                                    />
                                </div>
                                <label className="flex items-center gap-1 cursor-pointer">
                                    <Radio
                                        checked={staying}
                                        data-testid="wired-cinematic-fx-stay"
                                        name="wiredCinematicFxDuration"
                                        onCheckedChange={() => update({ stayActive: true })}
                                    />
                                    <Text>{cinematicText('fx.duration.stay_active', 'Stay active')}</Text>
                                </label>
                            </>
                        ) : (
                            <CinematicNumberField
                                label={durationLabel}
                                max={CINEMATIC_LIMITS.fxDuration.max}
                                min={CINEMATIC_LIMITS.fxDuration.min}
                                testId="wired-cinematic-fx-duration"
                                value={cinematicNumberText(box.duration)}
                                onChange={(duration) => update({ duration })}
                            />
                        )}
                        <CinematicNumberField
                            label={cinematicText('fx.strength', 'Strength (%)')}
                            max={CINEMATIC_LIMITS.fxStrength.max}
                            min={CINEMATIC_LIMITS.fxStrength.min}
                            testId="wired-cinematic-fx-strength"
                            value={cinematicNumberText(box.strength)}
                            onChange={(strength) => update({ strength })}
                        />
                        {box.type === FX_SHOCK && (
                            <CinematicCheck
                                checked={box.shake}
                                label={cinematicText('fx.shake', 'Add camera shake')}
                                testId="wired-cinematic-fx-shake"
                                onChange={(shake) => update({ shake })}
                            />
                        )}
                    </div>
                )}
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
