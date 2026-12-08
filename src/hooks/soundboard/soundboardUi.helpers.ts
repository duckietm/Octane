export const getRemainingCooldownSeconds = (cooldownUntilMs: number, nowMs: number): number => {
    if (cooldownUntilMs <= nowMs) return 0;

    return Math.ceil((cooldownUntilMs - nowMs) / 1_000);
};

export const shouldStartOwnCooldown = (actorUserId: number, ownUserId: number, cooldownSeconds: number): boolean =>
    cooldownSeconds > 0 && actorUserId > 0 && actorUserId === ownUserId;

/** Until when (epoch ms) each pad is held for this player, by sound id. */
export type SoundboardPadCooldowns = Readonly<Record<number, number>>;

/** Seconds left on one pad's own hold, rounded up; 0 when it is free. */
export const getPadCooldownSeconds = (cooldowns: SoundboardPadCooldowns, soundId: number, nowMs: number): number =>
    getRemainingCooldownSeconds(cooldowns[soundId] ?? 0, nowMs);

/** Holds a pad for `seconds` from now. */
export const holdPad = (cooldowns: SoundboardPadCooldowns, soundId: number, seconds: number, nowMs: number): SoundboardPadCooldowns =>
    soundId > 0 && seconds > 0 ? { ...cooldowns, [soundId]: nowMs + seconds * 1_000 } : cooldowns;

/** Drops the holds that ran out; the same object when none did, so a state update can bail out. */
export const pruneExpiredPadCooldowns = (cooldowns: SoundboardPadCooldowns, nowMs: number): SoundboardPadCooldowns => {
    const entries = Object.entries(cooldowns);
    const active = entries.filter(([, until]) => until > nowMs);

    return active.length === entries.length ? cooldowns : Object.fromEntries(active);
};

/** "0:42" for the hold of a pad, "1:05:00" past an hour (the longest a pad can be held). */
export const formatSoundboardSeconds = (seconds: number): string => {
    const total = Math.max(0, Math.ceil(seconds));
    const hours = Math.floor(total / 3_600);
    const minutes = Math.floor((total % 3_600) / 60);
    const rest = String(total % 60).padStart(2, '0');

    return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
};
