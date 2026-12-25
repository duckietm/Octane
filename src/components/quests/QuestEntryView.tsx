import type { QuestMessageData } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import {
    formatFriendlySeconds,
    formatQuestWaitTime,
    getActivityPointIconType,
    getCampaignCounterStyle,
    getCampaignImageUrl,
    getCampaignName,
    getQuestDescription,
    getQuestHint,
    getQuestImageUrl,
    getQuestName,
    getQuestWaitSecondsLeft,
    isQuestRewardVisible,
    localizeWithFallback,
    NEXT_QUEST_TIMER_REFRESH_MS
} from '../../api';
import { Button, LayoutCurrencyIcon, Text } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { HtmlContent } from '../../common/HtmlContent';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

interface QuestEntryViewProps {
    quest: QuestMessageData;
    showHint?: boolean;
    onAccept: (quest: QuestMessageData) => void;
    onReject: (quest: QuestMessageData) => void;
    onDetails?: (quest: QuestMessageData) => void;
}

/**
 * One row of the official quests list: the Campaign block (103x114) followed by the Quest block
 * (362x114), or the CampaignCompleted block once every quest of the campaign is done.
 */
export const QuestEntryView: FC<QuestEntryViewProps> = (props) => {
    const { quest, showHint = false, onAccept = null, onReject = null, onDetails = null } = props;

    const completedCampaign = quest.completedCampaign;
    const accepted = quest.accepted;
    const [now, setNow] = useState(() => Date.now());
    const waitSeconds = getQuestWaitSecondsLeft(quest, now);
    const waiting = waitSeconds > 0;
    const counterStyle = getCampaignCounterStyle(quest.completedQuestsInCampaign, completedCampaign);
    const description = getQuestDescription(quest);
    const hint = showHint ? getQuestHint(quest) : '';

    // QuestsList.update(): the delay is redrawn every second; at zero the row turns into the quest.
    useEffect(() => {
        if (!waiting) return;

        const interval = window.setInterval(() => setNow(Date.now()), NEXT_QUEST_TIMER_REFRESH_MS);

        return () => window.clearInterval(interval);
    }, [waiting]);

    return (
        <NativeTextTree>
            <div className="octane-quest-entry" data-accepted={accepted} data-completed={completedCampaign}>
                <div className="octane-quest-campaign">
                    <div className="octane-quest-campaign-header">{getCampaignName(quest.campaignCode)}</div>
                    <img className="octane-quest-campaign-image" src={getCampaignImageUrl(quest.campaignCode)} alt="" draggable={false} />
                    <div className={`octane-quest-campaign-counter octane-quest-campaign-counter-${counterStyle}`}>
                        {quest.completedQuestsInCampaign}/{quest.questCountInCampaign}
                    </div>
                </div>
                {completedCampaign && (
                    <div className="octane-quest-block octane-quest-block-completed">
                        <Text className="octane-quest-completed-text">
                            {localizeWithFallback('quests.list.completed', 'You have completed all the quests of this campaign!')}
                        </Text>
                        <div className="octane-quest-completed-image" />
                    </div>
                )}
                {!completedCampaign && (
                    <div className="octane-quest-block">
                        <div className="octane-quest-block-header">
                            <span className="octane-quest-block-title">
                                {waiting ? localizeWithFallback('quests.list.questdelayed', 'Next quest') : getQuestName(quest)}
                            </span>
                            {quest.isSeasonal && quest.secondsLeft > 0 && (
                                <span className="octane-quest-block-timeleft">{formatFriendlySeconds(quest.secondsLeft)}</span>
                            )}
                        </div>
                        <img className="octane-quest-block-image" src={getQuestImageUrl(quest, waiting)} alt="" draggable={false} />
                        <div className="octane-quest-block-body">
                            {waiting && (
                                <>
                                    <Text className="octane-quest-delay-desc">
                                        {localizeWithFallback('quests.list.nextquestavailable', 'The next quest will be available in')}
                                    </Text>
                                    <Text bold className="octane-quest-delay">
                                        {formatQuestWaitTime(waitSeconds)}
                                    </Text>
                                </>
                            )}
                            {!waiting && <Text className="octane-quest-desc">{description}</Text>}
                            {!waiting && hint.length > 0 && <HtmlContent html={hint} policy="text" render={<Text className="octane-quest-hint" />} />}
                            {isQuestRewardVisible(quest.activityPointType, quest.rewardCurrencyAmount) && !waiting && (
                                <div className="octane-quest-reward">
                                    <span>{localizeWithFallback('quests.list.rewardcaption', 'Reward:')}</span>
                                    <span className="font-bold">{quest.rewardCurrencyAmount}</span>
                                    <LayoutCurrencyIcon type={getActivityPointIconType(quest.activityPointType)} />
                                </div>
                            )}
                        </div>
                        <div className="octane-quest-block-actions">
                            {!accepted && !waiting && (
                                <Button variant="secondary" className="octane-quest-accept" onClick={() => onAccept?.(quest)}>
                                    {localizeWithFallback('quests.list.accept', 'Accept quest')}
                                </Button>
                            )}
                            {accepted && (
                                <BaseButton className="octane-quest-link" onClick={() => onReject?.(quest)}>
                                    {localizeWithFallback('quests.list.reject', 'Cancel quest')}
                                </BaseButton>
                            )}
                            {onDetails && !showHint && (
                                <BaseButton className="octane-quest-link" onClick={() => onDetails(quest)}>
                                    {localizeWithFallback('quests.tracker.moreinfo', 'More info')}
                                </BaseButton>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </NativeTextTree>
    );
};
