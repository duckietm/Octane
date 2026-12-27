import { GuideSessionGuideDecidesMessageComposer } from '@octane/renderer';
import type { FC } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../api';
import { Button, Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { GuardianCountdownView } from './GuardianCountdownView';
import { guideRequestTitle, guideRequestTypeText } from './guideRequestTexts';
import { HandheldGuideAcceptPage } from './HandheldGuideToolPages';

interface GuideToolAcceptViewProps {
    helpRequestDescription: string;
    /** The seconds left to accept. */
    helpRequestAverageTime: number;
    requestType: number;
    /** A new number per request, which starts the countdown again. */
    requestId: number;
}

export const GuideToolAcceptView: FC<GuideToolAcceptViewProps> = (props) => {
    const { helpRequestDescription = null, helpRequestAverageTime = 0, requestType = 1, requestId = 0 } = props;

    const answerRequest = (response: boolean) => SendMessageComposer(new GuideSessionGuideDecidesMessageComposer(response));
    const isHandheld = useIsHandheld();

    const countdown = <GuardianCountdownView countdownId={requestId} seconds={helpRequestAverageTime} />;

    if (isHandheld)
        return (
            <HandheldGuideAcceptPage
                countdown={countdown}
                requestType={requestType}
                description={helpRequestDescription}
                onAccept={() => answerRequest(true)}
                onSkip={() => answerRequest(false)}
            />
        );

    return (
        <NativeTextTree>
            <div className="flex flex-col">
                <div className="octane-card-panel flex flex-col gap-0 p-2">
                    <Text bold className="octane-guide-tool__heading-2">
                        {guideRequestTitle(requestType)}
                    </Text>
                    <Text variant="muted">{guideRequestTypeText(requestType)}</Text>
                    <Text textBreak wrap>
                        {helpRequestDescription}
                    </Text>
                </div>
                {countdown}
                <div className="flex flex-col gap-1">
                    <Button variant="success" onClick={() => answerRequest(true)}>
                        {LocalizeText('guide.help.request.guide.accept.accept.button')}
                    </Button>
                    <Button variant="danger" onClick={() => answerRequest(false)}>
                        {LocalizeText('guide.help.request.guide.accept.skip.link')}
                    </Button>
                </div>
            </div>
        </NativeTextTree>
    );
};
