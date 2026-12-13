import { GetSessionDataManager, HabboClubLevelEnum } from '@octane/renderer';
import { GetRenamedSwitch } from '../GetConfigurationValue';

export function GetClubMemberLevel(): number {
    if (!GetRenamedSwitch('hc.enabled', 'hc.disabled')) return HabboClubLevelEnum.VIP;

    return GetSessionDataManager().clubLevel;
}
