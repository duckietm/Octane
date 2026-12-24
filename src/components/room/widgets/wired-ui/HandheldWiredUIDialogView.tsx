import type { FC } from 'react';
import { BaseButton } from '../../../../common/BaseButton';
import { HtmlContent } from '../../../../common/HtmlContent';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { WiredUIDialogIcon } from './WiredUIDialogIcon';
import type { WiredUIDialogContent } from './WiredUIDialogView';

/**
 * A Wired UI dialog on a phone (HandheldWiredUI.css): a centred card whose header wears the type's colour, the message
 * under the type's icon and the buttons as 44 px pills (secondary left, primary right). WiredUIDialogView keeps the inputs.
 */
export const HandheldWiredUIDialogView: FC<{ content: WiredUIDialogContent; type: number }> = ({ content, type }) => (
    <NativeTextTree>
        <HandheldCenterCard
            actions={
                <>
                    {content.secondary !== null && (
                        <BaseButton className="octane-handheld-rx__button" disabled={content.busy} onClick={content.onSecondary}>
                            {content.secondary}
                        </BaseButton>
                    )}
                    <BaseButton
                        className="octane-handheld-rx__button is-primary octane-handheld-wired-ui__primary"
                        disabled={content.busy}
                        onClick={content.onPrimary}
                    >
                        {content.primary}
                    </BaseButton>
                </>
            }
            className={`octane-handheld-wired-ui octane-handheld-wired-ui--dialog is-type-${type}`}
            icon={<WiredUIDialogIcon className="octane-handheld-wired-ui__icon" type={type} />}
            testId="handheld-wired-ui-dialog"
            title={content.title}
            onClose={content.onClose}
        >
            <HtmlContent html={content.bodyHtml} policy="formatted" render={<div className="octane-handheld-wired-ui__body" />} />
        </HandheldCenterCard>
    </NativeTextTree>
);
