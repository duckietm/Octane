import { DailyTaskData } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { formatFriendlySeconds, getDailyTaskImageUrl, getDailyTaskRewardIcon, getDailyTaskStyle, localizeWithFallback } from '../../api';
import { LayoutBadgeImageView, LayoutCurrencyIcon, LayoutFurniIconImageView } from '../../common';
import { HandheldPageButton, HandheldProgressBar } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { HandheldHcCard } from './HandheldQuestsView';

export type HandheldDailyTasksTab = 'today' | 'unclaimed';

/** A task of the day: picture, name, what to do and the hint, the progress or "completed", the rewards and Claim. */
const DailyTaskCard: FC<{ task: DailyTaskData; onClaim: (task: DailyTaskData) => void }> = ({ task, onClaim }) => {
    const [claiming, setClaiming] = useState(false);
    const inProgress = task.status === DailyTaskData.STATUS_IN_PROGRESS;
    const claimed = task.status === DailyTaskData.STATUS_CLAIMED;
    const hint = localizeWithFallback(task.hintLocalizationKey, '');
    const description = localizeWithFallback(task.descriptionLocalizationKey, '');

    // A new status from the server ends the wait for the claim, as on the desktop row.
    useEffect(() => setClaiming(false), [task.status]);

    return (
        <div
            className="octane-handheld-page__card octane-handheld-daily__task"
            data-bonus={task.isBonus}
            data-state={claimed ? 'claimed' : inProgress ? 'progress' : 'complete'}
            data-style={getDailyTaskStyle(task.status, task.isBonus)}
            data-testid={`daily-task-${task.taskId}`}
        >
            <div className="octane-handheld-daily__head">
                <img alt="" className="octane-handheld-daily__image" draggable={false} src={getDailyTaskImageUrl(task)} />
                <span className="octane-handheld-daily__text">
                    <span className="octane-handheld-daily__name">{localizeWithFallback(task.nameLocalizationKey, task.taskCode)}</span>
                    {description.length > 0 && <span className="octane-handheld-page__text">{description}</span>}
                </span>
            </div>
            {hint.length > 0 && <div className="octane-handheld-page__note is-tip">{hint}</div>}
            {inProgress ? (
                <span className="octane-handheld-daily__progress">
                    <HandheldProgressBar ratio={task.requiredRepeats > 0 ? task.repeats / task.requiredRepeats : 1} />
                    <span className="octane-handheld-daily__count">{`${task.repeats} / ${task.requiredRepeats}`}</span>
                </span>
            ) : (
                <span className="octane-handheld-daily__done">{localizeWithFallback('dailytasks.task.complete', 'Task completed!')}</span>
            )}
            <div className="octane-handheld-daily__foot">
                <span className="octane-handheld-daily__reward-title">{localizeWithFallback('dailytasks.reward', 'Reward')}</span>
                <span className="octane-handheld-daily__rewards">
                    {task.rewards.map((reward, index) => {
                        const icon = getDailyTaskRewardIcon(reward);

                        return (
                            // biome-ignore lint/suspicious/noArrayIndexKey: a task's rewards carry no id and the same reward can be listed twice
                            <span key={index} className="octane-handheld-daily__reward">
                                {icon?.kind === 'currency' && <LayoutCurrencyIcon type={icon.type} />}
                                {icon?.kind === 'badge' && <LayoutBadgeImageView badgeCode={icon.code} />}
                                {icon?.kind === 'furni' && <LayoutFurniIconImageView productClassId={icon.classId} productType={icon.productType} />}
                                {!icon && <span className="octane-handheld-daily__reward-name">{reward.rewardTypeId}</span>}
                                {reward.amount > 1 && <span className="octane-handheld-daily__amount">{`x${reward.amount}`}</span>}
                            </span>
                        );
                    })}
                </span>
                {!inProgress && (
                    <HandheldPageButton
                        disabled={claimed || claiming}
                        testId={`daily-claim-${task.taskId}`}
                        tone="primary"
                        onClick={() => {
                            setClaiming(true);
                            onClaim(task);
                        }}
                    >
                        {claimed ? localizeWithFallback('dailytasks.claimed', 'Claimed') : localizeWithFallback('dailytasks.claim', 'Claim')}
                    </HandheldPageButton>
                )}
            </div>
        </div>
    );
};

export interface HandheldDailyTasksViewProps {
    /** Seconds until the tasks of the day refresh (the desktop caption's countdown); 0 or less shows none. */
    maxSecondsLeft: number;
    activeTasks: DailyTaskData[];
    unclaimedTasks: DailyTaskData[];
    tab: HandheldDailyTasksTab;
    hasClub: boolean;
    onTab: (tab: HandheldDailyTasksTab) => void;
    onClaim: (task: DailyTaskData) => void;
    onGetHc: () => void;
    onClose: () => void;
}

/**
 * The daily tasks on a phone (HandheldSheetFrame, HandheldLeftovers.css): the tasks of the day as cards with their
 * progress, rewards and a 44 px Claim, the earlier days' unclaimed rewards (the desktop's second window) as a tab, and
 * the HC double-duckets card. DailyTasksView keeps the state, the refresh and the packets.
 */
export const HandheldDailyTasksView: FC<HandheldDailyTasksViewProps> = (props) => {
    const { maxSecondsLeft, activeTasks, unclaimedTasks, tab, hasClub, onTab, onClaim, onGetHc, onClose } = props;
    const showUnclaimed = tab === 'unclaimed' && unclaimedTasks.length > 0;
    const tabs = unclaimedTasks.length
        ? [
              { id: 'today', label: localizeWithFallback('octane.handheld.leftovers.daily_today', 'Today') },
              { id: 'unclaimed', label: localizeWithFallback('dailytasks.unclaimed', 'Unclaimed rewards'), count: unclaimedTasks.length }
          ]
        : [];
    const tasks = showUnclaimed ? unclaimedTasks : activeTasks;

    return (
        <NativeTextTree>
            <HandheldSheetFrame
                activeTab={tabs.length ? (showUnclaimed ? 'unclaimed' : 'today') : null}
                className="octane-handheld-page octane-handheld-daily"
                icon="icon-progression"
                tabs={tabs}
                tabsLabel={localizeWithFallback('dailytasks.title', 'Daily rewards')}
                title={localizeWithFallback('dailytasks.title', 'Daily rewards')}
                onClose={onClose}
                onTab={(id) => onTab(id as HandheldDailyTasksTab)}
            >
                <div className="octane-handheld-page__layout">
                    <div className="octane-handheld-page__list octane-handheld-daily__list" data-testid={showUnclaimed ? 'daily-unclaimed' : 'daily-today'}>
                        {!showUnclaimed && maxSecondsLeft > 0 && (
                            <div className="octane-handheld-daily__refresh" data-testid="daily-refresh">
                                {localizeWithFallback('dailytasks.refreshes', 'Refresh in %time%', ['time'], [formatFriendlySeconds(maxSecondsLeft)])}
                            </div>
                        )}
                        {showUnclaimed && (
                            <div className="octane-handheld-page__note">
                                {localizeWithFallback('dailytasks.unclaimed.tooltip', 'Rewards of earlier days you have not claimed yet')}
                            </div>
                        )}
                        {tasks.length === 0 && (
                            <div className="octane-handheld-page__empty">
                                {localizeWithFallback('dailytasks.no_tasks', 'There are no daily tasks right now.')}
                            </div>
                        )}
                        <div className="octane-handheld-daily__grid">
                            {tasks.map((task) => (
                                <DailyTaskCard key={task.taskId} task={task} onClaim={onClaim} />
                            ))}
                        </div>
                        {!showUnclaimed && <HandheldHcCard hasClub={hasClub} onGetHc={onGetHc} />}
                    </div>
                </div>
            </HandheldSheetFrame>
        </NativeTextTree>
    );
};
