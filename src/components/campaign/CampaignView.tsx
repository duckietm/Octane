import {
    AddLinkEventTracker,
    type CampaignCalendarData,
    CampaignCalendarDataMessageEvent,
    CampaignCalendarDoorOpenedMessageEvent,
    type ILinkEventTracker,
    OpenCampaignCalendarDoorAsStaffComposer,
    OpenCampaignCalendarDoorComposer,
    RemoveLinkEventTracker
} from '@octane/renderer';
import { type FC, useEffect, useRef, useState } from 'react';
import { CalendarItem, SendMessageComposer } from '../../api';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useMessageEvent } from '../../hooks';
import { CalendarView } from './CalendarView';

/**
 * How long a door waits for its answer. An Octane server also answers a refused door, an older one does not: without a limit the calendar ignored
 * every later click until the next login.
 */
export const CALENDAR_DOOR_ANSWER_MS = 5000;

export const CampaignView: FC = () => {
    const [calendarData, setCalendarData] = useState<CampaignCalendarData>(null);
    const pendingDoorRef = useRef(-1);
    const pendingAsStaffRef = useRef(false);
    const pendingTimerRef = useRef<ReturnType<typeof setTimeout>>(null);
    const clearPendingDoor = () => {
        pendingDoorRef.current = -1;

        if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);

        pendingTimerRef.current = null;
    };
    const [receivedProducts, setReceivedProducts] = useState<Map<number, CalendarItem>>(new Map());
    const [isCalendarOpen, setCalendarOpen] = useState(false);
    const [dataReceivedAt, setDataReceivedAt] = useState(0);

    const openPackage = (id: number, asStaff = false) => {
        // One door at a time: the answer names no door, so two quick clicks used to file the first door's prize under
        // the second and leave the second closed.
        if (!calendarData || pendingDoorRef.current !== -1) return;

        pendingDoorRef.current = id;
        pendingAsStaffRef.current = asStaff;
        pendingTimerRef.current = setTimeout(clearPendingDoor, CALENDAR_DOOR_ANSWER_MS);

        if (asStaff) {
            SendMessageComposer(new OpenCampaignCalendarDoorAsStaffComposer(calendarData.campaignName, id));
        } else {
            SendMessageComposer(new OpenCampaignCalendarDoorComposer(calendarData.campaignName, id));
        }
    };

    useMessageEvent<CampaignCalendarDataMessageEvent>(CampaignCalendarDataMessageEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        clearPendingDoor();
        if (calendarData?.campaignName !== parser.calendarData?.campaignName) setReceivedProducts(new Map());
        setCalendarData(parser.calendarData);
        setDataReceivedAt(Date.now());
    });

    useMessageEvent<CampaignCalendarDoorOpenedMessageEvent>(CampaignCalendarDoorOpenedMessageEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        const lastAttempt = pendingDoorRef.current;
        const openedAsStaff = pendingAsStaffRef.current;
        clearPendingDoor();

        if (lastAttempt === -1) return;

        if (parser.doorOpened) {
            setCalendarData((prev) => {
                const copy = prev.clone();
                // clone() shares the opened days with the previous state: pushing into it changed that state too.
                copy.openedDays = [...copy.openedDays, lastAttempt];
                if (!openedAsStaff) copy.currentDay = Math.max(copy.currentDay, lastAttempt);

                return copy;
            });

            const reward = new CalendarItem(parser.productName, parser.customImage, parser.furnitureClassName, {
                badgeCode: parser.badgeCode,
                credits: parser.credits,
                pixels: parser.pixels,
                points: parser.points,
                pointsType: parser.pointsType,
                subscriptionType: parser.subscriptionType,
                subscriptionDays: parser.subscriptionDays
            });

            setReceivedProducts((prev) => {
                const copy = new Map(prev);
                copy.set(lastAttempt, reward);

                return copy;
            });
        }
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const value = url.split('/');

                if (value.length < 2) return;

                switch (value[1]) {
                    case 'calendar':
                        setCalendarOpen(true);
                        break;
                }
            },
            eventUrlPrefix: 'openView/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => () => clearTimeout(pendingTimerRef.current), []);

    return (
        <NativeTextTree>
            {calendarData && isCalendarOpen && (
                <CalendarView
                    key={calendarData.campaignName}
                    campaignName={calendarData.campaignName}
                    currentDay={calendarData.currentDay}
                    dataReceivedAt={dataReceivedAt}
                    missedDays={calendarData.missedDays}
                    numDays={calendarData.campaignDays}
                    openedDays={calendarData.openedDays}
                    openedRewards={calendarData.openedRewards}
                    openPackage={openPackage}
                    receivedProducts={receivedProducts}
                    onClose={() => {
                        clearPendingDoor();
                        setCalendarOpen(false);
                    }}
                />
            )}
        </NativeTextTree>
    );
};
