import type { AchievementData } from '@octane/renderer';
import type { CSSProperties, FC } from 'react';
import { AchievementUtilities } from '../../../api';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useAchievements } from '../../../hooks';
import { AchievementBadgeView } from '../AchievementBadgeView';

interface AchievementListItemViewProps {
    achievement: AchievementData | null;
}

export const AchievementListItemView: FC<AchievementListItemViewProps> = (props) => {
    const { achievement = null } = props;
    const { selectedAchievement = null, setSelectedAchievementId = null } = useAchievements('selectedAchievement', 'setSelectedAchievementId');

    if (!achievement) {
        return (
            <NativeTextTree>
                <div
                    className="air-achievement-tile air-achievement-tile--empty"
                    style={
                        {
                            '--air-achievement-tile-background': `url(${AchievementUtilities.getAchievementImageUrl('achievement_inactive')})`
                        } as CSSProperties
                    }
                    aria-hidden="true"
                />
            </NativeTextTree>
        );
    }

    const isSelected = selectedAchievement === achievement;

    return (
        <BaseButton
            type="button"
            className={`air-achievement-tile${isSelected ? ' is-selected' : ''}${achievement.unseen > 0 ? ' is-unseen' : ''}`}
            style={
                {
                    '--air-achievement-tile-background': `url(${AchievementUtilities.getAchievementImageUrl(
                        isSelected ? 'achievement_active' : 'achievement_inactive'
                    )})`
                } as CSSProperties
            }
            onClick={() => setSelectedAchievementId(achievement.achievementId)}
        >
            <AchievementBadgeView achievement={achievement} className="air-achievement-tile-badge" />
        </BaseButton>
    );
};
