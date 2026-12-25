import { type FC, useMemo, useState } from 'react';
import { LocalizeText } from '../../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { HelpNameChangeEvent } from '../../../../events';
import { useUiEvent } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { NameChangeConfirmationView } from './NameChangeConfirmationView';
import { NameChangeInitView } from './NameChangeInitView';
import { NameChangeInputView } from './NameChangeInputView';

const INIT: string = 'INIT';
const INPUT: string = 'INPUT';
const CONFIRMATION: string = 'CONFIRMATION';

export const NameChangeView: FC = () => {
    const [isVisible, setIsVisible] = useState<boolean>(false);
    const [layout, setLayout] = useState<string>(INIT);
    const [newUsername, setNewUsername] = useState<string>('');
    const [refusedName, setRefusedName] = useState<string>('');
    const isHandheld = useIsHandheld();

    const onAction = (action: string, value?: string) => {
        switch (action) {
            case 'start':
                setRefusedName('');
                setLayout(INPUT);
                break;
            case 'refused':
                setRefusedName(value);
                setLayout(INPUT);
                break;
            case 'confirmation':
                setNewUsername(value);
                setLayout(CONFIRMATION);
                break;
            case 'close':
                setNewUsername('');
                setIsVisible(false);
                break;
        }
    };

    const titleKey = useMemo(() => {
        switch (layout) {
            case INIT:
                return 'tutorial.name_change.title.main';
            case INPUT:
                return 'tutorial.name_change.title.select';
            case CONFIRMATION:
                return 'tutorial.name_change.title.confirm';
        }
    }, [layout]);

    useUiEvent<HelpNameChangeEvent>(HelpNameChangeEvent.INIT, () => {
        setLayout(INIT);
        setIsVisible(true);
    });

    if (!isVisible) return null;

    const content = (
        <>
            {layout === INIT && <NameChangeInitView onAction={onAction} />}
            {layout === INPUT && <NameChangeInputView username={refusedName} onAction={onAction} />}
            {layout === CONFIRMATION && <NameChangeConfirmationView username={newUsername} onAction={onAction} />}
        </>
    );

    if (isHandheld) {
        return (
            <HandheldCenterCard
                className="octane-handheld-help-card is-name"
                testId="help-name-change"
                title={LocalizeText(titleKey)}
                onClose={() => onAction('close')}
            >
                {content}
            </HandheldCenterCard>
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="octane-change-username" theme="primary-slim">
                <OctaneCardHeaderView headerText={LocalizeText(titleKey)} onCloseClick={() => onAction('close')} />
                <OctaneCardContentView className="text-black">{content}</OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
