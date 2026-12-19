import { type FC, useEffect, useMemo, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import {
    CINEMATIC_LIMITS,
    CINEMATIC_SPEECH_REASONS,
    clampCinematicSpeechText,
    type IWiredCinematicSpeechBox,
    readWiredCinematicSpeech,
    toggleCinematicReason,
    writeWiredCinematicSpeech
} from '../../../../api/wired/WiredCinematicBoxes';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';
import { useWired, useWiredTools } from '../../../../hooks';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { customVariablePickerEntries, normalizeWiredValueTarget, WiredValueOrVariableField, wiredValueTargetKey } from '../WiredValueOrVariableField';
import { readWiredVariableToken, toWiredVariableId, WIRED_VARIABLE_ID_NONE, wiredVariableIdList } from '../WiredVariableIds';
import { WiredVariablePicker } from '../WiredVariablePicker';
import { WiredActionBaseView } from './WiredActionBaseView';
import {
    CinematicCheck,
    CinematicMergedSource,
    CinematicNumberField,
    CinematicViewersSelector,
    cinematicNumberText,
    cinematicText
} from './WiredCinematicParts';
import {
    localizeWiredVariableOperation,
    WIRED_VARIABLE_ADVANCED_OPERATIONS,
    WIRED_VARIABLE_BASIC_OPERATIONS,
    WIRED_VARIABLE_UNARY_OPERATIONS
} from './WiredVariableOperations';

const speechText = (key: string, fallback: string) => cinematicText(`speech.${key}`, fallback);

const USAGE_FALLBACK =
    'Recommended use:\n\n- For the main dialogue, make a user variable "dialogue_progress" and add 1 to it after each message. Use "WIRED Trigger: Variable Changed" to continue the scene\n\n- Let text that does not move the dialogue on disappear by itself after a while, or close it with "WIRED Effect: Close cinematic speech bubble"';

/** The box's sources: furni [speaker, operand holder], users [viewers, speaker, operand holder]. */
export interface IWiredCinematicSpeechSources {
    speakerFurni: number;
    speakerUser: number;
    operandFurni: number;
    operandUser: number;
    viewers: number;
}

export const readWiredCinematicSpeechSources = (
    trigger: { furniSourceTypes?: number[]; userSourceTypes?: number[]; selectedItems?: number[] } | null
): IWiredCinematicSpeechSources => ({
    speakerFurni: slotFurniSource(trigger),
    speakerUser: slotUserSource(trigger, 1),
    operandFurni: trigger?.furniSourceTypes?.[1] ?? 0,
    operandUser: slotUserSource(trigger, 2),
    viewers: slotUserSource(trigger)
});

export const writeWiredCinematicSpeechSources = (sources: IWiredCinematicSpeechSources) => ({
    furni: [sources.speakerFurni, sources.operandFurni],
    users: [sources.viewers, sources.speakerUser, sources.operandUser]
});

/**
 * Official wf_act_cine_speech (80, AIR `?_-g1J?` + CinematicSpeechCompletionPreset, 1.5 wide, scrolling): a speech
 * bubble at each speaker for the viewers. stringParam the message (400 characters); intParams `[speakerIsUser,
 * timeoutEnabled, timeout ms, reveal, nextEnabled, next delay ms, operator, operandIsVariable, operand, operand target,
 * right side, completion reasons]`; variableIds `[user variable, operand variable]`; merged [furni 0, user 1] the
 * speakers, [furni 1, user 2] the operand's holder; user slot 0 the viewers.
 */
export const WiredActionCinematicSpeechView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null,
        setVariableIds = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes', 'setVariableIds');
    const { userVariableDefinitions = [] } = useWiredTools('userVariableDefinitions');
    const [box, setBox] = useState<IWiredCinematicSpeechBox>(() => readWiredCinematicSpeech([]));
    const [message, setMessage] = useState('');
    const [operandText, setOperandText] = useState('0');
    const [userToken, setUserToken] = useState('');
    const [operandToken, setOperandToken] = useState('');
    const [sources, setSources] = useState<IWiredCinematicSpeechSources>(() => readWiredCinematicSpeechSources(null));

    useEffect(() => {
        if (!trigger) return;

        const stored = readWiredCinematicSpeech(trigger.intData);

        setBox({ ...stored, operandTarget: normalizeWiredValueTarget(stored.operandTarget) });
        setMessage(clampCinematicSpeechText(trigger.stringData ?? ''));
        setOperandText(String(stored.operand));
        setUserToken(readWiredVariableToken(trigger.variableIds, 0));
        setOperandToken(readWiredVariableToken(trigger.variableIds, 1));
        setSources(readWiredCinematicSpeechSources(trigger));
    }, [trigger]);

    // The completion writes into the viewer's own variable: user variables that can be written.
    const userVariableEntries = useMemo(
        () =>
            customVariablePickerEntries(
                'user',
                'change-destination',
                userVariableDefinitions.filter((definition) => !definition.isReadOnly),
                userToken
            ),
        [userVariableDefinitions, userToken]
    );

    const update = (patch: Partial<IWiredCinematicSpeechBox>) => setBox((current) => ({ ...current, ...patch }));
    const updateSources = (patch: Partial<IWiredCinematicSpeechSources>) => setSources((current) => ({ ...current, ...patch }));
    const unary = WIRED_VARIABLE_UNARY_OPERATIONS.includes(box.operator);

    const save = () => {
        setIntParams(writeWiredCinematicSpeech({ ...box, operand: parseInt(operandText, 10) }, unary));
        setStringParam(clampCinematicSpeechText(message));
        setVariableIds(
            wiredVariableIdList(
                userToken ? toWiredVariableId('user', userToken) : WIRED_VARIABLE_ID_NONE,
                !unary && box.operandIsVariable ? toWiredVariableId(wiredValueTargetKey(box.operandTarget), operandToken) : WIRED_VARIABLE_ID_NONE
            )
        );
        setSourceTypes(writeWiredCinematicSpeechSources(sources));
    };

    const messageLabel = localizeWithFallback('wiredfurni.params.message', 'Message');
    const operatorLabel = localizeWithFallback('wiredfurni.params.variables.operation', 'Operation');
    const operandLabel = localizeWithFallback('wiredfurni.params.variables.reference_value', 'Reference value');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                allowScrolling={true}
                hasSpecialInput={true}
                requiresFurni={
                    !box.speakerIsUser && sources.speakerFurni === 100
                        ? WiredFurniType.STUFF_SELECTION_OPTION_BY_ID
                        : WiredFurniType.STUFF_SELECTION_OPTION_NONE
                }
                save={save}
                widthModifier={1.5}
                footer={
                    <div className="flex flex-col gap-2">
                        <CinematicMergedSource
                            furniSlot={0}
                            furniSource={sources.speakerFurni}
                            isUser={box.speakerIsUser}
                            testId="wired-cinematic-speakers"
                            titleFallback="Speakers"
                            titleKey="wiredfurni.params.cinematic.speech.speakers"
                            userSlot={1}
                            userSource={sources.speakerUser}
                            onFurniSourceChange={(speakerFurni) => updateSources({ speakerFurni })}
                            onIsUserChange={(speakerIsUser) => update({ speakerIsUser })}
                            onUserSourceChange={(speakerUser) => updateSources({ speakerUser })}
                        />
                        <hr className="m-0 bg-dark" />
                        <CinematicViewersSelector source={sources.viewers} onChange={(viewers) => updateSources({ viewers })} />
                    </div>
                }
            >
                <Text small className="whitespace-pre-line">
                    {speechText('usage', USAGE_FALLBACK).replace(/\\n/g, '\n')}
                </Text>
                <div className="flex flex-col gap-1">
                    <Text bold>{messageLabel}</Text>
                    <textarea
                        aria-label={messageLabel}
                        className="form-control form-control-sm"
                        data-testid="wired-cinematic-speech-text"
                        maxLength={CINEMATIC_LIMITS.speechText}
                        rows={8}
                        value={message}
                        onChange={(event) => setMessage(clampCinematicSpeechText(event.target.value))}
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{speechText('lifetime', 'Dialogue text lifetime')}</Text>
                    <CinematicCheck
                        checked={box.timeoutEnabled}
                        label={speechText('timeout', 'Disappear after (ms):')}
                        testId="wired-cinematic-speech-timeout-enabled"
                        onChange={(timeoutEnabled) => update({ timeoutEnabled })}
                    >
                        <CinematicNumberField
                            disabled={!box.timeoutEnabled}
                            label={speechText('timeout', 'Disappear after (ms):')}
                            max={CINEMATIC_LIMITS.speechTimeout.max}
                            min={CINEMATIC_LIMITS.speechTimeout.min}
                            testId="wired-cinematic-speech-timeout"
                            value={cinematicNumberText(box.timeout)}
                            onChange={(timeout) => update({ timeout })}
                        />
                    </CinematicCheck>
                    <CinematicCheck
                        checked={box.reveal}
                        label={speechText('reveal', 'Reveal the text gradually')}
                        testId="wired-cinematic-speech-reveal"
                        onChange={(reveal) => update({ reveal })}
                    />
                    <CinematicCheck
                        checked={box.nextEnabled}
                        label={speechText('show_next', 'Show the "Next" button after (ms):')}
                        testId="wired-cinematic-speech-next-enabled"
                        onChange={(nextEnabled) => update({ nextEnabled })}
                    >
                        <CinematicNumberField
                            disabled={!box.nextEnabled}
                            label={speechText('show_next', 'Show the "Next" button after (ms):')}
                            max={CINEMATIC_LIMITS.speechNext.max}
                            min={CINEMATIC_LIMITS.speechNext.min}
                            testId="wired-cinematic-speech-next"
                            value={cinematicNumberText(box.nextDelay)}
                            onChange={(nextDelay) => update({ nextDelay })}
                        />
                    </CinematicCheck>
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{speechText('visual_settings', 'Visual settings')}</Text>
                    <Text>{speechText('speaker_side', 'Speaker side')}</Text>
                    {[false, true].map((rightSide) => (
                        <label key={String(rightSide)} className="flex items-center gap-1 cursor-pointer">
                            <Radio
                                checked={box.rightSide === rightSide}
                                data-testid={`wired-cinematic-speech-side-${rightSide ? 1 : 0}`}
                                name="wiredCinematicSpeechSide"
                                onCheckedChange={() => update({ rightSide })}
                            />
                            <Text>{speechText(`speaker_side.${rightSide ? 1 : 0}`, rightSide ? 'Right' : 'Left')}</Text>
                        </label>
                    ))}
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{speechText('completion', 'When the speech bubble disappears')}</Text>
                    <Text small>{speechText('completion.info', "Update the viewer's variable when the speech bubble disappears")}</Text>
                    <WiredVariablePicker
                        entries={userVariableEntries}
                        selectedToken={userToken}
                        onClear={() => setUserToken('')}
                        onSelect={(entry) => setUserToken(entry.token)}
                    />
                    <Select
                        aria-label={operatorLabel}
                        className="form-select form-select-sm"
                        data-testid="wired-cinematic-speech-operator"
                        value={box.operator}
                        onChange={(event) => update({ operator: parseInt(event.target.value, 10) })}
                    >
                        {WIRED_VARIABLE_BASIC_OPERATIONS.map((value) => (
                            <option key={value} value={value}>
                                {localizeWiredVariableOperation(value)}
                            </option>
                        ))}
                        <optgroup label={localizeWithFallback('wiredfurni.params.variables.operation.advanced', 'Advanced')}>
                            {WIRED_VARIABLE_ADVANCED_OPERATIONS.map((value) => (
                                <option key={value} value={value}>
                                    {localizeWiredVariableOperation(value)}
                                </option>
                            ))}
                        </optgroup>
                    </Select>
                    {!unary && (
                        <WiredValueOrVariableField
                            holderSource={{
                                furniSource: sources.operandFurni,
                                userSource: sources.operandUser,
                                onFurniSourceChange: (operandFurni) => updateSources({ operandFurni }),
                                onUserSourceChange: (operandUser) => updateSources({ operandUser })
                            }}
                            holderTitle="wiredfurni.params.sources.merged.title.variables_reference"
                            isVariable={box.operandIsVariable}
                            label={operandLabel}
                            literal={operandText}
                            target={box.operandTarget}
                            token={operandToken}
                            onIsVariableChange={(operandIsVariable) => update({ operandIsVariable })}
                            onLiteralChange={setOperandText}
                            onTargetChange={(operandTarget) => update({ operandTarget })}
                            onTokenChange={setOperandToken}
                        />
                    )}
                    <Text>{speechText('completion.when', 'Change the variable when:')}</Text>
                    {CINEMATIC_SPEECH_REASONS.map((reason) => (
                        <CinematicCheck
                            key={reason.key}
                            checked={(box.reasonMask & (1 << reason.bit)) !== 0}
                            label={speechText(`completion.${reason.key}`, reason.fallback)}
                            testId={`wired-cinematic-speech-reason-${reason.bit}`}
                            onChange={(on) => update({ reasonMask: toggleCinematicReason(box.reasonMask, reason.bit, on) })}
                        />
                    ))}
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
