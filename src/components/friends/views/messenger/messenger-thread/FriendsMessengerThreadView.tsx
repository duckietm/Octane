import type { FC } from 'react';
import type { MessengerThread } from '../../../../../api';
import { FriendsMessengerThreadGroup } from './FriendsMessengerThreadGroup';

export const FriendsMessengerThreadView: FC<{ thread: MessengerThread }> = (props) => {
    const { thread = null } = props;

    // The store marks the open conversation read (activeThreadId effect, sendMessage); changing the thread object
    // held in state from here would bypass React.
    if (!thread) return null;

    return (
        <>{thread.groups.length > 0 && thread.groups.map((group) => <FriendsMessengerThreadGroup key={group.chats[0].id} group={group} thread={thread} />)}</>
    );
};
