import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import {
    buildWiredUIInputOptions,
    isValidWiredUIInputSelection,
    joinWiredUIInputSelection,
    parseWiredUIInputSelection,
    WIRED_UI_LIMITS
} from '../../../../api/wired/WiredUI';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { HierarchicalDropdown } from '../../../../common/HierarchicalDropdown';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { useWired } from '../../../../hooks';
import { hasWiredAdvancedSources, WiredUISourceRows } from '../WiredUISourceRows';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

/** The identifiers the server offers (wired context 10) as a renderer that predates the getter would not have them. */
const offeredInputs = (trigger: unknown): string[] => (trigger as { uiInputOptions?: string[] | null } | null)?.uiInputOptions ?? [];

const rowsOf = (stringParam: string | null | undefined): string[] => {
    const rows = parseWiredUIInputSelection(stringParam);

    return rows.length ? rows : [''];
};

/**
 * Official wf_trg_ui_input (33, AIR WiredUIInputListPreset): 1 to 10 rows, each a fly-out choice of the inputs of the
 * room's windows (`notification > primary`, `keyboard > key_space`, `cutscene > question1 > yes`), saved as the full
 * identifiers joined with a tab. Every row needs its own input; an empty list is left for the server to refuse.
 */
export const WiredTriggerUIInputView: FC = () => {
    const { trigger = null, setIntParams = null, setStringParam = null } = useWired('trigger', 'setIntParams', 'setStringParam');
    const [rows, setRows] = useState<string[]>(() => rowsOf(trigger?.stringData));

    useEffect(() => {
        setRows(rowsOf(trigger?.stringData));
    }, [trigger]);

    // A stored input the server no longer offers still shows by name, so the row is not silently blank.
    const offered = offeredInputs(trigger);
    const options = buildWiredUIInputOptions([...offered, ...rows.filter((row) => row && !offered.includes(row))]);

    const save = () => {
        setIntParams([]);
        setStringParam(joinWiredUIInputSelection(rows));
    };

    const validate = () =>
        isValidWiredUIInputSelection(rows) || localizeWithFallback('wired.ui.input.invalid_selection', 'Choose a different input for every row, up to 10.');

    const setRow = (index: number, value: string) => setRows((current) => current.map((row, position) => (position === index ? value : row)));
    const removeRow = (index: number) => setRows((current) => (current.length <= 1 ? [''] : current.filter((_, position) => position !== index)));
    const addRow = () => setRows((current) => (current.length >= WIRED_UI_LIMITS.MAX_INPUTS ? current : [...current, '']));
    const removeLabel = localizeWithFallback('wired.ui.input.remove', 'Remove input');

    return (
        <NativeTextTree>
            <WiredTriggerBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                validate={validate}
                widthModifier={1.2}
                allowScrolling={true}
                footer={hasWiredAdvancedSources(trigger) ? <WiredUISourceRows /> : null}
            >
                <div className="flex flex-col gap-1 octane-wired-ui-inputs" data-testid="wired-ui-inputs">
                    <Text bold>{localizeWithFallback('wired.ui.input.title', 'Input')}</Text>
                    {rows.map((row, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity of their own (two can hold the same input); removing one moves the later ones up
                        <div key={index} className="flex items-center gap-1 octane-wired-ui-inputs__row">
                            <HierarchicalDropdown
                                aria-label={localizeWithFallback('wired.ui.input.select', 'Select an input')}
                                caption={localizeWithFallback('wired.ui.input.select', 'Select an input')}
                                className="flex-1"
                                data-testid={`wired-ui-input-${index}`}
                                options={options}
                                value={row || null}
                                onChange={(value) => setRow(index, value)}
                            />
                            <Hint content={removeLabel}>
                                <BaseButton aria-label={removeLabel} className="octane-wired-ui-inputs__remove" onClick={() => removeRow(index)}>
                                    &times;
                                </BaseButton>
                            </Hint>
                        </div>
                    ))}
                    {rows.length < WIRED_UI_LIMITS.MAX_INPUTS && (
                        <BaseButton className="octane-wired-ui-inputs__add" data-testid="wired-ui-input-add" onClick={addRow}>
                            {localizeWithFallback('wired.ui.input.add', 'Add input')}
                        </BaseButton>
                    )}
                </div>
            </WiredTriggerBaseView>
        </NativeTextTree>
    );
};
