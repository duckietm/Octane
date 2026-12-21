import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import {
    CINEMATIC_LIMITS,
    type IWiredCinematicDarknessBox,
    readWiredCinematicDarkness,
    writeWiredCinematicDarkness
} from '../../../../api/wired/WiredCinematicBoxes';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { useWired } from '../../../../hooks';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { normalizeWiredValueTarget, WiredValueOrVariableField, wiredValueTargetKey } from '../WiredValueOrVariableField';
import { readWiredVariableToken, toWiredVariableId, WIRED_VARIABLE_ID_NONE, wiredVariableIdList } from '../WiredVariableIds';
import { WiredActionBaseView } from './WiredActionBaseView';
import { CinematicMergedSource, CinematicViewersSelector } from './WiredCinematicParts';

const darknessText = (key: string, fallback: string) => localizeWithFallback(`wiredfurni.params.darkness.${key}`, fallback);

const SHAPE_FALLBACKS = ['Circle', 'Isometric', 'Isometric and the selected object', 'Isometric and all objects in the area'];
const EDGE_FALLBACKS = ['Hard', 'Soft', 'Very soft'];
const TRANSITION_FALLBACKS = ['Fast', 'Slow'];

/** The box's sources: furni [amount holder, radius holder, spot], users [viewers, amount holder, radius holder, spot]. */
export interface IWiredCinematicDarknessSources {
    amountFurni: number;
    amountUser: number;
    radiusFurni: number;
    radiusUser: number;
    spotFurni: number;
    spotUser: number;
    viewers: number;
}

export const readWiredCinematicDarknessSources = (
    trigger: { furniSourceTypes?: number[]; userSourceTypes?: number[]; selectedItems?: number[] } | null
): IWiredCinematicDarknessSources => ({
    amountFurni: trigger?.furniSourceTypes?.[0] ?? 0,
    amountUser: slotUserSource(trigger, 1),
    radiusFurni: trigger?.furniSourceTypes?.[1] ?? 0,
    radiusUser: slotUserSource(trigger, 2),
    spotFurni: slotFurniSource(trigger, 2),
    spotUser: slotUserSource(trigger, 3),
    viewers: slotUserSource(trigger)
});

export const writeWiredCinematicDarknessSources = (sources: IWiredCinematicDarknessSources) => ({
    furni: [sources.amountFurni, sources.radiusFurni, sources.spotFurni],
    users: [sources.viewers, sources.amountUser, sources.radiusUser, sources.spotUser]
});

const RadioRow: FC<{ name: string; checked: boolean; label: string; disabled?: boolean; testId?: string; onSelect: () => void }> = ({
    name,
    checked,
    label,
    disabled = false,
    testId,
    onSelect
}) => (
    <label className="flex items-center gap-1 cursor-pointer">
        <Radio checked={checked} data-testid={testId} disabled={disabled} name={name} onCheckedChange={onSelect} />
        <Text>{label}</Text>
    </label>
);

/**
 * Official wf_act_cine_darkness (79, AIR `?_-oe?`): darkens the viewers' room around a spot. intParams `[action
 * (0 on, 1 off), amountIsVariable, amount %, amount target, radiusIsVariable, radius tiles, radius target, shape, edge,
 * transition, spotIsUser]`, variableIds `[amount variable, radius variable]`; merged [furni 0, user 1] amount holder,
 * [furni 1, user 2] radius holder, [furni 2, user 3] the spot (max. 1); user slot 0 the viewers. Switching off disables
 * the light, shape and edge sections and the spot.
 */
export const WiredActionCinematicDarknessView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null,
        setVariableIds = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes', 'setVariableIds');
    const [box, setBox] = useState<IWiredCinematicDarknessBox>(() => readWiredCinematicDarkness([]));
    const [amountText, setAmountText] = useState('0');
    const [radiusText, setRadiusText] = useState('1');
    const [amountToken, setAmountToken] = useState('');
    const [radiusToken, setRadiusToken] = useState('');
    const [sources, setSources] = useState<IWiredCinematicDarknessSources>(() => readWiredCinematicDarknessSources(null));

    useEffect(() => {
        if (!trigger) return;

        const stored = readWiredCinematicDarkness(trigger.intData);

        setBox({ ...stored, amountTarget: normalizeWiredValueTarget(stored.amountTarget), radiusTarget: normalizeWiredValueTarget(stored.radiusTarget) });
        setAmountText(String(stored.amount));
        setRadiusText(String(stored.radius));
        setAmountToken(readWiredVariableToken(trigger.variableIds, 0));
        setRadiusToken(readWiredVariableToken(trigger.variableIds, 1));
        setSources(readWiredCinematicDarknessSources(trigger));
    }, [trigger]);

    const update = (patch: Partial<IWiredCinematicDarknessBox>) => setBox((current) => ({ ...current, ...patch }));
    const updateSources = (patch: Partial<IWiredCinematicDarknessSources>) => setSources((current) => ({ ...current, ...patch }));

    const save = () => {
        setIntParams(writeWiredCinematicDarkness({ ...box, amount: parseInt(amountText, 10), radius: parseInt(radiusText, 10) }));
        setStringParam('');
        setVariableIds(
            wiredVariableIdList(
                box.amountIsVariable ? toWiredVariableId(wiredValueTargetKey(box.amountTarget), amountToken) : WIRED_VARIABLE_ID_NONE,
                box.radiusIsVariable ? toWiredVariableId(wiredValueTargetKey(box.radiusTarget), radiusToken) : WIRED_VARIABLE_ID_NONE
            )
        );
        setSourceTypes(writeWiredCinematicDarknessSources(sources));
    };

    const disabled = box.action === 1;
    const amountLabel = darknessText('amount', 'Darkness (%)');
    const radiusLabel = darknessText('radius', 'Flashlight radius (tiles)');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                allowScrolling={true}
                hasSpecialInput={true}
                requiresFurni={
                    !disabled && !box.spotIsUser && sources.spotFurni === 100
                        ? WiredFurniType.STUFF_SELECTION_OPTION_BY_ID
                        : WiredFurniType.STUFF_SELECTION_OPTION_NONE
                }
                save={save}
                footer={
                    <div className="flex flex-col gap-2">
                        <CinematicMergedSource
                            disabled={disabled}
                            furniSlot={2}
                            furniSource={sources.spotFurni}
                            isUser={box.spotIsUser}
                            testId="wired-cinematic-darkness-spot"
                            titleFallback="Spot target (max. 1)"
                            titleKey="wiredfurni.params.darkness.target"
                            userSlot={3}
                            userSource={sources.spotUser}
                            onFurniSourceChange={(spotFurni) => updateSources({ spotFurni })}
                            onIsUserChange={(spotIsUser) => update({ spotIsUser })}
                            onUserSourceChange={(spotUser) => updateSources({ spotUser })}
                        />
                        <hr className="m-0 bg-dark" />
                        <CinematicViewersSelector source={sources.viewers} onChange={(viewers) => updateSources({ viewers })} />
                    </div>
                }
            >
                <div className="flex flex-col gap-1">
                    <Text bold>{darknessText('action', 'Action')}</Text>
                    <RadioRow
                        checked={!disabled}
                        label={darknessText('action.0', 'Enable')}
                        name="wiredCinematicDarknessAction"
                        testId="wired-cinematic-darkness-on"
                        onSelect={() => update({ action: 0 })}
                    />
                    <RadioRow
                        checked={disabled}
                        label={darknessText('action.1', 'Disable')}
                        name="wiredCinematicDarknessAction"
                        testId="wired-cinematic-darkness-off"
                        onSelect={() => update({ action: 1 })}
                    />
                </div>
                <fieldset
                    className={`m-0 flex flex-col gap-1 border-0 p-0 ${disabled ? 'opacity-50' : ''}`}
                    data-testid="wired-cinematic-darkness-light"
                    disabled={disabled}
                >
                    <Text bold>{darknessText('light', 'Light')}</Text>
                    <Text>{amountLabel}</Text>
                    <WiredValueOrVariableField
                        disabled={disabled}
                        holderSource={{
                            furniSource: sources.amountFurni,
                            userSource: sources.amountUser,
                            onFurniSourceChange: (amountFurni) => updateSources({ amountFurni }),
                            onUserSourceChange: (amountUser) => updateSources({ amountUser })
                        }}
                        holderTitle="wiredfurni.params.sources.merged.title.variables_reference"
                        isVariable={box.amountIsVariable}
                        label={amountLabel}
                        literal={amountText}
                        max={CINEMATIC_LIMITS.darknessAmount.max}
                        min={CINEMATIC_LIMITS.darknessAmount.min}
                        target={box.amountTarget}
                        token={amountToken}
                        onIsVariableChange={(amountIsVariable) => update({ amountIsVariable })}
                        onLiteralChange={setAmountText}
                        onTargetChange={(amountTarget) => update({ amountTarget })}
                        onTokenChange={setAmountToken}
                    />
                    <Text>{radiusLabel}</Text>
                    <WiredValueOrVariableField
                        disabled={disabled}
                        holderSource={{
                            furniSource: sources.radiusFurni,
                            userSource: sources.radiusUser,
                            onFurniSourceChange: (radiusFurni) => updateSources({ radiusFurni }),
                            onUserSourceChange: (radiusUser) => updateSources({ radiusUser })
                        }}
                        holderTitle="wiredfurni.params.sources.merged.title.variables_reference"
                        isVariable={box.radiusIsVariable}
                        label={radiusLabel}
                        literal={radiusText}
                        max={CINEMATIC_LIMITS.darknessRadius.max}
                        min={CINEMATIC_LIMITS.darknessRadius.min}
                        target={box.radiusTarget}
                        token={radiusToken}
                        onIsVariableChange={(radiusIsVariable) => update({ radiusIsVariable })}
                        onLiteralChange={setRadiusText}
                        onTargetChange={(radiusTarget) => update({ radiusTarget })}
                        onTokenChange={setRadiusToken}
                    />
                </fieldset>
                <fieldset className={`m-0 flex flex-col gap-1 border-0 p-0 ${disabled ? 'opacity-50' : ''}`} disabled={disabled}>
                    <Text bold>{darknessText('shape', 'Light shape')}</Text>
                    {SHAPE_FALLBACKS.map((fallback, shape) => (
                        <RadioRow
                            key={fallback}
                            checked={box.shape === shape}
                            disabled={disabled}
                            label={darknessText(`shape.${shape}`, fallback)}
                            name="wiredCinematicDarknessShape"
                            testId={`wired-cinematic-darkness-shape-${shape}`}
                            onSelect={() => update({ shape })}
                        />
                    ))}
                </fieldset>
                <fieldset className={`m-0 flex flex-col gap-1 border-0 p-0 ${disabled ? 'opacity-50' : ''}`} disabled={disabled}>
                    <Text bold>{darknessText('edge', 'Light edge')}</Text>
                    {EDGE_FALLBACKS.map((fallback, edge) => (
                        <RadioRow
                            key={fallback}
                            checked={box.edge === edge}
                            disabled={disabled}
                            label={darknessText(`edge.${edge}`, fallback)}
                            name="wiredCinematicDarknessEdge"
                            testId={`wired-cinematic-darkness-edge-${edge}`}
                            onSelect={() => update({ edge })}
                        />
                    ))}
                </fieldset>
                <div className="flex flex-col gap-1">
                    <Text bold>{darknessText('transition', 'Transition')}</Text>
                    {TRANSITION_FALLBACKS.map((fallback, transition) => (
                        <RadioRow
                            key={fallback}
                            checked={box.transition === transition}
                            label={darknessText(`transition.${transition}`, fallback)}
                            name="wiredCinematicDarknessTransition"
                            testId={`wired-cinematic-darkness-transition-${transition}`}
                            onSelect={() => update({ transition })}
                        />
                    ))}
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
