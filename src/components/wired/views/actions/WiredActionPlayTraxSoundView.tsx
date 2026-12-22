import { GetSessionDataManager, GetSoundManager } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { GetImageIconUrlForProduct, localizeWithFallback, WiredFurniType } from '../../../../api';
import {
    getWiredTraxSampleId,
    type IWiredTraxSoundState,
    readWiredTraxSound,
    WIRED_TRAX_AUDIENCE_CUSTOM,
    WIRED_TRAX_AUDIENCE_EVERYONE,
    WIRED_TRAX_PACK_IDS,
    WIRED_TRAX_PACK_SOURCE_CONFIGURED,
    WIRED_TRAX_PACK_SOURCE_CUSTOM,
    WIRED_TRAX_SAMPLE_MAX,
    WIRED_TRAX_SAMPLE_MIN,
    wiredTraxPackClassName,
    writeWiredTraxSound
} from '../../../../api/wired/WiredTraxSound';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { ToggleButton } from '../../../../common/ToggleButton';
import { Hint } from '../../../../common/Tooltip';
import { useWired } from '../../../../hooks';
import { TraxSoundSets } from '../../../trax-editor/TraxSoundSets';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { WiredSourcesSelector } from '../WiredSourcesSelector';
import { normalizeWiredValueTarget, WiredValueOrVariableField, wiredValueTargetKey } from '../WiredValueOrVariableField';
import { readWiredVariableToken, toWiredVariableId, WIRED_VARIABLE_ID_NONE } from '../WiredVariableIds';
import { getCustomVariableItemId } from '../WiredVariablePickerData';
import { WiredActionBaseView } from './WiredActionBaseView';

const SAMPLE_INDEXES = Array.from({ length: WIRED_TRAX_SAMPLE_MAX }, (_, index) => index + 1);

const packFurni = (packId: number) => {
    try {
        return GetSessionDataManager()?.getFloorItemDataByName?.(wiredTraxPackClassName(packId)) ?? null;
    } catch {
        return null;
    }
};

/** AIR: the sound set furni's furnidata name, else the Trax pack's own title, else "Trax pack %id%". */
const packName = (packId: number): string =>
    packFurni(packId)?.name ||
    TraxSoundSets.find((set) => set.cd === packId)?.title ||
    localizeWithFallback('wiredfurni.params.trax_sound.pack_name', 'Trax pack %id%', ['id'], [String(packId)]);

const packIcon = (packId: number): string | null => {
    const furni = packFurni(packId);

    return furni?.id ? GetImageIconUrlForProduct('s', furni.id) : null;
};

const previewSample = (sampleId: number) => {
    void GetSoundManager()
        ?.musicController?.previewSample(sampleId)
        ?.catch(() => {
            // A preview that cannot play stays silent.
        });
};

const PackIcon: FC<{ packId: number }> = ({ packId }) => {
    const icon = packIcon(packId);

    return icon ? <img alt="" className="octane-wired-trax__pack-icon" src={icon} /> : <span aria-hidden className="octane-wired-trax__pack-icon" />;
};

/**
 * Official wf_act_play_trax_sound (85, AIR `?_-2y?` + TraxSoundSamplePreset): plays one sample (1-9, or a variable's
 * value) of a Trax pack for everyone in the room or the selected users. The pack is the configured one (it must be in
 * the room) or the one of a picked Trax furni (furni slot 0). intParams `[pack, sampleIsVariable, sample, variable
 * target, pack source, audience]`, variableIds `[sample variable | n]`; the sample variable's holder is the merged
 * selection [[1, 1]]; user slot 0 is the audience. The 3x3 buttons preview a sample through the Trax player.
 */
export const WiredActionPlayTraxSoundView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null,
        setVariableIds = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes', 'setVariableIds');
    const [state, setState] = useState<IWiredTraxSoundState>(() => readWiredTraxSound([]));
    const [sampleText, setSampleText] = useState(String(WIRED_TRAX_SAMPLE_MIN));
    const [valueToken, setValueToken] = useState('');
    const [valueValid, setValueValid] = useState(true);
    const [packFurniSource, setPackFurniSource] = useState(100);
    const [audienceSource, setAudienceSource] = useState(0);
    const [valueFurniSource, setValueFurniSource] = useState(0);
    const [valueUserSource, setValueUserSource] = useState(0);
    const [pickingPack, setPickingPack] = useState(false);
    const [previewed, setPreviewed] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        const stored = readWiredTraxSound(trigger.intData);

        setState({ ...stored, valueTarget: normalizeWiredValueTarget(stored.valueTarget) });
        setSampleText(String(stored.sample));
        setValueToken(readWiredVariableToken(trigger.variableIds, 0));
        setPackFurniSource(slotFurniSource(trigger));
        setAudienceSource(slotUserSource(trigger));
        setValueFurniSource(trigger.furniSourceTypes?.[1] ?? 0);
        setValueUserSource(trigger.userSourceTypes?.[1] ?? 0);
        setPickingPack(false);
        setPreviewed(0);
    }, [trigger]);

    useEffect(() => () => GetSoundManager()?.musicController?.stopSamplePreview?.(), []);

    const update = (patch: Partial<IWiredTraxSoundState>) => setState((current) => ({ ...current, ...patch }));

    const save = () => {
        const next = { ...state, sample: parseInt(sampleText, 10) };

        setIntParams(writeWiredTraxSound(next));
        setStringParam('');
        // AIR readVariableIdsFromForm: WiredVariable "none" (n) when the sample is a constant.
        setVariableIds([state.sampleIsVariable ? toWiredVariableId(wiredValueTargetKey(state.valueTarget), valueToken) : WIRED_VARIABLE_ID_NONE]);
        setSourceTypes({ furni: [packFurniSource, valueFurniSource], users: [audienceSource, valueUserSource] });
    };

    const validate = () => valueValid && (!state.sampleIsVariable || getCustomVariableItemId(valueToken) > 0);

    // AIR onUseSample: the previewed sample becomes the constant and the configured pack the source.
    const applyPreviewedSample = () => {
        if (!previewed) return;

        setSampleText(String(previewed));
        update({ sampleIsVariable: false, packSource: WIRED_TRAX_PACK_SOURCE_CONFIGURED });
    };

    const customPack = state.packSource === WIRED_TRAX_PACK_SOURCE_CUSTOM;
    const customAudience = state.audience === WIRED_TRAX_AUDIENCE_CUSTOM;
    const pickLabel = localizeWithFallback('wiredfurni.params.trax_sound.pick_pack', 'Choose Trax pack');
    const sampleLabel = localizeWithFallback('wiredfurni.params.trax_sound.sample', 'Sample');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                allowScrolling={true}
                hasSpecialInput={true}
                requiresFurni={customPack && packFurniSource === 100 ? WiredFurniType.STUFF_SELECTION_OPTION_BY_ID : WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                validate={validate}
                footer={
                    // AIR isInputSourceDisabled: the pack furni only with a custom pack, the audience only when it is custom.
                    <div className="flex flex-col gap-2">
                        <fieldset className={`m-0 border-0 p-0 ${customPack ? '' : 'opacity-50'}`} data-testid="wired-trax-pack-source" disabled={!customPack}>
                            <WiredSourcesSelector
                                furniSource={packFurniSource}
                                furniTitle="wiredfurni.params.trax_sound.custom_pack"
                                showFurni={true}
                                onChangeFurni={setPackFurniSource}
                            />
                        </fieldset>
                        <hr className="m-0 bg-dark" />
                        <fieldset
                            className={`m-0 border-0 p-0 ${customAudience ? '' : 'opacity-50'}`}
                            data-testid="wired-trax-audience-source"
                            disabled={!customAudience}
                        >
                            <WiredSourcesSelector
                                showUsers={true}
                                userSource={audienceSource}
                                usersTitle="wiredfurni.params.trax_sound.audience"
                                onChangeUsers={setAudienceSource}
                            />
                        </fieldset>
                    </div>
                }
            >
                <div className="flex flex-col gap-1 octane-wired-trax">
                    <div className="flex items-center gap-1">
                        <PackIcon packId={state.packId} />
                        <Text className="min-w-0 flex-1" data-testid="wired-trax-pack-name">
                            {packName(state.packId)}
                        </Text>
                        <BaseButton className="octane-wired-trax__pick" data-testid="wired-trax-pick-pack" onClick={() => setPickingPack((value) => !value)}>
                            {pickLabel}
                        </BaseButton>
                    </div>
                    {pickingPack && (
                        <div className="flex flex-col gap-1 octane-wired-trax__picker" data-testid="wired-trax-pack-picker">
                            <Text bold>{localizeWithFallback('wiredfurni.params.trax_sound.picker_title', 'Choose a Trax pack')}</Text>
                            <div className="octane-wired-trax__packs">
                                {WIRED_TRAX_PACK_IDS.map((packId) => (
                                    <Hint key={packId} content={packName(packId)}>
                                        <ToggleButton
                                            aria-label={packName(packId)}
                                            className="octane-wired-trax__pack"
                                            data-testid={`wired-trax-pack-${packId}`}
                                            pressed={state.packId === packId}
                                            type="button"
                                            onClick={() => {
                                                update({ packId });
                                                setPickingPack(false);
                                            }}
                                        >
                                            <PackIcon packId={packId} />
                                        </ToggleButton>
                                    </Hint>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{sampleLabel}</Text>
                    <WiredValueOrVariableField
                        holderSource={{
                            furniSource: valueFurniSource,
                            userSource: valueUserSource,
                            onFurniSourceChange: setValueFurniSource,
                            onUserSourceChange: setValueUserSource
                        }}
                        holderTitle="wiredfurni.params.sources.merged.title.variables_reference"
                        isVariable={state.sampleIsVariable}
                        label={sampleLabel}
                        literal={sampleText}
                        max={WIRED_TRAX_SAMPLE_MAX}
                        min={WIRED_TRAX_SAMPLE_MIN}
                        target={state.valueTarget}
                        token={valueToken}
                        onIsVariableChange={(sampleIsVariable) => update({ sampleIsVariable })}
                        onLiteralChange={setSampleText}
                        onTargetChange={(valueTarget) => update({ valueTarget })}
                        onTokenChange={setValueToken}
                        onValidityChange={setValueValid}
                    />
                    <div className="octane-wired-trax__samples">
                        {SAMPLE_INDEXES.map((index) => {
                            const label = localizeWithFallback('wiredfurni.params.trax_sound.preview', 'Listen to sample %index%', ['index'], [String(index)]);

                            return (
                                <Hint key={index} content={label}>
                                    <ToggleButton
                                        aria-label={label}
                                        className="octane-wired-trax__sample"
                                        data-testid={`wired-trax-preview-${index}`}
                                        pressed={previewed === index}
                                        type="button"
                                        onClick={() => {
                                            setPreviewed(index);
                                            previewSample(getWiredTraxSampleId(state.packId, index));
                                        }}
                                    >
                                        {index}
                                    </ToggleButton>
                                </Hint>
                            );
                        })}
                    </div>
                    <BaseButton className="octane-wired-trax__use" data-testid="wired-trax-use-sample" disabled={!previewed} onClick={applyPreviewedSample}>
                        {localizeWithFallback('wiredfurni.params.trax_sound.use_sample', 'Use this sample')}
                    </BaseButton>
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.trax_sound.pack_source', 'Which Trax pack to play')}</Text>
                    <label className="flex items-center gap-1 cursor-pointer">
                        <Radio
                            checked={!customPack}
                            name="wiredTraxPackSource"
                            onCheckedChange={() => update({ packSource: WIRED_TRAX_PACK_SOURCE_CONFIGURED })}
                        />
                        <Text>{localizeWithFallback('wiredfurni.params.trax_sound.configured', 'The configured Trax pack')}</Text>
                    </label>
                    <Text small className="ml-5 opacity-75">
                        {localizeWithFallback('wiredfurni.params.trax_sound.pack_required', 'The Trax pack must be in the room')}
                    </Text>
                    <label className="flex items-center gap-1 cursor-pointer">
                        <Radio checked={customPack} name="wiredTraxPackSource" onCheckedChange={() => update({ packSource: WIRED_TRAX_PACK_SOURCE_CUSTOM })} />
                        <Text>{localizeWithFallback('wiredfurni.params.trax_sound.custom_pack', 'Custom Trax furni')}</Text>
                    </label>
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.trax_sound.audience', 'Who can hear the sound')}</Text>
                    <label className="flex items-center gap-1 cursor-pointer">
                        <Radio checked={!customAudience} name="wiredTraxAudience" onCheckedChange={() => update({ audience: WIRED_TRAX_AUDIENCE_EVERYONE })} />
                        <Text>{localizeWithFallback('wiredfurni.params.trax_sound.everyone', 'All users in the room')}</Text>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                        <Radio checked={customAudience} name="wiredTraxAudience" onCheckedChange={() => update({ audience: WIRED_TRAX_AUDIENCE_CUSTOM })} />
                        <Text>{localizeWithFallback('wiredfurni.params.trax_sound.custom_audience', 'Custom selection')}</Text>
                    </label>
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
