import { GetConfigurationValue } from '../octane/GetConfigurationValue';

/** The wear-badges packet always carries five (slot, code) pairs; the emulator reads exactly five and slots 1 to 5. */
export const WEAR_BADGE_PACKET_SLOTS = 5;

/**
 * How many badges a player can wear: `user.badges.max.slots`, never more than the five slots the emulator keeps and
 * never fewer than one. Above five the extra badges looked worn but were never saved.
 */
export const getWornBadgeSlotCount = (): number => {
    const configured = Math.floor(Number(GetConfigurationValue<number>('user.badges.max.slots', WEAR_BADGE_PACKET_SLOTS)));

    if (!Number.isFinite(configured)) return WEAR_BADGE_PACKET_SLOTS;

    return Math.max(1, Math.min(WEAR_BADGE_PACKET_SLOTS, configured));
};

/**
 * The codes of one wear-badges packet: always five, the worn badges in their slots and empty codes after them. The
 * emulator unwears every badge before it reads the pairs, so a short packet ended early and left a player with fewer.
 */
export const buildWornBadgePacket = (badges: ReadonlyArray<string | null | undefined>, slotCount: number): string[] =>
    Array.from({ length: WEAR_BADGE_PACKET_SLOTS }, (_, i) => (i < slotCount ? (badges[i] ?? '') : ''));
