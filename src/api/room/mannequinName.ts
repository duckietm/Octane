/** The emulator keeps a mannequin name of 3 to 15 characters, with every ':' taken out (MannequinSaveNameEvent). */
export const MANNEQUIN_NAME_MIN_LENGTH = 3;
export const MANNEQUIN_NAME_MAX_LENGTH = 15;

/** The name the emulator would store, or null when it would refuse it. */
export const getSavableMannequinName = (name: string | null | undefined): string | null => {
    const cleaned = (name ?? '').replace(/:/g, '').trim();

    if (cleaned.length < MANNEQUIN_NAME_MIN_LENGTH || cleaned.length > MANNEQUIN_NAME_MAX_LENGTH) return null;

    return cleaned;
};
