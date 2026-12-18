import { GetConfigurationValue } from '../octane/GetConfigurationValue';

/** The emulator's `postit.charlimit` default: a longer note is refused, and on a placed note logged as a scripter. */
export const STICKIE_DEFAULT_MAX_LENGTH = 366;

export const getStickieMaxLength = (): number => {
    const configured = Number(GetConfigurationValue<number>('postit.charlimit', STICKIE_DEFAULT_MAX_LENGTH));

    return Number.isFinite(configured) && configured > 0 ? Math.floor(configured) : STICKIE_DEFAULT_MAX_LENGTH;
};

/** Cuts a note to the length the server takes, so what the player sees is what gets saved. */
export const clampStickieText = (text: string): string => (text ?? '').slice(0, getStickieMaxLength());
