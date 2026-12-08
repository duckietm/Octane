import { FC, ReactNode, useMemo } from 'react';
import { NotificationBubbleType } from '../../api';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useNotification, useTreasureHuntNotifications } from '../../hooks';
import { GetAlertLayout } from './views/alert-layouts/GetAlertLayout';
import { GetBubbleLayout } from './views/bubble-layouts/GetBubbleLayout';
import { GetConfirmLayout } from './views/confirm-layouts/GetConfirmLayout';
import { HotelAlertToastView } from './views/HotelAlertToastView';
import { NewFeatureNotificationsView } from './views/NewFeatureNotificationsView';
import { SoundboardFeedView } from '../soundboard/SoundboardFeedView';
import { WiredClickSettingsToggleView } from './views/WiredClickSettingsToggleView';

export const NotificationCenterView: FC<{}> = (props) => {
    const { alerts = [], bubbleAlerts = [], confirms = [], closeAlert = null, closeBubbleAlert = null, closeConfirm = null } = useNotification();

    useTreasureHuntNotifications();

    const getAlerts = useMemo(() => {
        if (!alerts || !alerts.length) return null;

        const elements: ReactNode[] = [];

        for (const alert of alerts) {
            const element = GetAlertLayout(alert, () => closeAlert(alert));

            elements.push(element);
        }

        return elements;
    }, [alerts, closeAlert]);

    const getBubbleAlerts = useMemo(() => {
        if (!bubbleAlerts || !bubbleAlerts.length) return null;

        const elements: ReactNode[] = [];

        for (const alert of bubbleAlerts) {
            const element = GetBubbleLayout(alert, () => closeBubbleAlert(alert));

            if (alert.notificationType === NotificationBubbleType.CLUBGIFT) {
                elements.unshift(element);

                continue;
            }

            elements.push(element);
        }

        return elements;
    }, [bubbleAlerts, closeBubbleAlert]);

    const getConfirms = useMemo(() => {
        if (!confirms || !confirms.length) return null;

        const elements: ReactNode[] = [];

        for (const confirm of confirms) {
            const element = GetConfirmLayout(confirm, () => closeConfirm(confirm));

            elements.push(element);
        }

        return elements;
    }, [confirms, closeConfirm]);

    return (
        <NativeTextTree>
            <>
                <div className="octane-rightside-notifications flex flex-col gap-1">
                    <SoundboardFeedView />
                    <NewFeatureNotificationsView />
                    <WiredClickSettingsToggleView />
                    {getBubbleAlerts}
                </div>
                <HotelAlertToastView />
                {getConfirms}
                {getAlerts}
            </>
        </NativeTextTree>
    );
};
