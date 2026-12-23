import {
    CallForHelpFromForumMessageMessageComposer,
    CallForHelpFromForumThreadMessageComposer,
    CallForHelpFromIMMessageComposer,
    CallForHelpFromPhotoMessageComposer,
    CallForHelpMessageComposer
} from '@octane/renderer';
import type { FC } from 'react';
import { ChatEntryPlainText, GoToDesktop, LocalizeText, localizeWithFallback, ReportType, SendMessageComposer } from '../../../api';
import { Button, Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useHelp, useModTools } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldReportSummaryView } from './HandheldHelpReportSteps';

export const ReportSummaryView: FC = () => {
    const { activeReport = null, setActiveReport = null } = useHelp('activeReport', 'setActiveReport');
    const { cfhCategories = [] } = useModTools('cfhCategories');
    const isHandheld = useIsHandheld();

    const submitReport = () => {
        const chats: (string | number)[] = [];

        switch (activeReport.reportType) {
            case ReportType.BULLY:
            case ReportType.EMERGENCY:
            case ReportType.ROOM: {
                const reportedRoomId = activeReport.roomId <= 0 ? activeReport.reportedChats[0].roomId : activeReport.roomId;

                activeReport.reportedChats.forEach((entry) => {
                    chats.push(entry.webId, ChatEntryPlainText(entry));
                });

                SendMessageComposer(
                    new CallForHelpMessageComposer(activeReport.message, activeReport.cfhTopic, activeReport.reportedUserId, reportedRoomId, chats)
                );
                break;
            }
            case ReportType.IM:
                activeReport.reportedChats.forEach((entry) => {
                    chats.push(entry.webId, ChatEntryPlainText(entry));
                });

                SendMessageComposer(new CallForHelpFromIMMessageComposer(activeReport.message, activeReport.cfhTopic, activeReport.reportedUserId, chats));
                break;
            case ReportType.THREAD:
                SendMessageComposer(
                    new CallForHelpFromForumThreadMessageComposer(activeReport.groupId, activeReport.threadId, activeReport.cfhTopic, activeReport.message)
                );
                break;
            case ReportType.MESSAGE:
                SendMessageComposer(
                    new CallForHelpFromForumMessageMessageComposer(
                        activeReport.groupId,
                        activeReport.threadId,
                        activeReport.messageId,
                        activeReport.cfhTopic,
                        activeReport.message
                    )
                );
                break;
            case ReportType.PHOTO:
                SendMessageComposer(
                    new CallForHelpFromPhotoMessageComposer(
                        activeReport.extraData,
                        activeReport.roomId,
                        activeReport.reportedUserId,
                        activeReport.cfhTopic,
                        activeReport.roomObjectId
                    )
                );
                break;
        }

        if (activeReport.leaveRoom) GoToDesktop();

        setActiveReport(null);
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
                    [localizeWithFallback('octane.handheld.help.summary.message', 'In your words'), activeReport.message ?? '']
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
