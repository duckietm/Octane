import type { FC } from 'react';
import { localizeWithFallback } from '../../api';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import type { WiredObjectVariableRow } from './WiredInspectionRows.helpers';
import { WiredVariableValueCell } from './WiredVariableValueCell';

export interface WiredVariableTableProps {
    /** What the variables belong to: another object's values never flash as a change. */
    objectKey: string;
    rows: WiredObjectVariableRow[];
    selectedId: string;
    onSelect: (id: string) => void;
    onChangeValue: (row: WiredObjectVariableRow, text: string) => void;
    className?: string;
}

/**
 * AIR's table of an object's variables: one click selects a row, a double-click on a value opens it, to edit when it
 * can be written and to copy from when it can not.
 */
export const WiredVariableTable: FC<WiredVariableTableProps> = ({ objectKey, rows, selectedId, onSelect, onChangeValue, className = '' }) => (
    <NativeTextTree>
        <div className={`octane-wired-table__border octane-wired-rows ${className}`} tabIndex={-1}>
            <table>
                <thead>
                    <tr>
                        <th>{localizeWithFallback('wiredmenu.inspection.variables.variable', 'Variable')}</th>
                        <th className="octane-wired-rows__value">{localizeWithFallback('wiredmenu.inspection.variables.value', 'Value')}</th>
                    </tr>
                </thead>
                <tbody>
                    {!rows.length && (
                        <tr className="is-empty">
                            <td colSpan={2}>{localizeWithFallback('wiredmenu.table.empty', 'Nothing to display')}</td>
                        </tr>
                    )}
                    {rows.map((row) => (
                        <tr
                            key={row.id}
                            aria-selected={row.id === selectedId}
                            className={row.id === selectedId ? 'is-selected' : ''}
                            onClick={() => onSelect(row.id)}
                        >
                            <td title={row.name}>{row.name}</td>
                            <td className="octane-wired-rows__value">
                                <WiredVariableValueCell
                                    editText={row.editText}
                                    name={row.name}
                                    objectKey={objectKey}
                                    text={row.text}
                                    onCommit={row.editable ? (text) => onChangeValue(row, text) : undefined}
                                />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    </NativeTextTree>
);
