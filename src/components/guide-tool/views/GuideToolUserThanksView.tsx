import { FC } from 'react';
import { LocalizeText } from '../../../api';
import { Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldGuideMessagePage } from './HandheldGuideToolPages';

export const GuideToolUserThanksView: FC<{}> = (props) => {
    const isHandheld = useIsHandheld();

    if (isHandheld)
        return (
            <HandheldGuideMessagePage
                testId="guide-page-thanks"
                text={LocalizeText('guide.help.request.user.thanks.info.desc')}
                title={LocalizeText('guide.help.request.user.thanks.info.title')}
            />
        );

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1">
                <Text bold className="octane-guide-tool__heading-2">
                    {LocalizeText('guide.help.request.user.thanks.info.title')}
                </Text>
                <Text>{LocalizeText('guide.help.request.user.thanks.info.desc')}</Text>
            </div>
        </NativeTextTree>
    );
};
