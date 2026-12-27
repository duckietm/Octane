import type { FC } from 'react';
import { LocalizeText, type NotificationAlertItem } from '../../../../api';
import { Button, LayoutNotificationAlertView, type LayoutNotificationAlertViewProps } from '../../../../common';
import { HtmlContent } from '../../../../common/HtmlContent';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';

interface NotificationMotdAlertViewProps extends LayoutNotificationAlertViewProps {
    item: NotificationAlertItem;
}

/* Official motd_notification: the title, a scrollable list with one framed box for each message
   and a single OK button. */
export const NotificationMotdAlertView: FC<NotificationMotdAlertViewProps> = (props) => {
    const { item = null, onClose = null, classNames = [], ...rest } = props;

    return (
        <NativeTextTree>
            <LayoutNotificationAlertView title={item.title} onClose={onClose} classNames={[...classNames, 'octane-motd-alert']} {...rest}>
                <div className="octane-motd-list">
                    {item.messages.map((message, index) => (
                        <HtmlContent
                            // biome-ignore lint/suspicious/noArrayIndexKey: the boxes are the messages of one alert in the order sent, and a text can repeat
                            key={index}
                            html={message.replace(/\r\n|\r|\n/g, '<br />')}
                            policy="text"
                            render={<div className="octane-motd-item" />}
                        />
                    ))}
                </div>
                <div className="octane-motd-actions">
                    <Button onClick={onClose}>{LocalizeText('generic.close')}</Button>
                </div>
            </LayoutNotificationAlertView>
        </NativeTextTree>
    );
};
