import type { FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import {
    type IWiredContextMenuPredicate,
    WIRED_CONTEXT_MENU_SOURCE_CLICKED_UNIT,
    WIRED_CONTEXT_MENU_SOURCE_VIEWER,
    WIRED_PREDICATE_COMPARATORS,
    WIRED_PREDICATE_MODE_ABSENT,
    WIRED_PREDICATE_MODE_EXISTS,
    WIRED_PREDICATE_MODE_MATCHES,
    WIRED_PREDICATE_REFERENCE_CONSTANT,
    WIRED_PREDICATE_REFERENCE_VARIABLE,
    WIRED_PREDICATE_TARGET_FURNI,
    WIRED_PREDICATE_TARGET_GLOBAL,
    WIRED_PREDICATE_TARGET_USER
} from '../../../../api/wired/WiredContextMenu';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { InlineDialog } from '../../../../common/InlineDialog';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';
import { ToggleButton } from '../../../../common/ToggleButton';
import { fromWiredVariableId, toWiredVariableIdOnTarget } from '../WiredVariableIds';
import { WiredVariablePicker } from '../WiredVariablePicker';
import type { IWiredVariablePickerEntry } from '../WiredVariablePickerData';

/** The labels of the official variable targets. */
export const WIRED_CONTEXT_MENU_TARGET_LABELS: Record<number, { key: string; fallback: string }> = {
    [WIRED_PREDICATE_TARGET_GLOBAL]: { key: 'wiredfurni.params.sourcetype.global', fallback: 'Global' },
    [WIRED_PREDICATE_TARGET_FURNI]: { key: 'wiredfurni.params.sourcetype.furni', fallback: 'Furni' },
    [WIRED_PREDICATE_TARGET_USER]: { key: 'wiredfurni.params.sourcetype.users', fallback: 'User' }
};

const USER_SOURCE_LABELS: Record<number, { key: string; fallback: string }> = {
    [WIRED_CONTEXT_MENU_SOURCE_VIEWER]: { key: 'wiredfurni.params.sources.users.0', fallback: 'Use the triggering user' },
    [WIRED_CONTEXT_MENU_SOURCE_CLICKED_UNIT]: { key: 'wiredfurni.params.sources.users.11', fallback: 'The clicked user' }
};

const MODES = [
    { value: WIRED_PREDICATE_MODE_EXISTS, key: 'wiredfurni.predicate.exists', fallback: 'exists' },
    { value: WIRED_PREDICATE_MODE_ABSENT, key: 'wiredfurni.predicate.absent', fallback: 'does not exist' },
    { value: WIRED_PREDICATE_MODE_MATCHES, key: 'wiredfurni.predicate.matches', fallback: 'exists & value matches' }
];

export const wiredContextMenuModeLabel = (mode: number) => {
    const entry = MODES.find((candidate) => candidate.value === mode) ?? MODES[0];

    return localizeWithFallback(entry.key, entry.fallback);
};

export const wiredContextMenuComparatorLabel = (comparator: number) =>
    WIRED_PREDICATE_COMPARATORS.find((candidate) => candidate.value === comparator)?.label ?? '=';

interface HolderPickerProps {
    label: string;
    target: number;
    targets: number[];
    userSource: number;
    userSources: number[];
    variableId: string;
    entries: IWiredVariablePickerEntry[];
    testId: string;
    onChange: (changes: { target?: number; userSource?: number; variableId?: string }) => void;
}

/** One variable to read: its target (global / furni / user), the user it is read on, and the variable itself. */
const HolderPicker: FC<HolderPickerProps> = ({ label, target, targets, userSource, userSources, variableId, entries, testId, onChange }) => (
    <NativeTextTree>
        <div className="flex flex-col gap-1" data-testid={testId}>
            <div className="flex items-center justify-between gap-1">
                <Text>{label}</Text>
                <fieldset className="flex gap-1 min-w-auto" aria-label={label}>
                    {targets.map((value) => (
                        <ToggleButton
                            key={value}
                            className="px-1"
                            data-testid={`${testId}-target-${value}`}
                            pressed={target === value}
                            onPressedChange={() => {
                                if (target !== value) onChange({ target: value, variableId: '' });
                            }}
                        >
                            {localizeWithFallback(WIRED_CONTEXT_MENU_TARGET_LABELS[value].key, WIRED_CONTEXT_MENU_TARGET_LABELS[value].fallback)}
                        </ToggleButton>
                    ))}
                </fieldset>
            </div>
            {target === WIRED_PREDICATE_TARGET_USER && userSources.length > 1 && (
                <Select
                    aria-label={localizeWithFallback('wiredfurni.params.sources.users.title', 'Users')}
                    data-testid={`${testId}-source`}
                    value={userSource}
                    onChange={(event) => onChange({ userSource: parseInt(event.target.value, 10) })}
                >
                    {userSources.map((value) => (
                        <option key={value} value={value}>
                            {localizeWithFallback(USER_SOURCE_LABELS[value].key, USER_SOURCE_LABELS[value].fallback)}
                        </option>
                    ))}
                </Select>
            )}
            <WiredVariablePicker
                entries={entries}
                placeholder={localizeWithFallback('wiredfurni.context_menu.conditions.choose_variable', 'Choose a variable')}
                recentScope="context-menu-conditions"
                selectedToken={fromWiredVariableId(variableId)}
                onClear={() => onChange({ variableId: '' })}
                onSelect={(entry) => onChange({ variableId: toWiredVariableIdOnTarget(target, entry.token) })}
            />
        </div>
    </NativeTextTree>
);

interface WiredContextMenuPredicateFrameProps {
    title: string;
    predicate: IWiredContextMenuPredicate;
    targets: number[];
    userSources: number[];
    /** The variables a predicate may pick on a target (without the ones that need an execution context). */
    entriesFor: (target: number) => IWiredVariablePickerEntry[];
    onChange: (predicate: IWiredContextMenuPredicate) => void;
    onClose: () => void;
}

/**
 * AIR PredicatePreset's floating 250 px frame: the variable (target, user and picker), the mode (exists / does not
 * exist / exists and matches) and, to match, the comparison with a constant or another variable; OK closes it.
 */
export const WiredContextMenuPredicateFrame: FC<WiredContextMenuPredicateFrameProps> = ({
    title,
    predicate,
    targets,
    userSources,
    entriesFor,
    onChange,
    onClose
}) => {
    const update = (changes: Partial<IWiredContextMenuPredicate>) => onChange({ ...predicate, ...changes });
    const matches = predicate.mode === WIRED_PREDICATE_MODE_MATCHES;
    const valueEntries = (target: number) => entriesFor(target).filter((entry) => entry.hasValue);

    return (
        <NativeTextTree>
            <InlineDialog aria-label={title} className="octane-wired-context-menu-editor__frame" data-testid="wired-context-menu-predicate" onClose={onClose}>
                <div className="flex flex-col gap-2">
                    <Text bold>{title}</Text>
                    <HolderPicker
                        entries={entriesFor(predicate.target)}
                        label={localizeWithFallback('wiredfurni.predicate.variable', 'Variable')}
                        target={predicate.target}
                        targets={targets}
                        testId="wired-context-menu-predicate-variable"
                        userSource={predicate.userSource}
                        userSources={userSources}
                        variableId={predicate.variableId}
                        onChange={(changes) =>
                            update({
                                ...(changes.target !== undefined ? { target: changes.target } : {}),
                                ...(changes.userSource !== undefined ? { userSource: changes.userSource } : {}),
                                ...(changes.variableId !== undefined ? { variableId: changes.variableId } : {})
                            })
                        }
                    />
                    <Select
                        aria-label={localizeWithFallback('wiredfurni.predicate.edit', 'Edit condition')}
                        data-testid="wired-context-menu-predicate-mode"
                        value={predicate.mode}
                        onChange={(event) => update({ mode: parseInt(event.target.value, 10) })}
                    >
                        {MODES.map((mode) => (
                            <option key={mode.value} value={mode.value}>
                                {localizeWithFallback(mode.key, mode.fallback)}
                            </option>
                        ))}
                    </Select>
                    {matches && (
                        <>
                            <Select
                                aria-label="comparison"
                                data-testid="wired-context-menu-predicate-comparator"
                                value={predicate.comparator}
                                onChange={(event) => update({ comparator: parseInt(event.target.value, 10) })}
                            >
                                {WIRED_PREDICATE_COMPARATORS.map((comparator) => (
                                    <option key={comparator.value} value={comparator.value}>
                                        {comparator.label}
                                    </option>
                                ))}
                            </Select>
                            <Text>{localizeWithFallback('wiredfurni.predicate.value', 'Compare with a value or variable')}</Text>
                            <div className="flex items-center gap-2">
                                <Radio
                                    aria-label={localizeWithFallback('wiredfurni.params.from_value', 'From value')}
                                    checked={predicate.referenceKind === WIRED_PREDICATE_REFERENCE_CONSTANT}
                                    name="wired-context-menu-reference"
                                    onCheckedChange={() => update({ referenceKind: WIRED_PREDICATE_REFERENCE_CONSTANT })}
                                />
                                <NumberInput
                                    aria-label={localizeWithFallback('wiredfurni.params.from_value', 'From value')}
                                    data-testid="wired-context-menu-predicate-constant"
                                    disabled={predicate.referenceKind !== WIRED_PREDICATE_REFERENCE_CONSTANT}
                                    max={2147483647}
                                    min={-2147483648}
                                    value={predicate.constant}
                                    onChange={(event) => {
                                        const value = event.target.valueAsNumber;

                                        update({ constant: Number.isFinite(value) ? Math.trunc(value) : 0 });
                                    }}
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <Radio
                                    aria-label={localizeWithFallback('wiredfurni.predicate.variable', 'Variable')}
                                    checked={predicate.referenceKind === WIRED_PREDICATE_REFERENCE_VARIABLE}
                                    data-testid="wired-context-menu-predicate-reference-variable"
                                    name="wired-context-menu-reference"
                                    onCheckedChange={() => update({ referenceKind: WIRED_PREDICATE_REFERENCE_VARIABLE })}
                                />
                                <Text>{localizeWithFallback('wiredfurni.predicate.variable', 'Variable')}</Text>
                            </div>
                            {predicate.referenceKind === WIRED_PREDICATE_REFERENCE_VARIABLE && (
                                <HolderPicker
                                    entries={valueEntries(predicate.referenceTarget)}
                                    label={localizeWithFallback('wiredfurni.params.sources.merged.title.variables', 'Variable source:')}
                                    target={predicate.referenceTarget}
                                    targets={targets}
                                    testId="wired-context-menu-predicate-reference"
                                    userSource={predicate.referenceUserSource}
                                    userSources={userSources}
                                    variableId={predicate.referenceVariableId}
                                    onChange={(changes) =>
                                        update({
                                            ...(changes.target !== undefined ? { referenceTarget: changes.target } : {}),
                                            ...(changes.userSource !== undefined ? { referenceUserSource: changes.userSource } : {}),
                                            ...(changes.variableId !== undefined ? { referenceVariableId: changes.variableId } : {})
                                        })
                                    }
                                />
                            )}
                        </>
                    )}
                    <BaseButton className="octane-wired-context-menu-editor__ok" data-testid="wired-context-menu-predicate-ok" onClick={onClose}>
                        {localizeWithFallback('generic.ok', 'OK')}
                    </BaseButton>
                </div>
            </InlineDialog>
        </NativeTextTree>
    );
};
