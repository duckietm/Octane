/**
 * Using a clothing furni ("Use & Bind Clothing") as the official client does it: the look with the clothing on is only
 * saved once the server's figure set list names the furni as bound, and only while that answer is fresh.
 */
export const PURCHASABLE_CLOTHING_WEAR_TIMEOUT_MS = 5000;

export interface PendingClothingWear {
    furniName: string;
    figure: string;
    gender: string;
    requestedAt: number;
}

export type PendingClothingWearAction = 'wear' | 'wait' | 'drop';

export const resolvePendingClothingWear = (
    pending: PendingClothingWear | null,
    boundFurnitureNames: readonly string[] | null,
    now: number
): PendingClothingWearAction => {
    if (!pending?.furniName || !pending.figure || now - pending.requestedAt > PURCHASABLE_CLOTHING_WEAR_TIMEOUT_MS) return 'drop';

    // Another figure set list (a login refresh, another furni) is not the answer: keep waiting for this one.
    if (!boundFurnitureNames?.includes(pending.furniName)) return 'wait';

    return 'wear';
};
