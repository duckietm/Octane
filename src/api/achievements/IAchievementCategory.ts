import type { AchievementData } from '@octane/renderer';

export interface IAchievementCategory {
    code: string;
    achievements: AchievementData[];
}
