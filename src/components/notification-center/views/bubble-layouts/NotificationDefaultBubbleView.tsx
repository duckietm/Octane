import type { FC } from 'react';
import { type NotificationBubbleItem, OpenUrl } from '../../../../api';
import type { LayoutNotificationBubbleViewProps } from '../../../../common';
import { HtmlContent } from '../../../../common/HtmlContent';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { getBubbleIcon, getBubbleLink } from './bubbleDefaults';
import { NotificationItemLayoutView } from './NotificationItemLayoutView';

export interface NotificationDefaultBubbleViewProps extends LayoutNotificationBubbleViewProps {
    item: NotificationBubbleItem;
}

export const NotificationDefaultBubbleView: FC<NotificationDefaultBubbleViewProps> = (props) => {
    const { item = null, onClose = null, ...rest } = props;

    const htmlText = item.message.replace(/\r\n|\r|\n/g, '<br />');

    return (
        <NativeTextTree>
            <NotificationItemLayoutView
                iconUrl={getBubbleIcon(item.notificationType, item.iconUrl)}
                onClick={() => OpenUrl(getBubbleLink(item.notificationType, item.linkUrl))}
                onClose={onClose}
                {...rest}
            >
                <HtmlContent html={htmlText} policy="text" />
            </NotificationItemLayoutView>
        </NativeTextTree>
    );
};
