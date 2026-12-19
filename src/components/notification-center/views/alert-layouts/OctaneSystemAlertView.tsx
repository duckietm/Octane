import { type FC, useMemo } from 'react';
import { getOctaneAboutText, NotificationAlertItem, NotificationAlertType, OpenUrl, octaneVersions } from '../../../../api';
import type { LayoutNotificationAlertViewProps } from '../../../../common';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldOctaneAboutAlertView } from './HandheldOctaneAboutAlertView';
import { NotificationDefaultAlertView } from './NotificationDefaultAlertView';

interface NotificationDefaultAlertViewProps extends LayoutNotificationAlertViewProps {
    item: NotificationAlertItem;
}

export const OctaneSystemAlertView: FC<NotificationDefaultAlertViewProps> = (props) => {
    const { title = 'Octane', ...rest } = props;
    const aboutItem = useMemo(() => new NotificationAlertItem([getOctaneAboutText()], NotificationAlertType.DEFAULT, null, null, title), [title]);
    const isHandheld = useIsHandheld();

    if (isHandheld) {
        const { client, renderer } = octaneVersions();

        return (
            <HandheldOctaneAboutAlertView clientVersion={client} rendererVersion={renderer} title={title} onClose={() => rest.onClose?.()} onLink={OpenUrl} />
        );
    }

    return <NotificationDefaultAlertView {...rest} item={aboutItem} title={title} />;
};
