import { CheckUserNameMessageComposer, CheckUserNameResultMessageEvent } from '@octane/renderer';
import { type FC, useRef, useState } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useMessageEvent } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { OctaneInput } from '../../../../layout';
import { HandheldNameChangeInputView, nameChangeFieldLabel } from './HandheldNameChangeViews';
import { NameChangePreviewView } from './NameChangePreviewView';
import type { NameChangeLayoutViewProps } from './NameChangeView.types';

const AVAILABLE: number = 0;
const TOO_SHORT: number = 2;
const TOO_LONG: number = 3;
const NOT_VALID: number = 4;
const TAKEN_WITH_SUGGESTIONS: number = 5;
const DISABLED: number = 6;

export const NameChangeInputView: FC<NameChangeLayoutViewProps> = (props) => {
    const { username: refusedName = '', onAction = null } = props;
    const [newUsername, setNewUsername] = useState<string>(refusedName);
    const [canProceed, setCanProceed] = useState<boolean>(false);
    const [isChecking, setIsChecking] = useState<boolean>(false);
    const [errorCode, setErrorCode] = useState<string>(refusedName ? 'invalid' : null);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const isHandheld = useIsHandheld();
    // The name the last check asked about, or null once the field changed: a late answer for an older name used to
    // mark the new text as available, and the server then ignored the confirm of a name it never checked.
    const checkedNameRef = useRef<string | null>(null);

    const check = () => {
        if (newUsername === '') return;

        checkedNameRef.current = newUsername;

        setCanProceed(false);
        setSuggestions([]);
        setErrorCode(null);
        setIsChecking(true);

        SendMessageComposer(new CheckUserNameMessageComposer(newUsername));
    };

    const handleUsernameChange = (username: string) => {
        checkedNameRef.current = null;
        setIsChecking(false);
        setCanProceed(false);
        setSuggestions([]);
        setErrorCode(null);
        setNewUsername(username);
    };

    useMessageEvent<CheckUserNameResultMessageEvent>(CheckUserNameResultMessageEvent, (event) => {
        if (checkedNameRef.current === null) return;

        const parser = event.getParser();

        if (!parser) return;

        // The server names the name it checked: the answer to an earlier check (sent before the text was changed and
        // checked again) used to enable Pick for the newer name.
        if (parser.name && parser.name !== checkedNameRef.current) return;

        setIsChecking(false);
        setCanProceed(parser.resultCode === AVAILABLE);

        switch (parser.resultCode) {
            case AVAILABLE:
                setCanProceed(true);
                break;
            case TOO_SHORT:
                setErrorCode('short');
                break;
            case TOO_LONG:
                setErrorCode('long');
                break;
            case NOT_VALID:
                setErrorCode('invalid');
                break;
            case TAKEN_WITH_SUGGESTIONS:
                setSuggestions(parser.nameSuggestions);
                setErrorCode('taken');
                break;
            case DISABLED:
                setErrorCode('change_not_allowed');
        }
    });

    if (isHandheld) {
        // The same notices as the desktop below: the rules until checked, then what is wrong, or that the name is free.
        const notice = errorCode
            ? { text: LocalizeText(`help.tutorial.name.${errorCode}`, ['name'], [newUsername]), tone: 'error' as const }
            : canProceed
              ? { text: LocalizeText('help.tutorial.name.available', ['name'], [newUsername]), tone: 'ok' as const }
              : { text: LocalizeText('help.tutorial.name.info'), tone: 'info' as const };

        return (
            <HandheldNameChangeInputView
                canProceed={canProceed}
                checking={isChecking}
                intro={LocalizeText('tutorial.name_change.info.select')}
                labels={{
                    check: LocalizeText('tutorial.name_change.check'),
                    pick: LocalizeText('tutorial.name_change.pick'),
                    cancel: LocalizeText('cancel'),
                    field: nameChangeFieldLabel()
                }}
                name={newUsername}
                notice={notice}
                preview={<NameChangePreviewView name={newUsername} />}
                suggestions={suggestions ?? []}
                onCancel={() => onAction('close')}
                onCheck={check}
                onName={handleUsernameChange}
                onPick={() => onAction('confirmation', newUsername)}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="flex flex-col h-full gap-3">
                <div>{LocalizeText('tutorial.name_change.info.select')}</div>
                <NameChangePreviewView name={newUsername} />
                <div className="flex gap-2">
                    <OctaneInput type="text" value={newUsername} onChange={(event) => handleUsernameChange(event.target.value)} />
                    <BaseButton className="habbo-btn-secondary" disabled={newUsername === '' || isChecking} onClick={check}>
                        {LocalizeText('tutorial.name_change.check')}
                    </BaseButton>
                </div>
                {!errorCode && !canProceed && <div className="octane-card-panel p-2 text-center">{LocalizeText('help.tutorial.name.info')}</div>}
                {errorCode && (
                    <div className="p-2 text-center text-white rounded bg-danger">
                        {LocalizeText(`help.tutorial.name.${errorCode}`, ['name'], [newUsername])}
                    </div>
                )}
                {canProceed && (
                    <div className="p-2 text-center text-white rounded bg-success">{LocalizeText('help.tutorial.name.available', ['name'], [newUsername])}</div>
                )}
                {suggestions && (
                    <div className="flex flex-col gap-2">
                        {suggestions.map((suggestion, index) => (
                            <BaseButton
                                // biome-ignore lint/suspicious/noArrayIndexKey: the server draws the suggested names at random, so two can be the same.
                                key={index}
                                className="octane-card-row p-1 cursor-pointer col w-full text-left"
                                onClick={() => handleUsernameChange(suggestion)}
                            >
                                {suggestion}
                            </BaseButton>
                        ))}
                    </div>
                )}
                <div className="flex gap-2">
                    <BaseButton className="w-full habbo-btn-secondary" disabled={!canProceed} onClick={() => onAction('confirmation', newUsername)}>
                        {LocalizeText('tutorial.name_change.pick')}
                    </BaseButton>
                    <BaseButton className="w-full habbo-btn-secondary" onClick={() => onAction('close')}>
                        {LocalizeText('cancel')}
                    </BaseButton>
                </div>
            </div>
        </NativeTextTree>
    );
};
