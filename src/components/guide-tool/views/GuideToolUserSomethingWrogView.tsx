import { FC } from 'react';
import { LocalizeText } from '../../../api';
import { Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldGuideMessagePage } from './HandheldGuideToolPages';

export const GuideToolUserSomethingWrogView: FC<{}> = (props) => {
    const isHandheld = useIsHandheld();

    if (isHandheld)
        return <HandheldGuideMessagePage testId="guide-page-something-wrong" text={LocalizeText('guide.help.request.user.guide.disconnected.error.desc')} />;

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1">
                <Text>{LocalizeText('guide.help.request.user.guide.disconnected.error.desc')}</Text>
            </div>
        </NativeTextTree>
    );
};
