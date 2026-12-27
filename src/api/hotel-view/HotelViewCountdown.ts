const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;
const EDITABLE_DATE_TIME = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/;

const DEFAULT_COUNTDOWN_MS = 24 * 60 * 60 * 1000;

const pad = (value: number): string => value.toString().padStart(2, '0');

/**
 * The moment a hotel view countdown ends, in ms since the epoch, or null when there is none. The end is stored with its
 * zone (`2026-12-31T17:00:00.000Z`). One stored before that carries no zone and is read as UTC, so every player counts
 * to the same moment.
 */
export const getCountdownEnd = (endsAt: string | null | undefined): number | null => {
    const value = endsAt?.trim();

    if (!value) return null;

    const timestamp = Date.parse(LOCAL_DATE_TIME.test(value) ? `${value.replace(' ', 'T')}Z` : value);

    return Number.isFinite(timestamp) ? timestamp : null;
};

export const getCountdownSecondsRemaining = (endsAt: string | null | undefined, now: number): number | null => {
    const end = getCountdownEnd(endsAt);

    return end === null ? null : Math.max(0, Math.ceil((end - now) / 1000));
};

/** The end as the staff editor shows it: `DD/MM/YYYY HH:mm` in the staff member's own time zone. */
export const toEditableCountdown = (endsAt: string | null | undefined): string => {
    const end = getCountdownEnd(endsAt);

    if (end === null) return '';

    const date = new Date(end);

    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Reads what a staff member typed, in their own time zone, as the moment to store; null when it is no date. */
export const parseEditableCountdown = (value: string): string | null => {
    const match = EDITABLE_DATE_TIME.exec(value.trim());

    if (!match) return null;

    const [day, month, year, hour, minute] = match.slice(1).map(Number);
    const date = new Date(year, month - 1, day, hour, minute);

    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date.getHours() !== hour || date.getMinutes() !== minute)
        return null;

    return date.toISOString();
};

/** A new countdown runs for a day. */
export const getDefaultCountdownEnd = (now: number = Date.now()): string => new Date(now + DEFAULT_COUNTDOWN_MS).toISOString();
