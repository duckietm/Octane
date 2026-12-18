/** The emulator refuses a room password longer than this (RoomSettingsSaveEvent.MAX_ROOM_PASSWORD_LENGTH), silently. */
export const ROOM_PASSWORD_MAX_LENGTH = 64;

/**
 * Whether a typed password may be saved: both fields filled, the same, and short enough for the emulator. A longer one
 * was refused without an answer, and every later change in the window carried it along and was refused as well.
 */
export const canSaveRoomPassword = (password: string, confirmPassword: string): boolean =>
    password.length > 0 && password.length <= ROOM_PASSWORD_MAX_LENGTH && password === confirmPassword;
