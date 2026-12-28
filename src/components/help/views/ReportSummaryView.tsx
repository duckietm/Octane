import {
    CallForHelpFromForumMessageMessageComposer,
    CallForHelpFromForumThreadMessageComposer,
    CallForHelpFromIMMessageComposer,
    CallForHelpFromPhotoMessageComposer,
    CallForHelpMessageComposer,
    GetSessionDataManager
} from '@octane/renderer';
import type { FC } from 'react';
import { ChatEntryPlainText, CreateLinkEvent, GoToDesktop, LocalizeText, localizeWithFallback, ReportType, reporterContactFields } from '../../../api';
import { Button, Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useHelp, useModTools } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldReportSummaryView } from './HandheldHelpReportSteps';

/** The official self-harm topic: someone who needs help is reported, not put on ignore. */
const TOPIC_SELF_HARM = 21;

/** AIR ignores the reported player as soon as the report is sent. */
const ignoreReportedUser = (userId: number, topicId: number) => {
    const session = GetSessionDataManager();

    if (!(userId > 0) || topicId === TOPIC_SELF_HARM || userId === session.userId || session.isUserIgnored(userId)) return;

    session.ignoreUser(userId);
};

export const ReportSummaryView: FC = () => {
    const { activeReport = null, setActiveReport = null, sendReport = null } = useHelp('activeReport', 'setActiveReport', 'sendReport');
    const { cfhCategories = [] } = useModTools('cfhCategories');
    const isHandheld = useIsHandheld();

    const submitReport = () => {
        const chats: (string | number)[] = [];
        const contact = reporterContactFields(activeReport.reporter, cfhCategories[activeReport.cfhCategory]?.name);

        switch (activeReport.reportType) {
            case ReportType.BULLY:
            case ReportType.EMERGENCY:
            case ReportType.ROOM: {
                const reportedRoomId = activeReport.roomId > 0 ? activeReport.roomId : (activeReport.reportedChats[0]?.roomId ?? -1);

                activeReport.reportedChats.forEach((entry) => {
                    chats.push(entry.webId, ChatEntryPlainText(entry));
                });

                sendReport(
                    new CallForHelpMessageComposer(activeReport.message, activeReport.cfhTopic, activeReport.reportedUserId, reportedRoomId, chats, ...contact)
                );
                break;
            }
            case ReportType.IM:
                activeReport.reportedChats.forEach((entry) => {
                    chats.push(entry.webId, ChatEntryPlainText(entry));
                });

                sendReport(new CallForHelpFromIMMessageComposer(activeReport.message, activeReport.cfhTopic, activeReport.reportedUserId, chats, ...contact));
                break;
            case ReportType.THREAD:
                sendReport(
                    new CallForHelpFromForumThreadMessageComposer(
                        activeReport.groupId,
                        activeReport.threadId,
                        activeReport.cfhTopic,
                        activeReport.message,
                        ...contact
                    )
                );
                break;
            case ReportType.MESSAGE:
                sendReport(
                    new CallForHelpFromForumMessageMessageComposer(
                        activeReport.groupId,
                        activeReport.threadId,
                        activeReport.messageId,
                        activeReport.cfhTopic,
                        activeReport.message,
                        ...contact
                    )
                );
                break;
            case ReportType.PHOTO:
                sendReport(
                    new CallForHelpFromPhotoMessageComposer(
                        activeReport.extraData,
                        activeReport.roomId,
                        activeReport.reportedUserId,
                        activeReport.cfhTopic,
                        activeReport.roomObjectId,
                        ...contact
                    )
                );
                break;
        }

        ignoreReportedUser(activeReport.reportedUserId, activeReport.cfhTopic);

        if (activeReport.leaveRoom) GoToDesktop();

        setActiveReport(null);
        CreateLinkEvent('help/hide');
    };

    if (isHandheld) {
        const category = cfhCategories[activeReport.cfhCategory];
        const reported = activeReport.reportedChats?.[0]?.name ?? '';
        const chats = activeReport.reportedChats?.length ?? 0;

        return (
            <HandheldReportSummaryView
                lines={[
                    [localizeWithFallback('octane.handheld.help.summary.user', 'Who'), reported],
                    [localizeWithFallback('octane.handheld.help.summary.room', 'Room'), activeReport.roomName ?? ''],
                    [
                        localizeWithFallback('octane.handheld.help.summary.messages', 'Messages'),
                        chats > 0 ? localizeWithFallback('octane.handheld.help.summary.messages.count', '%count% picked', ['count'], [String(chats)]) : ''
                    ],
                    [
                        localizeWithFallback('octane.handheld.help.summary.topic', 'Topic'),
                        activeReport.cfhTopic >= 0
                            ? [category ? LocalizeText(`help.cfh.reason.${category.name}`) : '', LocalizeText(`help.cfh.topic.${activeReport.cfhTopic}`)]
                                  .filter(Boolean)
                                  .join(' · ')
                            : ''
                    ],
                    [localizeWithFallback('octane.handheld.help.summary.message', 'In your words'), activeReport.message ?? ''],
                    [
                        localizeWithFallback('octane.handheld.help.summary.reporter', 'Your details'),
                        reporterContactFields(activeReport.reporter, category?.name).join(' · ')
                    ]
                ]}
                onSubmit={submitReport}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1">
                <Text fontSize={4}>{LocalizeText('help.cfh.button.send')}</Text>
                <Text>{LocalizeText('help.main.summary')}</Text>
            </div>
            <Button variant="danger" onClick={submitReport}>
                {LocalizeText('guide.help.request.emergency.submit.button')}
            </Button>
        </NativeTextTree>
    );
};
