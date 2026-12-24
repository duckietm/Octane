import { type CSSProperties, type FC, type KeyboardEvent, useState } from 'react';
import { IsTouchDevice, localizeWithFallback, RoomChatFormatter } from '../../../../api';
import {
    WIRED_UI_LIMITS,
    WIRED_UI_TYPE,
    wiredUIDefaultPrimary,
    wiredUIDefaultSecondary,
    wiredUIDialogLook,
    wiredUIFullInputName,
    wiredUIShownTitle
} from '../../../../api/wired/WiredUI';
import { BaseButton } from '../../../../common/BaseButton';
import { HtmlContent } from '../../../../common/HtmlContent';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import type { WiredUIEditorProps } from './WiredUIConfigurationView';
import { WiredUIDialogIcon } from './WiredUIDialogIcon';

interface EditableFieldProps {
    value: string;
    /** What the preview shows while the field is empty (the default title, the empty-body hint, a default label). */
    shown: string;
    label: string;
    maxLength: number;
    multiline?: boolean;
    readOnly: boolean;
    className: string;
    /** Touch screens: a tap edits (there is no double click). */
    tapToEdit: boolean;
    testId: string;
    onCommit: (value: string) => void;
}

/**
 * A field of the live preview (AIR SimpleWiredUIFieldView): a double click edits it in place; Enter commits (Ctrl+Enter
 * in the message), Escape cancels and leaving the field commits.
 */
const EditableField: FC<EditableFieldProps> = (props) => {
    const { value, shown, label, maxLength, multiline = false, readOnly, className, tapToEdit, testId, onCommit } = props;
    const [editing, setEditing] = useState<string | null>(null);

    const start = () => {
        if (!readOnly) setEditing(value);
    };
    const commit = () => {
        if (editing === null) return;

        onCommit(editing.slice(0, maxLength));
        setEditing(null);
    };
    const onKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        // The window's own Escape (close the top window) must not see the cancel.
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            event.nativeEvent.stopImmediatePropagation();
            setEditing(null);
            return;
        }

        if (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            commit();
        }
    };

    if (editing !== null) {
        const common = {
            'aria-label': label,
            autoFocus: true,
            className: `${className} is-editing`,
            'data-testid': `${testId}-input`,
            maxLength,
            value: editing,
            onBlur: commit,
            onKeyDown
        };

        return multiline ? (
            <textarea {...common} rows={4} onChange={(event) => setEditing(event.target.value)} />
        ) : (
            <input {...common} type="text" onChange={(event) => setEditing(event.target.value)} />
        );
    }

    return (
        <BaseButton
            aria-label={label}
            className={`${className} is-editable ${value ? '' : 'is-empty'}`.trim()}
            data-testid={testId}
            disabled={readOnly}
            onClick={tapToEdit ? start : undefined}
            onDoubleClick={start}
            onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
                if (event.key === 'F2') start();
            }}
        >
            {multiline && value ? <HtmlContent html={RoomChatFormatter(value, true)} policy="formatted" /> : shown}
        </BaseButton>
    );
};

/**
 * The editor of the notification, warning and confirmation windows (AIR SimpleWiredUIEditorPreset): the dialog as players
 * will see it, its title, message and button texts edited in place. Only the warning can add or drop its second
 * button; a notification has one, a confirmation two. A label left at its default is stored empty.
 */
export const WiredUIDialogEditorView: FC<WiredUIEditorProps> = ({ draft, readOnly, onChange }) => {
    const isHandheld = useIsHandheld();
    const isTouch = isHandheld || IsTouchDevice();
    const look = wiredUIDialogLook(draft.type);
    const editHint = isTouch
        ? localizeWithFallback('wired.ui.editor.edit.touch', 'Tap to edit')
        : localizeWithFallback('wired.ui.editor.edit', 'Double-click to edit');
    const style = {
        '--wired-ui-color': look.color,
        '--wired-ui-title-color': look.titleColor,
        '--wired-ui-button-color': look.buttonColor,
        '--wired-ui-button-text': look.buttonTextColor
    } as CSSProperties;
    const primaryDefault = wiredUIDefaultPrimary(draft.type);
    const secondaryDefault = wiredUIDefaultSecondary(draft.type);
    const canToggleSecondary = draft.type === WIRED_UI_TYPE.WARNING && !readOnly;
    const labelValue = (text: string, fallback: string) => (text.trim() === fallback ? '' : text);

    return (
        <NativeTextTree>
            <div className="octane-wired-ui-editor octane-wired-ui-dialog-editor">
                <span className="octane-wired-ui-config__section-title">{localizeWithFallback('wired.ui.editor.title', 'Window Editor')}</span>
                <p className="octane-wired-ui-config__help" data-native-wrap>
                    {isTouch
                        ? localizeWithFallback('wired.ui.editor.description.touch', 'Tap the title, the message or a button text to edit it')
                        : localizeWithFallback('wired.ui.editor.description', 'Double-click the title, the message or a button text to edit it')}
                </p>
                <div className={`octane-wired-ui-dialog is-preview is-type-${draft.type}`} style={style}>
                    <div className="octane-wired-ui-dialog__preview-header">
                        <WiredUIDialogIcon className="octane-wired-ui-dialog__preview-icon" type={draft.type} />
                        <EditableField
                            className="octane-wired-ui-dialog__preview-title"
                            label={localizeWithFallback('wired.ui.title', 'Title')}
                            maxLength={WIRED_UI_LIMITS.TITLE}
                            readOnly={readOnly}
                            shown={wiredUIShownTitle(draft)}
                            tapToEdit={isTouch}
                            testId="wired-ui-edit-title"
                            value={draft.title}
                            onCommit={(title) => onChange({ title })}
                        />
                        <span aria-hidden="true" className="octane-wired-ui-dialog__preview-close" />
                    </div>
                    <div className="octane-wired-ui-dialog__message">
                        <Hint content={editHint}>
                            <span className="octane-wired-ui-editor__hint">
                                <EditableField
                                    className="octane-wired-ui-dialog__body"
                                    label={localizeWithFallback('wired.ui.editor.title', 'Window editor')}
                                    maxLength={WIRED_UI_LIMITS.BODY}
                                    multiline
                                    readOnly={readOnly}
                                    shown={
                                        isTouch
                                            ? localizeWithFallback('wired.ui.editor.empty_body.touch', 'Tap here to write your message')
                                            : localizeWithFallback('wired.ui.editor.empty_body', 'Double-click here to write your message')
                                    }
                                    tapToEdit={isTouch}
                                    testId="wired-ui-edit-body"
                                    value={draft.body}
                                    onCommit={(body) => onChange({ body })}
                                />
                            </span>
                        </Hint>
                    </div>
                    <div className={`octane-wired-ui-dialog__buttons ${draft.hasSecondary ? 'is-double' : 'is-single'}`}>
                        {draft.hasSecondary && (
                            <div className="octane-wired-ui-dialog__button-slot">
                                <Hint content={wiredUIFullInputName(draft, 'secondary')}>
                                    <span className="octane-wired-ui-editor__hint">
                                        <EditableField
                                            className="octane-wired-ui-dialog__button is-secondary"
                                            label={wiredUIFullInputName(draft, 'secondary')}
                                            maxLength={WIRED_UI_LIMITS.BUTTON}
                                            readOnly={readOnly}
                                            shown={draft.secondaryLabel || secondaryDefault}
                                            tapToEdit={isTouch}
                                            testId="wired-ui-edit-secondary"
                                            value={draft.secondaryLabel}
                                            onCommit={(text) => onChange({ secondaryLabel: labelValue(text, secondaryDefault) })}
                                        />
                                    </span>
                                </Hint>
                                {canToggleSecondary && (
                                    <Hint content={localizeWithFallback('wired.ui.editor.remove_button', 'Remove this button')}>
                                        <BaseButton
                                            aria-label={localizeWithFallback('wired.ui.editor.remove_button', 'Remove this button')}
                                            className="octane-wired-ui-dialog__button-remove"
                                            data-testid="wired-ui-remove-secondary"
                                            onClick={() => onChange({ hasSecondary: false, secondaryLabel: '' })}
                                        >
                                            &times;
                                        </BaseButton>
                                    </Hint>
                                )}
                            </div>
                        )}
                        <Hint content={wiredUIFullInputName(draft, 'primary')}>
                            <span className="octane-wired-ui-editor__hint">
                                <EditableField
                                    className={`octane-wired-ui-dialog__button is-primary ${look.boldButton ? 'is-bold' : ''}`}
                                    label={wiredUIFullInputName(draft, 'primary')}
                                    maxLength={WIRED_UI_LIMITS.BUTTON}
                                    readOnly={readOnly}
                                    shown={draft.primaryLabel || primaryDefault}
                                    tapToEdit={isTouch}
                                    testId="wired-ui-edit-primary"
                                    value={draft.primaryLabel}
                                    onCommit={(text) => onChange({ primaryLabel: labelValue(text, primaryDefault) })}
                                />
                            </span>
                        </Hint>
                        {canToggleSecondary && !draft.hasSecondary && (
                            <Hint content={localizeWithFallback('wired.ui.editor.add_button', 'Add a second button')}>
                                <BaseButton
                                    aria-label={localizeWithFallback('wired.ui.editor.add_button', 'Add a second button')}
                                    className="octane-wired-ui-dialog__button-add"
                                    data-testid="wired-ui-add-secondary"
                                    onClick={() => onChange({ hasSecondary: true })}
                                >
                                    +
                                </BaseButton>
                            </Hint>
                        )}
                    </div>
                </div>
            </div>
        </NativeTextTree>
    );
};
