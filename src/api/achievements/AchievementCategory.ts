import type { AchievementData } from '@octane/renderer';
import { AchievementUtilities } from './AchievementUtilities';
import type { IAchievementCategory } from './IAchievementCategory';

export class AchievementCategory implements IAchievementCategory {
    private _code: string;
    private _achievements: AchievementData[];

    constructor(code: string) {
        this._code = code;
        this._achievements = [];
    }

    public getProgress(): number {
        return AchievementUtilities.getAchievementCategoryProgress(this);
    }

    public getMaxProgress(): number {
        return AchievementUtilities.getAchievementCategoryMaxProgress(this);
    }

    public get code(): string {
        return this._code;
    }

    public get achievements(): AchievementData[] {
        return this._achievements;
    }

    public set achievements(achievements: AchievementData[]) {
        this._achievements = achievements;
    }
}
