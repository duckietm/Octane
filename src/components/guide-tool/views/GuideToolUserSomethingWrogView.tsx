import type { FC } from 'react';
import { LocalizeText } from '../../../api';
import { Button, Text } from '../../../common';
import { HandheldPageButton } from '../../../common/handheld/HandheldPageParts';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldGuideMessagePage } from './HandheldGuideToolPages';

export const GuideToolUserSomethingWrogView: FC<{ onResubmit?: () => void }> = ({ onResubmit = null }) => {
    const isHandheld = useIsHandheld();

    if (isHandheld)
        return (
            <HandheldGuideMessagePage
                actions={
                    onResubmit && (
                        <HandheldPageButton testId="guide-resubmit" tone="primary" onClick={onResubmit}>
                            {LocalizeText('guide.help.request.user.guide.disconnected.resubmit.button')}
                        </HandheldPageButton>
                    )
                }
                testId="guide-page-something-wrong"
                text={LocalizeText('guide.help.request.user.guide.disconnected.error.desc')}
            />
        );

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1">
                <Text>{LocalizeText('guide.help.request.user.guide.disconnected.error.desc')}</Text>
                {onResubmit && <Button onClick={onResubmit}>{LocalizeText('guide.help.request.user.guide.disconnected.resubmit.button')}</Button>}
            </div>
        </NativeTextTree>
    );
};
