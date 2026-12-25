import { ChangeUserNameMessageComposer, CheckUserNameResultMessageEvent, GetSessionDataManager, UserNameChangeMessageEvent } from '@octane/renderer';
import { type FC, useState } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useMessageEvent, useNotificationActions } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldNameChangeConfirmationView } from './HandheldNameChangeViews';
import type { NameChangeLayoutViewProps } from './NameChangeView.types';

export const NameChangeConfirmationView: FC<NameChangeLayoutViewProps> = (props) => {
    const { username = '', onAction = null } = props;
    const [isConfirming, setIsConfirming] = useState<boolean>(false);
    const { simpleAlert = null } = useNotificationActions();
    const isHandheld = useIsHandheld();

    const confirm = () => {
        if (isConfirming) return;

        setIsConfirming(true);
        SendMessageComposer(new ChangeUserNameMessageComposer(username));
    };

    useMessageEvent<UserNameChangeMessageEvent>(UserNameChangeMessageEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        if (parser.webId !== GetSessionDataManager().userId) return;

        simpleAlert?.(LocalizeText('help.tutorial.name.changed', ['name'], [parser.newName || username]));
        onAction('close');
    });

    useMessageEvent<CheckUserNameResultMessageEvent>(CheckUserNameResultMessageEvent, () => {
        if (!isConfirming) return;

        setIsConfirming(false);
        onAction('refused', username);
    });

    const info = LocalizeText('tutorial.name_change.info.confirm');

    if (isHandheld) {
        return (
            <HandheldNameChangeConfirmationView
                cancelLabel={LocalizeText('cancel')}
                confirming={isConfirming}
                info={info}
                name={username}
                okLabel={LocalizeText('generic.ok')}
                question={LocalizeText('tutorial.name_change.confirm')}
                onCancel={() => onAction('close')}
                onConfirm={confirm}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-4 h-full">
                <div className="octane-card-panel p-2 text-center">{info}</div>
                <div className="flex flex-col items-center gap-1 h-full">
                    <div>{LocalizeText('tutorial.name_change.confirm')}</div>
                    <div className="font-bold	">{username}</div>
                </div>
                <div className="flex gap-2">
                    <BaseButton className="habbo-btn-secondary w-full" disabled={isConfirming} onClick={confirm}>
                        {LocalizeText('generic.ok')}
                    </BaseButton>
                    <BaseButton className="habbo-btn-secondary w-full" onClick={() => onAction('close')}>
                        {LocalizeText('cancel')}
                    </BaseButton>
                </div>
            </div>
        </NativeTextTree>
    );
};
