import type { AchievementResolutionData } from '@octane/renderer';
import type { FC } from 'react';
import { LocalizeBadgeDescription, LocalizeBadgeName, localizeWithFallback } from '../../../../api';
import { LayoutBadgeImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { HandheldProgressBar } from '../../../../common/handheld/HandheldPageParts';
import { ToggleButton } from '../../../../common/ToggleButton';

/** Habbo's state of an achievement that may still be picked. */
const STATE_SELECTABLE = 0;

const TimeLeft: FC<{ timeLeft: string }> = ({ timeLeft }) => (
    <p className="octane-handheld-resolution__time">
        {localizeWithFallback('resolution.progress.time.left', 'Time left:')} {timeLeft}
    </p>
);

/** A resolution kept: a centred card with the badge, the desktop's texts and one way out. */
export const HandheldResolutionCompletedView: FC<{ badgeCode: string; onClose: () => void }> = ({ badgeCode, onClose }) => {
    const description = localizeWithFallback('resolution.completed.description', '');

    return (
        <HandheldCenterCard
            actions={
                <BaseButton className="octane-handheld-rx__button is-primary" onClick={onClose}>
                    {localizeWithFallback('resolution.completed.close', 'Close window')}
                </BaseButton>
            }
            className="octane-handheld-resolution"
            testId="handheld-resolution-completed"
            title={localizeWithFallback('resolution.completed.title', 'New Year resolution')}
            onClose={onClose}
        >
            <div className="octane-handheld-resolution__hero is-centred">
                <div className="octane-handheld-resolution__badge is-large">
                    <LayoutBadgeImageView badgeCode={badgeCode} />
                </div>
                <h4 className="octane-handheld-resolution__title">{localizeWithFallback('resolution.completed.header', 'Yay, you made it!')}</h4>
            </div>
            {!!description && <p className="octane-handheld-resolution__text is-centred">{description}</p>}
        </HandheldCenterCard>
    );
};

interface HandheldResolutionProgressViewProps {
    badgeCode: string;
    progress: number;
    total: number;
    timeLeft: string;
    onReset: () => void;
    onClose: () => void;
}

/** A resolution under way: the badge and its texts, the progress as a bar, the time left, re-select and close. */
export const HandheldResolutionProgressView: FC<HandheldResolutionProgressViewProps> = ({ badgeCode, progress, total, timeLeft, onReset, onClose }) => {
    const progressText = localizeWithFallback(
        'resolution.progress.progress',
        `Your progress ${progress}/${total}`,
        ['progress', 'total'],
        [progress.toString(), total.toString()]
    );

    return (
        <HandheldCenterCard
            actions={
                <>
                    <BaseButton className="octane-handheld-rx__button" onClick={onReset}>
                        {localizeWithFallback('resolution.progress.reset', 'Re-select achievement')}
                    </BaseButton>
                    <BaseButton className="octane-handheld-rx__button is-primary" onClick={onClose}>
                        {localizeWithFallback('generic.close', 'Close')}
                    </BaseButton>
                </>
            }
            className="octane-handheld-resolution is-stacked"
            testId="handheld-resolution-progress"
            title={localizeWithFallback('resolution.progress.title', 'New Year resolution')}
            onClose={onClose}
        >
            <div className="octane-handheld-resolution__hero">
                <div className="octane-handheld-resolution__badge">
                    <LayoutBadgeImageView badgeCode={badgeCode} />
                </div>
                <div className="octane-handheld-resolution__hero-text">
                    <h4 className="octane-handheld-resolution__name">{LocalizeBadgeName(badgeCode)}</h4>
                    <p className="octane-handheld-resolution__text">{LocalizeBadgeDescription(badgeCode)}</p>
                </div>
            </div>
            <div className="octane-handheld-resolution__progress">
                <HandheldProgressBar label={progressText} ratio={total > 0 ? progress / total : 0} />
                <span className="octane-handheld-resolution__progress-text">{progressText}</span>
            </div>
            <TimeLeft timeLeft={timeLeft} />
        </HandheldCenterCard>
    );
};

interface HandheldResolutionPickerViewProps {
    achievements: readonly AchievementResolutionData[];
    selectedId: number;
    timeLeft: string;
    canPick: boolean;
    onSelect: (achievementId: number) => void;
    onPick: () => void;
    onClose: () => void;
}

/**
 * The New Year resolution picker on a phone: a centred card with the badges as a grid of 56 px tiles (the chosen one
 * framed, the ones that cannot be picked faded), the chosen achievement's levels under it and the time left, then
 * "maybe later" and "make the resolution". AchievementResolutionView keeps the choice, asks to confirm and sends it.
 */
export const HandheldResolutionPickerView: FC<HandheldResolutionPickerViewProps> = (props) => {
    const { achievements, selectedId, timeLeft, canPick, onSelect, onPick, onClose } = props;
    const selected = achievements.find((achievement) => achievement.achievementId === selectedId) ?? null;
    const title = localizeWithFallback('resolution.title', 'Set yourself a New Year resolution!');

    return (
        <HandheldCenterCard
            actions={
                <>
                    <BaseButton className="octane-handheld-rx__button" onClick={onClose}>
                        {localizeWithFallback('resolution.button.cancel', 'No thanks, maybe later!')}
                    </BaseButton>
                    <BaseButton className="octane-handheld-rx__button is-primary" disabled={!canPick} onClick={onPick}>
                        {localizeWithFallback('resolution.button.ok', 'Make the resolution!')}
                    </BaseButton>
                </>
            }
            className="octane-handheld-resolution is-stacked is-picker"
            testId="handheld-resolution-picker"
            title={title}
            onClose={onClose}
        >
            <p className="octane-handheld-resolution__text">
                {localizeWithFallback('resolution.header', 'Pick an achievement and see what level you need to reach.')}
            </p>
            <fieldset aria-label={title} className="octane-handheld-resolution__grid min-w-auto">
                {achievements.map((achievement) => (
                    <ToggleButton
                        key={achievement.achievementId}
                        aria-label={LocalizeBadgeName(achievement.badgeId)}
                        className="octane-handheld-resolution__tile"
                        data-locked={achievement.state === STATE_SELECTABLE ? undefined : ''}
                        pressed={achievement.achievementId === selectedId}
                        onClick={() => onSelect(achievement.achievementId)}
                    >
                        <LayoutBadgeImageView badgeCode={achievement.badgeId} />
                    </ToggleButton>
                ))}
            </fieldset>
            {selected && (
                <div className="octane-handheld-resolution__detail" data-testid="handheld-resolution-detail">
                    <h4 className="octane-handheld-resolution__name">{LocalizeBadgeName(selected.badgeId)}</h4>
                    <p className="octane-handheld-resolution__text">{LocalizeBadgeDescription(selected.badgeId)}</p>
                    <p className="octane-handheld-resolution__text">
                        {localizeWithFallback('resolution.achievement.level', 'Your current level')}:{' '}
                        {localizeWithFallback('resolution.achievement.level.value', `Level ${selected.level}`, ['level'], [selected.level.toString()])}
                    </p>
                    {selected.state === STATE_SELECTABLE ? (
                        <p className="octane-handheld-resolution__text is-target">
                            {localizeWithFallback('resolution.achievement.target', 'Target level')}:{' '}
                            {localizeWithFallback(
                                'resolution.achievement.target.value',
                                `Level ${selected.requiredLevel}`,
                                ['level'],
                                [selected.requiredLevel.toString()]
                            )}
                        </p>
                    ) : (
                        <p className="octane-handheld-resolution__text is-disabled">{localizeWithFallback(`resolution.disabled.${selected.state}`, '')}</p>
                    )}
                </div>
            )}
            <TimeLeft timeLeft={timeLeft} />
        </HandheldCenterCard>
    );
};
