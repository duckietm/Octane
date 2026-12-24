import { GetSessionDataManager } from '@octane/renderer';

/** AIR SessionDataManager.isAccountSafetyLocked: a locked account buys, gifts and sells nothing. */
export const isAccountSafetyLocked = (): boolean => !!GetSessionDataManager()?.isSafetyLocked;
