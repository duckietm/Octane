import { GuideSessionGuideDecidesMessageComposer } from '@octane/renderer';
import type { FC } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../api';
import { Button, Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldGuideAcceptPage } from './HandheldGuideToolPages';

interface GuideToolAcceptViewProps {
    helpRequestDescription: string;
    helpRequestAverageTime: number;
}

export const GuideToolAcceptView: FC<GuideToolAcceptViewProps> = (props) => {
    const { helpRequestDescription = null, helpRequestAverageTime = 0 } = props;

    const answerRequest = (response: boolean) => SendMessageComposer(new GuideSessionGuideDecidesMessageComposer(response));
    const isHandheld = useIsHandheld();

    if (isHandheld)
        return <HandheldGuideAcceptPage description={helpRequestDescription} onAccept={() => answerRequest(true)} onSkip={() => answerRequest(false)} />;

    return (
        <NativeTextTree>
            <div className="flex flex-col">
                <div className="octane-card-panel flex flex-col gap-0 p-2">
                    <Text bold className="octane-guide-tool__heading-2">
                        {LocalizeText('guide.help.request.guide.accept.request.title')}
                    </Text>
                    <Text variant="muted">{LocalizeText('guide.help.request.type.1')}</Text>
                    <Text textBreak wrap>
                        {helpRequestDescription}
                    </Text>
                </div>
                <div className="flex flex-col gap-1">
                    <Button variant="success" onClick={(event) => answerRequest(true)}>
                        {LocalizeText('guide.help.request.guide.accept.accept.button')}
                    </Button>
                    <Button variant="danger" onClick={(event) => answerRequest(false)}>
                        {LocalizeText('guide.help.request.guide.accept.skip.link')}
                    </Button>
                </div>
            </div>
        </NativeTextTree>
    );
};
