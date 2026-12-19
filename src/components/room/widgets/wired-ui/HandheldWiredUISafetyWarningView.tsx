import type { FC } from 'react';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import type { WiredUISafetyContent } from './WiredUISafetyWarningView';

/** The safety warning on a phone: a centred card without a close button; its one pill counts down before it can be pressed. */
export const HandheldWiredUISafetyWarningView: FC<{ content: WiredUISafetyContent }> = ({ content }) => (
    <NativeTextTree>
        <HandheldCenterCard
            actions={
                <BaseButton className="octane-handheld-rx__button is-primary" disabled={!content.ready} onClick={content.onAcknowledge}>
                    {content.button}
                </BaseButton>
            }
            className="octane-handheld-wired-ui octane-handheld-wired-ui--safety"
            testId="handheld-wired-ui-safety"
            title={content.title}
        >
            <p className="octane-handheld-wired-ui__message">{content.message}</p>
            <p className="octane-handheld-wired-ui__note">{content.session}</p>
        </HandheldCenterCard>
    </NativeTextTree>
);
