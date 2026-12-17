import { GetConfigurationValue } from '../octane/GetConfigurationValue';

/** The emulator keeps wardrobe slots 1 to 10 (SaveWardrobeEvent.MAX_SLOT_ID) and drops a save to any other slot. */
export const MAX_WARDROBE_SLOTS = 10;

/** `avatar.wardrobe.max.slots`, kept to the slots the emulator saves: a look in slot 11 showed as saved and was lost. */
export const getWardrobeSlotCount = (): number => {
    const configured = Math.floor(Number(GetConfigurationValue<number>('avatar.wardrobe.max.slots', MAX_WARDROBE_SLOTS)));

    if (!Number.isFinite(configured)) return MAX_WARDROBE_SLOTS;

    return Math.max(1, Math.min(MAX_WARDROBE_SLOTS, configured));
};
