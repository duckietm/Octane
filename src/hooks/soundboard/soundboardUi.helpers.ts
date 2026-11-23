export const getRemainingCooldownSeconds = (cooldownUntilMs: number, nowMs: number): number => {
    if (cooldownUntilMs <= nowMs) return 0;

    return Math.ceil((cooldownUntilMs - nowMs) / 1_000);
};

export const shouldStartOwnCooldown = (actorUserId: number, ownUserId: number, cooldownSeconds: number): boolean =>
    cooldownSeconds > 0 && actorUserId > 0 && actorUserId === ownUserId;

/** Seconds left on each held pad at `nowMs`; a pad whose wait has ended is dropped from the map and the result. */
export const remainingPadCooldowns = (untilBySoundId: Map<number, number>, nowMs: number): Record<number, number> => {
    const remaining: Record<number, number> = {};

    for (const [soundId, until] of untilBySoundId) {
        const seconds = getRemainingCooldownSeconds(until, nowMs);

        if (seconds > 0) remaining[soundId] = seconds;
        else untilBySoundId.delete(soundId);
    }

    return remaining;
};
