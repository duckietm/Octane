import { type FC, useState } from 'react';
import { localizeWithFallback } from '../../../api';
import { ToggleButton } from '../../../common/ToggleButton';
import type { WiredVariableTableProps } from '../WiredVariableTable';
import { HandheldWiredButton, HandheldWiredEmpty } from './HandheldWiredParts';

/**
 * The variables of an object on a phone: a tap selects a row, a second tap opens its value with Save and Cancel (or
 * only to copy from when it can not be written).
 */
export const HandheldWiredVariableRows: FC<WiredVariableTableProps> = ({ objectKey, rows, selectedId, onSelect, onChangeValue }) => {
    const [editing, setEditing] = useState<{ objectKey: string; id: string; text: string } | null>(null);
    const open = editing?.objectKey === objectKey ? editing : null;
    const selectedRow = rows.find((row) => row.id === selectedId);

    return (
        <>
            {!rows.length && <HandheldWiredEmpty>{localizeWithFallback('wiredmenu.table.empty', 'Nothing to display')}</HandheldWiredEmpty>}
            <div className="octane-handheld-wired__rows">
                {rows.map((row) => {
                    const isSelected = row.id === selectedId;

                    if (open?.id === row.id) {
                        const save = () => {
                            onChangeValue(row, open.text);
                            setEditing(null);
                        };

                        return (
                            <div key={row.id} className="octane-handheld-wired__row is-editing" data-testid={`wired-variable-${row.name}`}>
                                <span className="octane-handheld-wired__row-key">{row.name}</span>
                                <div className="octane-handheld-wired__editor">
                                    <input
                                        autoFocus
                                        aria-label={row.name}
                                        className="octane-handheld-wired__input"
                                        readOnly={!row.editable}
                                        spellCheck={false}
                                        type="text"
                                        value={open.text}
                                        onChange={(event) => setEditing({ ...open, text: event.target.value })}
                                        onKeyDown={(event) => {
                                            event.stopPropagation();

                                            if (event.key === 'Escape') setEditing(null);
                                            if (event.key === 'Enter' && row.editable) save();
                                        }}
                                    />
                                    {row.editable && (
                                        <HandheldWiredButton testId="wired-variable-save" tone="primary" onClick={save}>
                                            {localizeWithFallback('generic.save', 'Save')}
                                        </HandheldWiredButton>
                                    )}
                                    <HandheldWiredButton testId="wired-variable-cancel" onClick={() => setEditing(null)}>
                                        {row.editable ? localizeWithFallback('generic.cancel', 'Cancel') : localizeWithFallback('generic.close', 'Close')}
                                    </HandheldWiredButton>
                                </div>
                            </div>
                        );
                    }

                    return (
                        <ToggleButton
                            key={row.id}
                            className={`octane-handheld-wired__row${isSelected ? ' is-selected' : ''}${row.editable ? ' is-editable' : ''}`}
                            data-testid={`wired-variable-${row.name}`}
                            pressed={isSelected}
                            onClick={() => {
                                if (isSelected && row.text.kind !== 'blank') setEditing({ objectKey, id: row.id, text: row.editText });
                                else onSelect(row.id);
                            }}
                        >
                            <span className="octane-handheld-wired__row-key">
                                {row.name}
                                {isSelected && (row.text.kind === 'packed' || row.text.kind === 'hidden') && (
                                    <span className="octane-handheld-wired__row-note">{row.text.tooltip}</span>
                                )}
                            </span>
                            <span className={`octane-handheld-wired__row-value is-${row.text.kind}`}>{row.text.text}</span>
                        </ToggleButton>
                    );
                })}
            </div>
            {selectedRow?.editable && !open && (
                <p className="octane-handheld-wired__muted">
                    {localizeWithFallback('octane.handheld.wired_tools.tap_to_edit', 'Tap the selected variable again to change its value.')}
                </p>
            )}
        </>
    );
};
