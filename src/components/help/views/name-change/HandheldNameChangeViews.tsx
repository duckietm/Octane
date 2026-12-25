import type { FC, FormEvent, ReactNode } from 'react';
import { localizeWithFallback } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { HandheldHelpButton } from '../../HandheldHelpParts';

/** The first page: what a name change is, the name now, and Change or Keep. */
export const HandheldNameChangeInitView: FC<{
    info: string;
    current: string;
    changeLabel: string;
    keepLabel: string;
    onChange: () => void;
    onKeep: () => void;
}> = ({ info, current, changeLabel, keepLabel, onChange, onKeep }) => (
    <NativeTextTree>
        <div className="octane-handheld-help__name" data-testid="name-change-init">
            <p className="octane-handheld-help__info">{info}</p>
            <p className="octane-handheld-help__name-current">{current}</p>
            <div className="octane-handheld-help__actions">
                <HandheldHelpButton tone="secondary" onClick={onKeep}>
                    {keepLabel}
                </HandheldHelpButton>
                <HandheldHelpButton tone="primary" onClick={onChange}>
                    {changeLabel}
                </HandheldHelpButton>
            </div>
        </div>
    </NativeTextTree>
);

interface HandheldNameChangeInputViewProps {
    intro: string;
    name: string;
    checking: boolean;
    /** The line under the field: the rules, what is wrong, or that the name is free. */
    notice: { text: string; tone: 'info' | 'error' | 'ok' };
    suggestions: string[];
    canProceed: boolean;
    labels: { check: string; pick: string; cancel: string; field: string };
    /** The avatar with the picked name in a chat bubble. */
    preview?: ReactNode;
    onName: (name: string) => void;
    onCheck: () => void;
    onPick: () => void;
    onCancel: () => void;
}

/** Pick a name: a 16 px field with Check beside it, the answer of the server, the names it suggests as chips, then Pick or Cancel. */
export const HandheldNameChangeInputView: FC<HandheldNameChangeInputViewProps> = (props) => {
    const { intro, name, checking, notice, suggestions, canProceed, labels, preview = null, onName, onCheck, onPick, onCancel } = props;
    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (name !== '' && !checking) onCheck();
    };

    return (
        <NativeTextTree>
            <div className="octane-handheld-help__name" data-testid="name-change-input">
                <p className="octane-handheld-help__lead">{intro}</p>
                {preview}
                <form className="octane-handheld-help__field-row" onSubmit={submit}>
                    <input
                        aria-label={labels.field}
                        autoCapitalize="off"
                        autoComplete="off"
                        className="octane-handheld-help__input"
                        enterKeyHint="go"
                        spellCheck={false}
                        type="text"
                        value={name}
                        onChange={(event) => onName(event.target.value)}
                    />
                    <HandheldHelpButton disabled={name === '' || checking} tone="secondary" type="submit">
                        {labels.check}
                    </HandheldHelpButton>
                </form>
                <p className="octane-handheld-help__notice-line" data-tone={notice.tone}>
                    {notice.text}
                </p>
                {suggestions.length > 0 && (
                    <div className="octane-handheld-help__chips">
                        {suggestions.map((suggestion, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: the server draws the suggested names at random, so two can be the same.
                            <BaseButton key={index} className="octane-handheld-help__chip is-suggestion" onClick={() => onName(suggestion)}>
                                {suggestion}
                            </BaseButton>
                        ))}
                    </div>
                )}
                <div className="octane-handheld-help__actions">
                    <HandheldHelpButton tone="secondary" onClick={onCancel}>
                        {labels.cancel}
                    </HandheldHelpButton>
                    <HandheldHelpButton disabled={!canProceed} tone="primary" onClick={onPick}>
                        {labels.pick}
                    </HandheldHelpButton>
                </div>
            </div>
        </NativeTextTree>
    );
};

/** The last page: the warning, the new name large, and OK or Cancel. */
export const HandheldNameChangeConfirmationView: FC<{
    info: string;
    question: string;
    name: string;
    confirming: boolean;
    okLabel: string;
    cancelLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
}> = ({ info, question, name, confirming, okLabel, cancelLabel, onConfirm, onCancel }) => (
    <NativeTextTree>
        <div className="octane-handheld-help__name" data-testid="name-change-confirm">
            <p className="octane-handheld-help__info">{info}</p>
            <div className="octane-handheld-help__name-new">
                <span>{question}</span>
                <b>{name}</b>
            </div>
            <div className="octane-handheld-help__actions">
                <HandheldHelpButton tone="secondary" onClick={onCancel}>
                    {cancelLabel}
                </HandheldHelpButton>
                <HandheldHelpButton disabled={confirming} tone="primary" onClick={onConfirm}>
                    {okLabel}
                </HandheldHelpButton>
            </div>
        </div>
    </NativeTextTree>
);

/** The label of the name field (it has no visible label of its own). */
export const nameChangeFieldLabel = (): string => localizeWithFallback('octane.handheld.help.name.field', 'New name');
