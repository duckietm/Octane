import type { FC } from 'react';
import { GetUserProfile } from '../../api';
import { BaseButton } from '../../common/BaseButton';

/** AIR TransactionTableObject.onClickUsername: the name of who made a transaction, a link to their profile. */
export const WiredChestUserLink: FC<{ userId: number; userName: string }> = ({ userId, userName }) => {
    if (!userName || userId <= 0) return <>{userName || '-'}</>;

    return (
        <BaseButton className="octane-chest-log__details octane-chest-log__user" onClick={() => GetUserProfile(userId)}>
            {userName}
        </BaseButton>
    );
};
