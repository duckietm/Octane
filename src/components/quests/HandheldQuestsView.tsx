import type { QuestMessageData } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import {
    formatFriendlySeconds,
    formatQuestWaitTime,
    getActivityPointIconType,
    getCampaignImageUrl,
    getCampaignName,
    getQuestDescription,
    getQuestHint,
    getQuestImageUrl,
    getQuestName,
    getQuestNavigatorLink,
    getQuestWaitSecondsLeft,
    isQuestRewardVisible,
    localizeWithFallback,
    NEXT_QUEST_TIMER_REFRESH_MS
} from '../../api';
import { LayoutCurrencyIcon } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { HtmlContent } from '../../common/HtmlContent';
import { HandheldActionBar, HandheldBackButton, HandheldChevron, HandheldPageButton, HandheldProgressBar } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useHandheldLayout } from '../../hooks/handheld/useHandheldLayout';

/** The seconds a delayed quest still waits, redrawn every second while it waits (as the desktop row does). */
const useWaitSeconds = (quest: QuestMessageData): number => {
    const [now, setNow] = useState(() => Date.now());
    const waitSeconds = getQuestWaitSecondsLeft(quest, now);
    const waiting = waitSeconds > 0;

    useEffect(() => {
        if (!waiting) return;

        const interval = window.setInterval(() => setNow(Date.now()), NEXT_QUEST_TIMER_REFRESH_MS);

        return () => window.clearInterval(interval);
    }, [waiting]);

    return waitSeconds;
};

const questState = (quest: QuestMessageData, waiting: boolean) =>
    quest.completedCampaign ? 'completed' : waiting ? 'waiting' : quest.accepted ? 'accepted' : 'open';

const Reward: FC<{ quest: QuestMessageData }> = ({ quest }) =>
    isQuestRewardVisible(quest.activityPointType, quest.rewardCurrencyAmount) ? (
        <span className="octane-handheld-quests__reward">
            <span>{localizeWithFallback('quests.list.rewardcaption', 'Reward:')}</span>
            <strong>{quest.rewardCurrencyAmount}</strong>
            <LayoutCurrencyIcon type={getActivityPointIconType(quest.activityPointType)} />
        </span>
    ) : null;

const CampaignProgress: FC<{ quest: QuestMessageData }> = ({ quest }) => (
    <span className="octane-handheld-quests__progress">
        <HandheldProgressBar ratio={quest.questCountInCampaign > 0 ? quest.completedQuestsInCampaign / quest.questCountInCampaign : 0} />
        <span className="octane-handheld-quests__count">{`${quest.completedQuestsInCampaign}/${quest.questCountInCampaign}`}</span>
    </span>
);

interface QuestCardProps {
    quest: QuestMessageData;
    active: boolean;
    onOpen: (quest: QuestMessageData) => void;
    onAccept: (quest: QuestMessageData) => void;
    onReject: (quest: QuestMessageData) => void;
}

/** A campaign in the list: its picture, the quest it is on, how far the campaign is, the reward and accept / cancel. */
const QuestCard: FC<QuestCardProps> = ({ quest, active, onOpen, onAccept, onReject }) => {
    const waitSeconds = useWaitSeconds(quest);
    const waiting = waitSeconds > 0;
    const state = questState(quest, waiting);
    const line = quest.completedCampaign
        ? localizeWithFallback('quests.list.completed', 'You have completed all the quests of this campaign!')
        : waiting
          ? `${localizeWithFallback('quests.list.questdelayed', 'Next quest')}: ${formatQuestWaitTime(waitSeconds)}`
          : getQuestName(quest);

    return (
        <div className="octane-handheld-quests__card" data-active={active} data-state={state} data-testid={`quest-card-${quest.id}`}>
            <BaseButton className="octane-handheld-quests__open" type="button" onClick={() => onOpen(quest)}>
                <span className="octane-handheld-quests__picture">
                    <img alt="" draggable={false} src={getCampaignImageUrl(quest.campaignCode)} />
                </span>
                <span className="octane-handheld-quests__text">
                    <span className="octane-handheld-quests__campaign">{getCampaignName(quest.campaignCode)}</span>
                    <span className="octane-handheld-quests__line">{line}</span>
                    <CampaignProgress quest={quest} />
                </span>
                <HandheldChevron />
            </BaseButton>
            {!quest.completedCampaign && (
                <div className="octane-handheld-quests__foot">
                    <Reward quest={quest} />
                    {quest.isSeasonal && quest.secondsLeft > 0 && (
                        <span className="octane-handheld-quests__chip">{formatFriendlySeconds(quest.secondsLeft)}</span>
                    )}
                    {quest.accepted && !waiting && (
                        <span className="octane-handheld-quests__chip is-accepted">
                            {localizeWithFallback('octane.handheld.leftovers.quest_active', 'Active')}
                        </span>
                    )}
                    <span className="octane-handheld-page__spacer" />
                    {!quest.accepted && !waiting && (
                        <HandheldPageButton testId={`quest-accept-${quest.id}`} tone="primary" onClick={() => onAccept(quest)}>
                            {localizeWithFallback('quests.list.accept', 'Accept quest')}
                        </HandheldPageButton>
                    )}
                    {quest.accepted && (
                        <HandheldPageButton testId={`quest-reject-${quest.id}`} tone="quiet" onClick={() => onReject(quest)}>
                            {localizeWithFallback('quests.list.reject', 'Cancel quest')}
                        </HandheldPageButton>
                    )}
                </div>
            )}
        </div>
    );
};

interface QuestPageProps {
    quest: QuestMessageData;
    onBack: (() => void) | null;
    onAccept: (quest: QuestMessageData) => void;
    onReject: (quest: QuestMessageData) => void;
    onOpenCatalog: (pageName: string) => void;
    onOpenLink: (link: string) => void;
}

/** A quest as a page: the campaign, the quest's picture, text, hint and reward, and its actions in the bottom bar. */
const QuestPage: FC<QuestPageProps> = ({ quest, onBack, onAccept, onReject, onOpenCatalog, onOpenLink }) => {
    const waitSeconds = useWaitSeconds(quest);
    const waiting = waitSeconds > 0;
    const hint = waiting ? '' : getQuestHint(quest);
    const description = getQuestDescription(quest);
    const hasCatalog = !!quest.catalogPageName && quest.catalogPageName.length > 0;
    const navigatorLink = getQuestNavigatorLink(quest);
    const showActions = !quest.completedCampaign && ((!quest.accepted && !waiting) || quest.accepted || hasCatalog || !!navigatorLink);

    return (
        <div className="octane-handheld-page__detail" data-quest={quest.id} data-testid="quest-page">
            <div className="octane-handheld-page__scroll">
                {onBack && <HandheldBackButton onClick={onBack} />}
                <div className="octane-handheld-quests__hero" data-state={questState(quest, waiting)}>
                    <span className="octane-handheld-quests__picture is-large">
                        <img alt="" draggable={false} src={getCampaignImageUrl(quest.campaignCode)} />
                    </span>
                    <span className="octane-handheld-quests__text">
                        <span className="octane-handheld-page__title">{getCampaignName(quest.campaignCode)}</span>
                        <CampaignProgress quest={quest} />
                    </span>
                </div>
                {quest.completedCampaign ? (
                    <div className="octane-handheld-page__card octane-handheld-quests__done">
                        {localizeWithFallback('quests.list.completed', 'You have completed all the quests of this campaign!')}
                    </div>
                ) : (
                    <div className="octane-handheld-page__card octane-handheld-quests__quest">
                        <div className="octane-handheld-quests__quest-head">
                            <img alt="" className="octane-handheld-quests__quest-image" draggable={false} src={getQuestImageUrl(quest, waiting)} />
                            <span className="octane-handheld-quests__text">
                                <span className="octane-handheld-quests__quest-name">
                                    {waiting ? localizeWithFallback('quests.list.questdelayed', 'Next quest') : getQuestName(quest)}
                                </span>
                                {quest.isSeasonal && quest.secondsLeft > 0 && (
                                    <span className="octane-handheld-quests__chip">{formatFriendlySeconds(quest.secondsLeft)}</span>
                                )}
                            </span>
                        </div>
                        {waiting ? (
                            <div className="octane-handheld-quests__wait">
                                <span>{localizeWithFallback('quests.list.nextquestavailable', 'The next quest will be available in')}</span>
                                <strong>{formatQuestWaitTime(waitSeconds)}</strong>
                            </div>
                        ) : (
                            <>
                                {description.length > 0 && <div className="octane-handheld-page__text">{description}</div>}
                                {quest.accepted && quest.totalSteps > 1 && (
                                    <span className="octane-handheld-quests__progress">
                                        <HandheldProgressBar ratio={quest.completedSteps / quest.totalSteps} />
                                        <span className="octane-handheld-quests__count">{`${quest.completedSteps}/${quest.totalSteps}`}</span>
                                    </span>
                                )}
                                <Reward quest={quest} />
                            </>
                        )}
                    </div>
                )}
                {hint.length > 0 && !quest.completedCampaign && (
                    <div className="octane-handheld-page__note is-tip">
                        {/* The hints carry small HTML (links, line breaks), as on the desktop. */}
                        <HtmlContent html={hint} policy="text" />
                    </div>
                )}
            </div>
            {showActions && (
                <HandheldActionBar>
                    {hasCatalog && (
                        <HandheldPageButton testId="quest-catalog" onClick={() => onOpenCatalog(quest.catalogPageName)}>
                            {localizeWithFallback('quests.list.opencatalog', 'Open the catalogue')}
                        </HandheldPageButton>
                    )}
                    {navigatorLink && (
                        <HandheldPageButton testId="quest-navigator" onClick={() => onOpenLink(navigatorLink)}>
                            {localizeWithFallback('quests.list.opennavigator', 'Search for rooms')}
                        </HandheldPageButton>
                    )}
                    {quest.accepted && (
                        <HandheldPageButton testId="quest-page-reject" tone="danger" onClick={() => onReject(quest)}>
                            {localizeWithFallback('quests.list.reject', 'Cancel quest')}
                        </HandheldPageButton>
                    )}
                    {!quest.accepted && !waiting && (
                        <HandheldPageButton testId="quest-page-accept" tone="primary" onClick={() => onAccept(quest)}>
                            {localizeWithFallback('quests.list.accept', 'Accept quest')}
                        </HandheldPageButton>
                    )}
                </HandheldActionBar>
            )}
        </div>
    );
};

/** The HC double-duckets line under the quests and the daily tasks, with the way to HC for a player without it. */
export const HandheldHcCard: FC<{ hasClub: boolean; onGetHc: () => void }> = ({ hasClub, onGetHc }) => (
    <div className="octane-handheld-page__card octane-handheld-quests__hc" data-testid="quests-hc">
        <span className="octane-handheld-page__text">
            {hasClub
                ? localizeWithFallback('hc.has.double_duckets.info', 'You get double duckets as you are an HC member!')
                : localizeWithFallback('hc.get.double_duckets.info', 'Get HC membership to gain double duckets!')}
        </span>
        {!hasClub && (
            <HandheldPageButton testId="quests-get-hc" tone="primary" onClick={onGetHc}>
                {localizeWithFallback('generic.get_hc', 'Get HC')}
            </HandheldPageButton>
        )}
    </div>
);

export interface HandheldQuestsViewProps {
    quests: QuestMessageData[];
    /** The quest open as a page (the desktop's details window), or null for the list. */
    selected: QuestMessageData | null;
    hasClub: boolean;
    onSelect: (quest: QuestMessageData) => void;
    onBack: () => void;
    onAccept: (quest: QuestMessageData) => void;
    onReject: (quest: QuestMessageData) => void;
    onOpenCatalog: (pageName: string) => void;
    onOpenLink: (link: string) => void;
    onGetHc: () => void;
    onClose: () => void;
}

/**
 * The quests on a phone, in the phone's own look (HandheldSheetFrame, HandheldLeftovers.css) instead of the 512 px AIR
 * window: one card per campaign with its picture, the quest it is on, the campaign's progress, the reward and accept /
 * cancel. A card opens its quest as a page with Back (upright) or beside the list (on its side, where the quest the
 * player is on is open from the start). QuestsView keeps the state, links and packets.
 */
export const HandheldQuestsView: FC<HandheldQuestsViewProps> = (props) => {
    const { quests, selected, hasClub, onSelect, onBack, onAccept, onReject, onOpenCatalog, onOpenLink, onGetHc, onClose } = props;
    const { orientation } = useHandheldLayout();
    const sideBySide = orientation === 'landscape';
    const fallback = sideBySide ? (quests.find((quest) => quest.accepted && !quest.completedCampaign) ?? quests[0] ?? null) : null;
    const shown = selected ?? fallback;
    const showList = sideBySide || !shown;

    return (
        <NativeTextTree>
            <HandheldSheetFrame
                className="octane-handheld-page octane-handheld-quests"
                icon="icon-progression"
                title={localizeWithFallback('quests.list.caption', 'Quests')}
                onClose={onClose}
            >
                <div className="octane-handheld-page__layout" data-page={showList ? 'list' : 'detail'}>
                    {showList && (
                        <div className="octane-handheld-page__list" data-testid="quests-list">
                            {quests.length === 0 && (
                                <div className="octane-handheld-page__empty">
                                    {localizeWithFallback('octane.handheld.leftovers.no_quests', 'No quests right now.')}
                                </div>
                            )}
                            {quests.map((quest) => (
                                <QuestCard
                                    key={`${quest.campaignCode}-${quest.id}`}
                                    active={sideBySide && shown?.id === quest.id}
                                    quest={quest}
                                    onAccept={onAccept}
                                    onOpen={onSelect}
                                    onReject={onReject}
                                />
                            ))}
                            <HandheldHcCard hasClub={hasClub} onGetHc={onGetHc} />
                        </div>
                    )}
                    {shown && (
                        <QuestPage
                            key={shown.id}
                            quest={shown}
                            onAccept={onAccept}
                            onBack={sideBySide ? null : onBack}
                            onOpenCatalog={onOpenCatalog}
                            onOpenLink={onOpenLink}
                            onReject={onReject}
                        />
                    )}
                </div>
            </HandheldSheetFrame>
        </NativeTextTree>
    );
};
