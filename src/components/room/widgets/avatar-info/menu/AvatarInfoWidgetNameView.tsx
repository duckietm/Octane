import { type FC, useMemo } from 'react';
import { type AvatarInfoName, MessengerFriend } from '../../../../../api';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useUserDataSnapshot } from '../../../../../hooks';
import { ContextMenuView } from '../../context-menu/ContextMenuView';

interface AvatarInfoWidgetNameViewProps {
    nameInfo: AvatarInfoName;
    onClose: () => void;
}

export const AvatarInfoWidgetNameView: FC<AvatarInfoWidgetNameViewProps> = (props) => {
    const { nameInfo = null, onClose = null } = props;
    const { userId: sessionUserId } = useUserDataSnapshot();

    const getClassNames = useMemo(() => {
        const newClassNames: string[] = ['name-only'];

        if (nameInfo.isFriend) newClassNames.push('is-friend');

        return newClassNames;
    }, [nameInfo]);

    const relationIconClass = useMemo(() => {
        switch (nameInfo.relationshipStatus) {
            case MessengerFriend.RELATIONSHIP_HEART:
                return 'icon-heart';
            case MessengerFriend.RELATIONSHIP_SMILE:
                return 'icon-smile';
            case MessengerFriend.RELATIONSHIP_BOBBA:
                return 'icon-bobba';
            default:
                return null;
        }
    }, [nameInfo]);

    return (
        <NativeTextTree>
            <ContextMenuView
                category={nameInfo.category}
                classNames={getClassNames}
                fades={nameInfo.id !== sessionUserId}
                objectId={nameInfo.roomIndex}
                userType={nameInfo.userType}
                onClose={onClose}
            >
                <div className="flex items-center justify-center gap-1">
                    {relationIconClass && <div className={`octane-friends-spritesheet ${relationIconClass}`} />}
                    <div className="text-shadow">{nameInfo.name}</div>
                </div>
            </ContextMenuView>
        </NativeTextTree>
    );
};
