import { AddLinkEventTracker, CreateLinkEvent, type ILinkEventTracker, type QuestMessageData, RemoveLinkEventTracker } from '@octane/renderer';
import { type FC, useCallback, useEffect, useState } from 'react';
import { getQuestNavigatorLink, localizeWithFallback } from '../../api';
import { Button, DraggableWindowPosition, Text } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { DraggableWindow } from '../../common/draggable-window';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useQuests, useSeasonalCalendar, useUserDataSnapshot } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { OctaneCard } from '../../layout';
import { HandheldQuestsView } from './HandheldQuestsView';
import { QuestEntryView } from './QuestEntryView';

/**
 * The official Quests window (512x448): one row per campaign with the current quest, plus the HC
 * double-duckets footer. `quests/show|hide|toggle|details` and `questengine/quests` open it.
 */
export const QuestsView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [detailsQuest, setDetailsQuest] = useState<QuestMessageData>(null);
    const {
        quests = [],
        openRequests = 0,
        trackedQuest = null,
        completion = null,
        requestQuests = null,
        acceptQuest = null,
        rejectQuest = null
    } = useQuests('quests', 'openRequests', 'trackedQuest', 'completion', 'requestQuests', 'acceptQuest', 'rejectQuest');
    const { enabled: seasonalCalendarEnabled = false, toggle: toggleSeasonalCalendar = null } = useSeasonalCalendar();

    const { clubLevel } = useUserDataSnapshot();
    const hasClub = clubLevel > 0;
    const isHandheld = useIsHandheld();

    const show = useCallback(() => {
        setIsVisible(true);
        requestQuests?.();
    }, [requestQuests]);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        show();
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        // QuestController: with the seasonal calendar on, the quests button toggles the calendar.
                        if (seasonalCalendarEnabled && toggleSeasonalCalendar) {
                            setIsVisible(false);
                            toggleSeasonalCalendar();
                            return;
                        }

                        setIsVisible((prevValue) => {
                            if (!prevValue) requestQuests?.();

                            return !prevValue;
                        });
                        return;
                    case 'details':
                        setDetailsQuest(trackedQuest);
                        return;
                }
            },
            eventUrlPrefix: 'quests/'
        };

        const engineTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2 || parts[1] !== 'quests') return;

                if (seasonalCalendarEnabled && toggleSeasonalCalendar) {
                    setIsVisible(false);
                    toggleSeasonalCalendar();
                    return;
                }

                show();
            },
            eventUrlPrefix: 'questengine/'
        };

        AddLinkEventTracker(linkTracker);
        AddLinkEventTracker(engineTracker);

        return () => {
            RemoveLinkEventTracker(linkTracker);
            RemoveLinkEventTracker(engineTracker);
        };
    }, [show, requestQuests, trackedQuest, seasonalCalendarEnabled, toggleSeasonalCalendar]);

    useEffect(() => {
        if (openRequests > 0) setIsVisible(true);
    }, [openRequests]);

    useEffect(() => {
        if (!detailsQuest) return;

        const current = quests.find((quest) => quest.id === detailsQuest.id);

        if (!current || current === detailsQuest) return;

        setDetailsQuest(detailsQuest.accepted && !current.accepted ? null : current);
    }, [quests, detailsQuest]);

    useEffect(() => {
        const completedId = completion?.quest.id;

        if (completedId) setDetailsQuest((prevValue) => (prevValue?.id === completedId ? null : prevValue));
    }, [completion]);

    const onAccept = useCallback(
        (quest: QuestMessageData) => {
            acceptQuest?.(quest.id);
            setDetailsQuest(null);
        },
        [acceptQuest]
    );

    const onReject = useCallback(
        (quest: QuestMessageData) => {
            rejectQuest?.(quest.id);
            setDetailsQuest(null);
        },
        [rejectQuest]
    );

    // Phone layout: one sheet in the phone's own look; the details window is a page of it (beside the list on its side).
    if (isHandheld) {
        if (!isVisible && !detailsQuest) return null;

        return (
            <DraggableWindow handheldSheet uniqueKey="quests">
                <HandheldQuestsView
                    hasClub={hasClub}
                    quests={quests}
                    selected={detailsQuest}
                    onAccept={onAccept}
                    onBack={() => {
                        // Opened on a quest alone (quests/details): Back shows the list, as the desktop list would be.
                        if (!isVisible) show();
                        setDetailsQuest(null);
                    }}
                    onClose={() => {
                        setIsVisible(false);
                        setDetailsQuest(null);
                    }}
                    onGetHc={() => CreateLinkEvent('catalog/open/hc_membership')}
                    onOpenLink={CreateLinkEvent}
                    onOpenCatalog={(pageName) => CreateLinkEvent(`catalog/open/${pageName}`)}
                    onReject={onReject}
                    onSelect={setDetailsQuest}
                />
            </DraggableWindow>
        );
    }

    return (
        <NativeTextTree>
            {isVisible && (
                <OctaneCard className="octane-quests" handheldSheet uniqueKey="quests" windowPosition={DraggableWindowPosition.TOP_CENTER} offsetTop={-30}>
                    <OctaneCard.Header headerText={localizeWithFallback('quests.list.caption', 'Quests')} onCloseClick={() => setIsVisible(false)} />
                    <OctaneCard.Content className="octane-quests-content">
                        <div className="octane-quests-list">
                            {quests.map((quest) => (
                                <QuestEntryView
                                    key={`${quest.campaignCode}-${quest.id}`}
                                    quest={quest}
                                    onAccept={onAccept}
                                    onReject={onReject}
                                    onDetails={setDetailsQuest}
                                />
                            ))}
                        </div>
                        <div className="octane-quests-hc-info">
                            <Text className="octane-quests-hc-text">
                                {hasClub
                                    ? localizeWithFallback('hc.has.double_duckets.info', 'You get double duckets as you are an HC member!')
                                    : localizeWithFallback('hc.get.double_duckets.info', 'Get HC membership to gain double duckets!')}
                            </Text>
                            {!hasClub && (
                                <Button variant="success" className="octane-quests-get-hc" onClick={() => CreateLinkEvent('catalog/open/hc_membership')}>
                                    {localizeWithFallback('generic.get_hc', 'Get HC')}
                                </Button>
                            )}
                        </div>
                    </OctaneCard.Content>
                </OctaneCard>
            )}
            {detailsQuest && (
                <OctaneCard className="octane-quest-details" uniqueKey="quest-details" windowPosition={DraggableWindowPosition.CENTER}>
                    <OctaneCard.Header
                        headerText={localizeWithFallback('quests.details.caption', 'Quest details')}
                        onCloseClick={() => setDetailsQuest(null)}
                    />
                    <OctaneCard.Content className="octane-quest-details-content">
                        <QuestEntryView quest={detailsQuest} showHint onAccept={onAccept} onReject={onReject} />
                        {detailsQuest.catalogPageName && detailsQuest.catalogPageName.length > 0 && (
                            <BaseButton className="octane-quest-link" onClick={() => CreateLinkEvent(`catalog/open/${detailsQuest.catalogPageName}`)}>
                                {localizeWithFallback('quests.list.opencatalog', 'Open the catalogue')}
                            </BaseButton>
                        )}
                        {getQuestNavigatorLink(detailsQuest) && (
                            <BaseButton className="octane-quest-link" onClick={() => CreateLinkEvent(getQuestNavigatorLink(detailsQuest))}>
                                {localizeWithFallback('quests.list.opennavigator', 'Search for rooms')}
                            </BaseButton>
                        )}
                    </OctaneCard.Content>
                </OctaneCard>
            )}
        </NativeTextTree>
    );
};
