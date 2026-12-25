import { LocalizeText } from './LocalizeText';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

export const FriendlyTime = {
    format(seconds: number, key: string = '', threshold: number = 3): string {
        if (seconds > threshold * YEAR) return FriendlyTime.getLocalization(`friendlytime.years${key}`, Math.round(seconds / YEAR));

        if (seconds > threshold * MONTH) return FriendlyTime.getLocalization(`friendlytime.months${key}`, Math.round(seconds / MONTH));

        if (seconds > threshold * DAY) return FriendlyTime.getLocalization(`friendlytime.days${key}`, Math.round(seconds / DAY));

        if (seconds > threshold * HOUR) return FriendlyTime.getLocalization(`friendlytime.hours${key}`, Math.round(seconds / HOUR));

        if (seconds > threshold * MINUTE) return FriendlyTime.getLocalization(`friendlytime.minutes${key}`, Math.round(seconds / MINUTE));

        return FriendlyTime.getLocalization(`friendlytime.seconds${key}`, Math.round(seconds));
    },

    shortFormat(seconds: number, key: string = '', threshold: number = 3): string {
        if (seconds > threshold * YEAR) return FriendlyTime.getLocalization(`friendlytime.years.short${key}`, Math.round(seconds / YEAR));

        if (seconds > threshold * MONTH) return FriendlyTime.getLocalization(`friendlytime.months.short${key}`, Math.round(seconds / MONTH));

        if (seconds > threshold * DAY) return FriendlyTime.getLocalization(`friendlytime.days.short${key}`, Math.round(seconds / DAY));

        if (seconds > threshold * HOUR) return FriendlyTime.getLocalization(`friendlytime.hours.short${key}`, Math.round(seconds / HOUR));

        if (seconds > threshold * MINUTE) return FriendlyTime.getLocalization(`friendlytime.minutes.short${key}`, Math.round(seconds / MINUTE));

        return FriendlyTime.getLocalization(`friendlytime.seconds.short${key}`, Math.round(seconds));
    },

    getLocalization(key: string, amount: number): string {
        const amountValue = amount.toString();

        return LocalizeText(key, ['amount', 'AMOUNT'], [amountValue, amountValue]);
    }
};
