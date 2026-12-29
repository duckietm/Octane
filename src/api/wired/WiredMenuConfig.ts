import { GetOptionalConfigurationValue } from '../octane/GetConfigurationValue';

/** AIR `wired.menu.enabled`: whether the hotel has the wired menu (`:wired`) at all. */
export const isWiredMenuEnabled = (): boolean => GetOptionalConfigurationValue<boolean>('wired.menu.enabled', true);

/** AIR `wired.ui_picker_enabled`: whether players may choose the look of the wired windows. */
export const isWiredStylePickerEnabled = (): boolean => GetOptionalConfigurationValue<boolean>('wired.ui_picker_enabled', true);
