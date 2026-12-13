import { FC } from 'react';
import { LocalizeText } from '../../../api';
import { Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldGuideMessagePage } from './HandheldGuideToolPages';

export const GuideToolUserNoHelpersView: FC<{}> = (props) => {
    const isHandheld = useIsHandheld();

    if (isHandheld)
        return (
            <HandheldGuideMessagePage
                testId="guide-page-no-helpers"
                text={LocalizeText('guide.help.request.no_tour_guides.message')}
                title={LocalizeText('guide.help.request.no_tour_guides.title')}
            />
        );

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1">
                <Text bold className="octane-guide-tool__heading-1">
                    {LocalizeText('guide.help.request.no_tour_guides.title')}
                </Text>
                <Text>{LocalizeText('guide.help.request.no_tour_guides.message')}</Text>
            </div>
        </NativeTextTree>
    );
};
