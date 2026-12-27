import { HabboClubLevelEnum } from '@octane/renderer';
import { GetRenamedSwitch } from '../../api';
import { useUserDataSnapshot } from './useSessionSnapshots';

/** The player's club level as `GetClubMemberLevel` reads it, updated when the server sends new rights (club bought or ended). */
export const useClubMemberLevel = (): number => {
    const { clubLevel } = useUserDataSnapshot();

    return GetRenamedSwitch('hc.enabled', 'hc.disabled') ? clubLevel : HabboClubLevelEnum.VIP;
};
