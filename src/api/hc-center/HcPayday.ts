import type { ScrKickbackData } from '@octane/renderer';

export interface HcPaydayFigures {
    /** What the payday pays: the monthly part (whole credits) and the streak bonus. */
    reward: number;
    /** The same before rounding, cut to two decimals. */
    exact: string;
    /** The kickback as whole percents. */
    percent: string;
}

/** ClubSpecialInfoBubbleView / ClubCenterView.dataReceived: the figures of the payday, null until the server sent them. */
export const getHcPaydayFigures = (data: ScrKickbackData | null | undefined): HcPaydayFigures | null => {
    if (!data) return null;

    const reward = Math.trunc(data.creditRewardForStreakBonus + data.creditRewardForMonthlySpent);
    const hundredths = Number(((data.kickbackPercentage * data.totalCreditsSpent + data.creditRewardForStreakBonus) * 100).toFixed(4));

    return {
        reward,
        exact: String(Math.trunc(hundredths) / 100),
        percent: String(Math.round(data.kickbackPercentage * 100))
    };
};
