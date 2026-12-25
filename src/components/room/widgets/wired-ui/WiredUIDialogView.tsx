import type { CSSProperties, FC } from 'react';
import { RoomChatFormatter } from '../../../../api';
import { wiredUIButtonText, wiredUIDialogLook, wiredUIShownTitle } from '../../../../api/wired/WiredUI';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { HtmlContent } from '../../../../common/HtmlContent';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { sendWiredUIInput } from '../../../../hooks/wired/useWiredUIEvents';
import type { IWiredUIWindow } from '../../../../hooks/wired/wiredUIStore';
import { HandheldWiredUIDialogView } from './HandheldWiredUIDialogView';
import { WiredUIDialogIcon } from './WiredUIDialogIcon';

export interface WiredUIDialogViewProps {
    window: IWiredUIWindow;
}

/** What the dialog shows, the same on the desktop and on a phone. */
export interface WiredUIDialogContent {
    title: string;
    bodyHtml: string;
    primary: string;
    secondary: string | null;
    busy: boolean;
    onPrimary: () => void;
    onSecondary: () => void;
    onClose: () => void;
}

/** The dialog's texts and actions (AIR SimpleWiredUIView: defaults for empty fields, the body with chat markup). */
export const wiredUIDialogContent = (window: IWiredUIWindow): WiredUIDialogContent => {
    const { data } = window;
    const furniId = data.furniId;

    return {
        title: wiredUIShownTitle(data),
        // RoomChatFormatter escapes the text first, then applies the chat markup and colour tags, as AIR's ChatMarkup does.
        bodyHtml: RoomChatFormatter(data.body, true),
        primary: wiredUIButtonText(data.type, data.primaryLabel, false),
        secondary: data.hasSecondary ? wiredUIButtonText(data.type, data.secondaryLabel, true) : null,
        busy: !!window.pendingRequestId,
        onPrimary: () => sendWiredUIInput(furniId, 'primary'),
        onSecondary: () => sendWiredUIInput(furniId, 'secondary'),
        onClose: () => sendWiredUIInput(furniId, 'close')
    };
};

/**
 * A notification, warning or confirmation window (AIR WiredUIDialogView, wired_ui_dialog_xml): the type's colour on the
 * frame, its icon, the message, and one centred button or two (secondary left, primary right). Only one input is in
 * flight at a time; the server closes the window once it has answered a listened input.
 */
export const WiredUIDialogView: FC<WiredUIDialogViewProps> = ({ window }) => {
    const isHandheld = useIsHandheld();
    const content = wiredUIDialogContent(window);
    const look = wiredUIDialogLook(window.data.type);

    if (isHandheld) return <HandheldWiredUIDialogView content={content} type={window.data.type} />;

    const style = {
        '--wired-ui-color': look.color,
        '--wired-ui-title-color': look.titleColor,
        '--wired-ui-button-color': look.buttonColor,
        '--wired-ui-button-text': look.buttonTextColor
    } as CSSProperties;

    return (
        <NativeTextTree>
            <OctaneCardView
                className={`octane-wired-ui-dialog is-type-${window.data.type}`}
                isResizable={false}
                style={style}
                theme="primary-slim"
                uniqueKey={`wired-ui-${window.data.furniId}`}
            >
                <OctaneCardHeaderView classNames={['octane-wired-ui-dialog__header']} headerText={content.title} onCloseClick={content.onClose} />
                <OctaneCardContentView classNames={['octane-wired-ui-dialog__content']} gap={2}>
                    <div className="octane-wired-ui-dialog__message">
                        <WiredUIDialogIcon type={window.data.type} />
                        <HtmlContent
                            html={content.bodyHtml}
                            policy="formatted"
                            render={<div className="octane-wired-ui-dialog__body" data-testid="wired-ui-dialog-body" />}
                        />
                    </div>
                    <div className={`octane-wired-ui-dialog__buttons ${content.secondary === null ? 'is-single' : 'is-double'}`}>
                        {content.secondary !== null && (
                            <BaseButton className="octane-wired-ui-dialog__button is-secondary" disabled={content.busy} onClick={content.onSecondary}>
                                {content.secondary}
                            </BaseButton>
                        )}
                        <BaseButton
                            className={`octane-wired-ui-dialog__button is-primary ${look.boldButton ? 'is-bold' : ''}`}
                            disabled={content.busy}
                            onClick={content.onPrimary}
                        >
                            {content.primary}
                        </BaseButton>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
