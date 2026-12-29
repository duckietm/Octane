import { type FC, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import type { WiredVariableValueText } from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';

interface WiredCellFieldProps {
    label: string;
    text: string;
    readOnly: boolean;
    onCommit?: (text: string) => void;
    onClose: () => void;
}

/** The field a double-clicked cell turns into (AIR TableCellView): Enter saves, Escape or leaving it does not. */
const WiredCellField: FC<WiredCellFieldProps> = ({ label, text, readOnly, onCommit, onClose }) => {
    const [value, setValue] = useState(text);

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        event.stopPropagation();

        if (event.key === 'Escape') onClose();

        if (event.key !== 'Enter' || readOnly) return;

        event.preventDefault();
        onCommit?.(value);
        onClose();
    };

    return (
        <input
            autoFocus
            aria-label={label}
            className="octane-wired-cell__field"
            readOnly={readOnly}
            spellCheck={false}
            type="text"
            value={value}
            onBlur={onClose}
            onChange={(event) => setValue(event.target.value)}
            onClick={(event) => event.stopPropagation()}
            onFocus={(event) => event.target.select()}
            onKeyDown={onKeyDown}
        />
    );
};

export interface WiredCellProps {
    /** Names the field for a screen reader: the variable or the column. */
    label: string;
    /** The text the field opens with. */
    text: string;
    title?: string;
    className?: string;
    /** Saves the typed text; without it the field is only for copying. */
    onCommit?: (text: string) => void;
    children?: ReactNode;
}

/** A table cell that a double-click (or Enter) opens as a field: to edit when it can be saved, else to copy from. */
export const WiredCell: FC<WiredCellProps> = ({ label, text, title, className = '', onCommit, children }) => {
    const [isOpen, setIsOpen] = useState(false);

    if (isOpen) return <WiredCellField label={label} readOnly={!onCommit} text={text} onClose={() => setIsOpen(false)} onCommit={onCommit} />;

    return (
        <NativeTextTree>
            <Hint content={title}>
                <BaseButton
                    className={`octane-wired-cell ${className}`}
                    onDoubleClick={() => setIsOpen(true)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter') return;

                        event.preventDefault();
                        setIsOpen(true);
                    }}
                >
                    {children ?? text}
                </BaseButton>
            </Hint>
        </NativeTextTree>
    );
};

export interface WiredVariableValueCellProps {
    /** What the value belongs to; the cell only flashes when this stays the same and the text changes. */
    objectKey: string;
    name: string;
    text: WiredVariableValueText;
    editText: string;
    onCommit?: (text: string) => void;
}

/** A variable's value: its connected or packed text, a flash of half a second when it changes, and the edit field. */
export const WiredVariableValueCell: FC<WiredVariableValueCellProps> = ({ objectKey, name, text, editText, onCommit }) => {
    const [flash, setFlash] = useState(0);
    const shown = useRef({ objectKey, text: text.text });

    useEffect(() => {
        if (shown.current.objectKey === objectKey && shown.current.text !== text.text) setFlash((count) => count + 1);

        shown.current = { objectKey, text: text.text };
    }, [objectKey, text.text]);

    if (text.kind === 'blank') return null;

    return (
        <>
            {flash > 0 && <i key={flash} aria-hidden="true" className="octane-wired-cell__flash" />}
            <WiredCell className={`is-value is-${text.kind}`} label={name} text={editText} title={text.tooltip} onCommit={onCommit}>
                {text.text}
            </WiredCell>
        </>
    );
};
