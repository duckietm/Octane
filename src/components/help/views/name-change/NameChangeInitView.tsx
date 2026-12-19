import { GetSessionDataManager } from '@octane/renderer';
import type { FC } from 'react';
import { LocalizeText } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useUserDataSnapshot } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldNameChangeInitView } from './HandheldNameChangeViews';
import type { NameChangeLayoutViewProps } from './NameChangeView.types';

export const NameChangeInitView: FC<NameChangeLayoutViewProps> = (props) => {
    const { onAction = null } = props;
    const isHandheld = useIsHandheld();
    const { userName } = useUserDataSnapshot();

    if (isHandheld) {
        return (
            <HandheldNameChangeInitView
                changeLabel={LocalizeText('tutorial.name_change.change')}
                current={LocalizeText('tutorial.name_change.current', ['name'], [userName])}
                info={LocalizeText('tutorial.name_change.info.main')}
                keepLabel={LocalizeText('tutorial.name_change.keep')}
                onChange={() => onAction('start')}
                onKeep={() => onAction('confirmation', GetSessionDataManager().userName)}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-4 h-full">
                <div className="octane-card-panel p-2 text-center">{LocalizeText('tutorial.name_change.info.main')}</div>
                <div className="font-bold	 flex items-center justify-center size-full">
                    {LocalizeText('tutorial.name_change.current', ['name'], [userName])}
                </div>
                <div className="flex gap-2">
                    <BaseButton className="habbo-btn-secondary w-full" onClick={() => onAction('start')}>
                        {LocalizeText('tutorial.name_change.change')}
                    </BaseButton>
                    <BaseButton className="habbo-btn-secondary w-full" onClick={() => onAction('confirmation', GetSessionDataManager().userName)}>
                        {LocalizeText('tutorial.name_change.keep')}
                    </BaseButton>
                </div>
            </div>
        </NativeTextTree>
    );
};
