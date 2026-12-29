import { useEffect, useRef, useState } from 'react';
import { rowAfterRemoval, type WiredObjectVariableRow } from '../../components/wired-tools/WiredInspectionRows.helpers';

/**
 * The selected row of a table of variables: none at first, and none again when `resetKey` (the object) changes. After
 * a removal announced with `expectRemoval`, the row that took its place is selected once the new list is there.
 */
export const useWiredRowSelection = (rows: WiredObjectVariableRow[], resetKey: string) => {
    const [selection, setSelection] = useState({ resetKey, id: '' });
    const removal = useRef<{ id: string; index: number } | null>(null);
    const selectedId = selection.resetKey === resetKey ? selection.id : '';

    useEffect(() => {
        removal.current = null;
        setSelection({ resetKey, id: '' });
    }, [resetKey]);

    useEffect(() => {
        if (!selectedId || rows.some((row) => row.id === selectedId)) return;

        const removed = removal.current?.id === selectedId ? removal.current : null;

        removal.current = null;
        setSelection({ resetKey, id: removed ? rowAfterRemoval(rows, removed.index) : '' });
    }, [rows, selectedId, resetKey]);

    return {
        selectedId,
        selectedRow: rows.find((row) => row.id === selectedId) ?? null,
        select: (id: string) => setSelection({ resetKey, id }),
        expectRemoval: (id: string) => {
            removal.current = { id, index: rows.findIndex((row) => row.id === id) };
        }
    };
};
