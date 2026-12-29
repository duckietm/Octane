import { type FC, useEffect, useEffectEvent, useId, useMemo, useRef, useState } from 'react';
import { localizeWithFallback } from '../../api';
import { Button } from '../../common';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { WiredVariablePicker } from '../wired/views/WiredVariablePicker';
import { HandheldWiredButton, HandheldWiredCard, HandheldWiredField } from './handheld/HandheldWiredParts';
import { giveVariableValue, toGiveVariableEntry, type WiredGiveVariable } from './WiredInspectionRows.helpers';

export interface WiredGiveVariableFormProps {
    variables: WiredGiveVariable[];
    className?: string;
    onGive: (variable: WiredGiveVariable, value: number) => void;
    onClose: () => void;
}

/** The parts of a click that stay with the form: itself, the button that toggles it, and the picker's own lists. */
const FORM_PARTS = '.octane-wired-give, [data-wired-give-toggle], .octane-wired__vpicker-expanded, .octane-wired__vpicker-list';

/**
 * AIR's "create variable" bubble: a searchable variable field with nothing chosen beforehand, a value for the
 * variables that have one, and Create once a variable is chosen. A click anywhere else closes it.
 */
export const WiredGiveVariableForm: FC<WiredGiveVariableFormProps> = ({ variables, className = '', onGive, onClose }) => {
    const [variableId, setVariableId] = useState('');
    const [value, setValue] = useState('0');
    const form = useRef<HTMLDivElement>(null);
    const valueId = useId();
    const isHandheld = useIsHandheld();
    const entries = useMemo(() => variables.map(toGiveVariableEntry), [variables]);
    const variable = variables.find((entry) => entry.variableId === variableId) ?? null;
    const variableLabel = localizeWithFallback('wiredmenu.inspection.select_variable', 'Variable:');
    const valueLabel = localizeWithFallback('wiredmenu.inspection.select_value', 'Value:');
    const createLabel = localizeWithFallback('wiredmenu.inspection.create', 'Create');

    const onPointerDown = useEffectEvent((event: PointerEvent) => {
        if (event.target instanceof Element && event.target.closest(FORM_PARTS)) return;

        onClose();
    });

    useEffect(() => {
        if (isHandheld) {
            form.current?.scrollIntoView?.({ block: 'nearest' });

            return;
        }

        const listener = (event: PointerEvent) => onPointerDown(event);

        document.addEventListener('pointerdown', listener, true);

        return () => document.removeEventListener('pointerdown', listener, true);
    }, [isHandheld]);

    const create = () => {
        if (!variable) return;

        onGive(variable, giveVariableValue(variable, value));
        onClose();
    };

    const picker = (
        <WiredVariablePicker
            entries={entries}
            selectedToken={variableId}
            onClear={() => setVariableId('')}
            onSelect={(entry) => {
                setVariableId(entry.token);
                setValue('0');
            }}
        />
    );
    const field = (fieldClass: string) => (
        <input
            className={fieldClass}
            disabled={!variable?.hasValue}
            id={valueId}
            spellCheck={false}
            type="text"
            value={value}
            onChange={(event) => setValue(event.target.value)}
        />
    );

    if (isHandheld)
        return (
            <div ref={form} className="octane-handheld-wired__give octane-wired-give">
                <HandheldWiredCard className="is-form" testId="wired-give-form" title={localizeWithFallback('wiredmenu.inspection.add', 'Give variable')}>
                    <HandheldWiredField label={variableLabel}>{picker}</HandheldWiredField>
                    <HandheldWiredField label={valueLabel}>{field('octane-handheld-wired__input')}</HandheldWiredField>
                    <div className="octane-handheld-wired__actions">
                        <HandheldWiredButton onClick={onClose}>{localizeWithFallback('generic.cancel', 'Cancel')}</HandheldWiredButton>
                        <HandheldWiredButton disabled={!variable} testId="wired-give-create" tone="primary" onClick={create}>
                            {createLabel}
                        </HandheldWiredButton>
                    </div>
                </HandheldWiredCard>
            </div>
        );

    return (
        <NativeTextTree>
            <div ref={form} className={`octane-wired-give ${className}`} data-testid="wired-give-form">
                <span className="font-bold">{variableLabel}</span>
                {picker}
                <label className="font-bold" htmlFor={valueId}>
                    {valueLabel}
                </label>
                {field('octane-wired-give__value')}
                <Button disabled={!variable} variant="secondary" onClick={create}>
                    {createLabel}
                </Button>
            </div>
        </NativeTextTree>
    );
};
