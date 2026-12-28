import { type FC, useEffect, useMemo, useState } from 'react';
import { fromOfficialVariableTarget, LocalizeText, localizeWithFallback, toOfficialVariableTarget, WiredFurniType } from '../../../../api';
import { visibleWiredTargets } from '../../../../api/wired/WiredContextTarget';
import contextVariableIcon from '../../../../assets/images/wired/var/icon_source_context_clean.png';
import furniVariableIcon from '../../../../assets/images/wired/var/icon_source_furni.png';
import globalVariableIcon from '../../../../assets/images/wired/var/icon_source_global.png';
import userVariableIcon from '../../../../assets/images/wired/var/icon_source_user.png';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';
import { useWired, useWiredTools } from '../../../../hooks';
import { OctaneInput } from '../../../../layout';
import { WiredFurniSelectionSourceRow } from '../WiredFurniSelectionSourceRow';
import { WiredIcon } from '../WiredIcon';
import { CLICKED_USER_SOURCE, sortWiredSourceOptions, USER_SOURCES, useAvailableUserSources, type WiredSourceOption } from '../WiredSourcesSelector';
import { readWiredVariableToken, toWiredVariableId, wiredVariableIdList } from '../WiredVariableIds';
import { WiredVariablePicker } from '../WiredVariablePicker';
import {
    buildWiredVariablePickerEntries,
    createFallbackVariableEntry,
    flattenWiredVariablePickerEntries,
    normalizeVariableTokenFromWire,
    type WiredVariablePickerTarget
} from '../WiredVariablePickerData';
import { toEditorPickSource, toWirePickSource, VARIABLE_PICK_SOURCE } from '../WiredVariablePickSource';
import { WiredExtraBaseView } from './WiredExtraBaseView';

type VariableTargetType = 'user' | 'furni' | 'global' | 'context';
type AmountMode = 'constant' | 'variable';

interface IVariableDefinition {
    availability: number;
    hasValue: boolean;
    itemId: number;
    name: string;
}

interface WiredExtraFilterByVariableViewProps {
    target: 'user' | 'furni';
}

const TARGET_USER = 0;
const TARGET_FURNI = 1;
const TARGET_CONTEXT = 2;
const TARGET_GLOBAL = 3;
const AMOUNT_CONSTANT = 0;
const AMOUNT_VARIABLE = 1;
const SOURCE_TRIGGER = 0;

const TARGET_BUTTONS: Array<{ key: VariableTargetType; icon: string; disabled?: boolean }> = [
    { key: 'furni', icon: furniVariableIcon },
    { key: 'user', icon: userVariableIcon },
    { key: 'global', icon: globalVariableIcon },
    { key: 'context', icon: contextVariableIcon }
];

const SORT_OPTIONS = [0, 1, 2, 3, 4, 5];

const SECONDARY_FURNI_SOURCES: WiredSourceOption[] = sortWiredSourceOptions(
    [
        { value: SOURCE_TRIGGER, label: 'wiredfurni.params.sources.furni.0' },
        { value: VARIABLE_PICK_SOURCE, label: 'wiredfurni.params.sources.furni.100' },
        { value: 200, label: 'wiredfurni.params.sources.furni.200' },
        { value: 201, label: 'wiredfurni.params.sources.furni.201' }
    ],
    'furni'
);

const GLOBAL_SOURCE_OPTIONS: WiredSourceOption[] = [{ value: SOURCE_TRIGGER, label: 'wiredfurni.params.sources.global' }];
const CONTEXT_SOURCE_OPTIONS: WiredSourceOption[] = [
    { value: SOURCE_TRIGGER, label: localizeWithFallback('wiredfurni.params.sources.context', 'Current execution') }
];

const parseStringData = (value: string) => (value?.length ? value.split('\t', -1) : []);

const normalizeTargetType = (value: number): VariableTargetType => {
    switch (value) {
        case TARGET_FURNI:
            return 'furni';
        case TARGET_GLOBAL:
            return 'global';
        case TARGET_CONTEXT:
            return 'context';
        default:
            return 'user';
    }
};

const getTargetValue = (value: VariableTargetType) => {
    switch (value) {
        case 'furni':
            return TARGET_FURNI;
        case 'global':
            return TARGET_GLOBAL;
        case 'context':
            return TARGET_CONTEXT;
        default:
            return TARGET_USER;
    }
};

const getReferenceDefinitions = (
    targetType: VariableTargetType,
    userDefinitions: IVariableDefinition[],
    furniDefinitions: IVariableDefinition[],
    roomDefinitions: IVariableDefinition[],
    contextDefinitions: IVariableDefinition[]
) => {
    switch (targetType) {
        case 'furni':
            return furniDefinitions;
        case 'global':
            return roomDefinitions;
        case 'context':
            return contextDefinitions;
        default:
            return userDefinitions;
    }
};

const resolveSourceOptions = (baseOptions: WiredSourceOption[], selectedValue: number, fallbackOptions: WiredSourceOption[]) => {
    if (!baseOptions.length) return baseOptions;
    if (baseOptions.some((option) => option.value === selectedValue)) return baseOptions;

    const fallbackOption = fallbackOptions.find((option) => option.value === selectedValue);

    return fallbackOption ? [...baseOptions, fallbackOption] : baseOptions;
};

export const WiredExtraFilterByVariableView: FC<WiredExtraFilterByVariableViewProps> = ({ target }) => {
    const {
        trigger = null,
        furniIds = [],
        setFurniIds = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null,
        setVariableIds = null
    } = useWired('trigger', 'furniIds', 'setFurniIds', 'setIntParams', 'setStringParam', 'setSourceTypes', 'setVariableIds');
    const {
        userVariableDefinitions = [],
        furniVariableDefinitions = [],
        roomVariableDefinitions = [],
        contextVariableDefinitions = []
    } = useWiredTools('userVariableDefinitions', 'furniVariableDefinitions', 'roomVariableDefinitions', 'contextVariableDefinitions');
    const [variableToken, setVariableToken] = useState('');
    const [sortBy, setSortBy] = useState(0);
    const [amountMode, setAmountMode] = useState<AmountMode>('constant');
    const [amountInput, setAmountInput] = useState('1');
    const [referenceTargetType, setReferenceTargetType] = useState<VariableTargetType>('user');
    const [referenceVariableToken, setReferenceVariableToken] = useState('');
    const [referenceUserSource, setReferenceUserSource] = useState(SOURCE_TRIGGER);
    const [referenceFurniSource, setReferenceFurniSource] = useState(SOURCE_TRIGGER);
    const [referenceFurniIds, setReferenceFurniIds] = useState<number[]>([]);

    const availableUserSources = useAvailableUserSources(trigger, USER_SOURCES);
    const orderedUserSources = useMemo(() => sortWiredSourceOptions(availableUserSources, 'users'), [availableUserSources]);
    const userSourceFallbackOptions = useMemo(() => sortWiredSourceOptions([...USER_SOURCES, CLICKED_USER_SOURCE], 'users'), []);

    const mainDefinitions = target === 'user' ? userVariableDefinitions : furniVariableDefinitions;
    const mainEntries = useMemo(
        () => buildWiredVariablePickerEntries(target as WiredVariablePickerTarget, 'filter-main', mainDefinitions),
        [mainDefinitions, target]
    );
    const resolvedMainEntries = useMemo(() => {
        if (!variableToken) return mainEntries;
        if (flattenWiredVariablePickerEntries(mainEntries).some((entry) => entry.token === variableToken)) return mainEntries;

        const fallbackEntry = createFallbackVariableEntry(target, variableToken);
        return fallbackEntry ? [fallbackEntry, ...mainEntries] : mainEntries;
    }, [mainEntries, target, variableToken]);

    const referenceDefinitions = useMemo(
        () =>
            getReferenceDefinitions(
                referenceTargetType,
                userVariableDefinitions,
                furniVariableDefinitions,
                roomVariableDefinitions,
                contextVariableDefinitions
            ),
        [contextVariableDefinitions, furniVariableDefinitions, referenceTargetType, roomVariableDefinitions, userVariableDefinitions]
    );
    const referenceEntries = useMemo(
        () => buildWiredVariablePickerEntries(referenceTargetType, 'change-reference', referenceDefinitions),
        [referenceDefinitions, referenceTargetType]
    );
    const resolvedReferenceEntries = useMemo(() => {
        if (!referenceVariableToken) return referenceEntries;
        if (flattenWiredVariablePickerEntries(referenceEntries).some((entry) => entry.token === referenceVariableToken)) return referenceEntries;

        const fallbackEntry = createFallbackVariableEntry(referenceTargetType, referenceVariableToken);
        return fallbackEntry ? [fallbackEntry, ...referenceEntries] : referenceEntries;
    }, [referenceEntries, referenceTargetType, referenceVariableToken]);

    const referenceSelectionEnabled = amountMode === 'variable' && referenceTargetType === 'furni' && referenceFurniSource === VARIABLE_PICK_SOURCE;
    const selectionLimit = trigger?.maximumItemSelectionCount ?? 0;
    const requiresFurni = referenceSelectionEnabled ? WiredFurniType.STUFF_SELECTION_OPTION_BY_ID : WiredFurniType.STUFF_SELECTION_OPTION_NONE;
    const selectedReferenceSourceValue =
        referenceTargetType === 'furni'
            ? referenceFurniSource
            : referenceTargetType === 'global' || referenceTargetType === 'context'
              ? SOURCE_TRIGGER
              : referenceUserSource;

    const referenceSourceOptions = useMemo(() => {
        if (referenceTargetType === 'furni') return resolveSourceOptions(SECONDARY_FURNI_SOURCES, selectedReferenceSourceValue, SECONDARY_FURNI_SOURCES);
        if (referenceTargetType === 'global') return GLOBAL_SOURCE_OPTIONS;
        if (referenceTargetType === 'context') return CONTEXT_SOURCE_OPTIONS;

        return resolveSourceOptions(orderedUserSources, selectedReferenceSourceValue, userSourceFallbackOptions);
    }, [orderedUserSources, referenceTargetType, selectedReferenceSourceValue, userSourceFallbackOptions]);

    useEffect(() => {
        if (!trigger) return;

        const stringParts = parseStringData(trigger.stringData);
        const nextReferenceFurniIds = [...(trigger.selectedItems ?? [])];

        // AIR: variable ids [sorted variable, N variable]; an older server wrote both into the string.
        setVariableToken(readWiredVariableToken(trigger.variableIds, 0, normalizeVariableTokenFromWire(stringParts.length > 0 ? stringParts[0] : '')));
        setReferenceVariableToken(readWiredVariableToken(trigger.variableIds, 1, normalizeVariableTokenFromWire(stringParts.length > 1 ? stringParts[1] : '')));
        // Official layout: [N, sort, N from a variable, its target (official ids)]; the N variable's
        // sources in the official slots.
        const d = trigger.intData;

        setAmountInput((d[0] ?? 1).toString());
        setSortBy(d[1] ?? 0);
        setAmountMode((d[2] ?? AMOUNT_CONSTANT) === AMOUNT_VARIABLE ? 'variable' : 'constant');
        setReferenceTargetType(normalizeTargetType(d.length > 3 ? fromOfficialVariableTarget(d[3]) : TARGET_USER));
        setReferenceUserSource(trigger.userSourceTypes?.[0] ?? SOURCE_TRIGGER);
        setReferenceFurniSource(toEditorPickSource(trigger.furniSourceTypes?.[0] ?? (nextReferenceFurniIds.length ? VARIABLE_PICK_SOURCE : SOURCE_TRIGGER)));
        setReferenceFurniIds(nextReferenceFurniIds);
        setFurniIds(nextReferenceFurniIds);
    }, [setFurniIds, trigger]);

    useEffect(() => {
        if (referenceSelectionEnabled) setReferenceFurniIds([...furniIds]);
    }, [furniIds, referenceSelectionEnabled]);

    useEffect(() => {
        if (referenceTargetType !== 'user') return;
        if (orderedUserSources.some((option) => option.value === referenceUserSource)) return;

        setReferenceUserSource(SOURCE_TRIGGER);
    }, [orderedUserSources, referenceTargetType, referenceUserSource]);

    const save = () => {
        const parsedAmount = parseInt(amountInput.trim(), 10);
        const nextReferenceFurniIds = referenceSelectionEnabled ? [...furniIds] : [...referenceFurniIds];

        setReferenceFurniIds(nextReferenceFurniIds);
        setStringParam('');
        setVariableIds(
            wiredVariableIdList(
                toWiredVariableId(target, variableToken),
                amountMode === 'variable' ? toWiredVariableId(referenceTargetType, referenceVariableToken) : ''
            )
        );
        setIntParams([
            Number.isFinite(parsedAmount) ? parsedAmount : 0,
            sortBy,
            amountMode === 'variable' ? AMOUNT_VARIABLE : AMOUNT_CONSTANT,
            toOfficialVariableTarget(getTargetValue(referenceTargetType))
        ]);
        setSourceTypes({ furni: [toWirePickSource(trigger, referenceFurniSource)], users: [referenceUserSource] });
        setFurniIds(referenceSelectionEnabled ? nextReferenceFurniIds : []);
    };

    const validate = () => {
        if (!variableToken) return false;
        if (amountMode === 'variable' && !referenceVariableToken) return false;

        return true;
    };

    const handleReferenceTargetChange = (targetType: VariableTargetType) => {
        if (targetType === referenceTargetType) return;

        if (referenceTargetType === 'furni') setFurniIds([]);

        setReferenceTargetType(targetType);
        setReferenceVariableToken('');
    };

    return (
        <NativeTextTree>
            <WiredExtraBaseView hasSpecialInput={true} requiresFurni={requiresFurni} save={save} validate={validate} cardStyle={{ width: 260 }}>
                <div className="octane-wired__give-var">
                    <div className="flex flex-col gap-1">
                        <Text>{LocalizeText('wiredfurni.params.variables.variable_selection')}</Text>
                        <WiredVariablePicker
                            entries={resolvedMainEntries}
                            recentScope={`variable-extra-${target}`}
                            selectedToken={variableToken}
                            onSelect={(entry) => setVariableToken(entry.token)}
                        />
                    </div>

                    <div className="octane-wired__divider" />

                    <div className="flex flex-col gap-1">
                        <Text>{LocalizeText('wiredfurni.params.variables.sort_by')}</Text>
                        <Select className="form-select form-select-sm" value={sortBy} onChange={(event) => setSortBy(parseInt(event.target.value, 10) || 0)}>
                            {SORT_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                    {LocalizeText(`wiredfurni.params.variables.sort_by.${option}`)}
                                </option>
                            ))}
                        </Select>
                    </div>

                    <div className="octane-wired__divider" />

                    <div className="octane-wired__give-var-section">
                        <div className="octane-wired__give-var-section-title">{LocalizeText('wiredfurni.params.setfilter')}</div>
                        <label className="octane-wired__change-var-radio">
                            <Radio checked={amountMode === 'constant'} onCheckedChange={() => setAmountMode('constant')} />
                            <Text>{LocalizeText('wiredfurni.params.variables.reference_value.set_value')}</Text>
                            <OctaneInput
                                className="octane-wired__give-var-number"
                                type="number"
                                min={1}
                                max={1000}
                                value={amountInput}
                                onChange={(event) => setAmountInput(event.target.value)}
                            />
                        </label>

                        <div className="octane-wired__change-var-reference-block">
                            <label className="octane-wired__change-var-radio">
                                <Radio checked={amountMode === 'variable'} onCheckedChange={() => setAmountMode('variable')} />
                                <Text>{LocalizeText('wiredfurni.params.variables.reference_value.from_variable')}</Text>
                                <div className="octane-wired__give-var-targets">
                                    {visibleWiredTargets(TARGET_BUTTONS, referenceTargetType).map((button) => (
                                        <BaseButton
                                            key={`reference-${button.key}`}
                                            type="button"
                                            disabled={button.disabled || amountMode !== 'variable'}
                                            className={`octane-wired__give-var-target octane-wired__give-var-target--${button.key} ${referenceTargetType === button.key ? 'is-active' : ''}`}
                                            onClick={() => handleReferenceTargetChange(button.key)}
                                        >
                                            <WiredIcon src={button.icon} alt={button.key} />
                                        </BaseButton>
                                    ))}
                                </div>
                            </label>

                            {amountMode === 'variable' && (
                                <WiredVariablePicker
                                    entries={resolvedReferenceEntries}
                                    recentScope={`variable-extra-reference-${target}`}
                                    selectedToken={referenceVariableToken}
                                    onSelect={(entry) => setReferenceVariableToken(entry.token)}
                                />
                            )}
                        </div>
                    </div>

                    {amountMode === 'variable' && (
                        <>
                            <div className="octane-wired__divider" />
                            <WiredFurniSelectionSourceRow
                                title="wiredfurni.params.sources.merged.title.variables_reference"
                                options={referenceSourceOptions}
                                value={selectedReferenceSourceValue}
                                selectionKind="primary"
                                selectionActive={true}
                                selectionCount={referenceSelectionEnabled ? furniIds.length : referenceFurniIds.length}
                                selectionLimit={selectionLimit}
                                selectionEnabledValues={[VARIABLE_PICK_SOURCE]}
                                showSelectionToggle={false}
                                onChange={(value) => {
                                    if (referenceTargetType === 'furni') {
                                        if (referenceFurniSource === VARIABLE_PICK_SOURCE) setReferenceFurniIds([...furniIds]);

                                        setReferenceFurniSource(value);
                                        setFurniIds(value === VARIABLE_PICK_SOURCE ? [...referenceFurniIds] : []);
                                        return;
                                    }

                                    if (referenceTargetType === 'user') setReferenceUserSource(value);
                                }}
                            />
                        </>
                    )}
                </div>
            </WiredExtraBaseView>
        </NativeTextTree>
    );
};
