import type { GuideToolMessage } from './GuideToolMessage';
import { GuideToolMessageGroup } from './GuideToolMessageGroup';

/**
 * The chat with one more message. A message from the same sender as the last group joins a copy of that group, so
 * the list already on screen is never changed and two messages arriving in one frame both survive when this is
 * used as a state updater.
 */
export const appendGuideToolMessage = (groups: readonly GuideToolMessageGroup[], senderId: number, message: GuideToolMessage): GuideToolMessageGroup[] => {
    const next = [...groups];
    const last = next[next.length - 1];
    const group = new GuideToolMessageGroup(senderId);

    if (last && last.userId === senderId) {
        for (const existing of last.messages) group.addChat(existing);
        next[next.length - 1] = group;
    } else {
        next.push(group);
    }

    group.addChat(message);

    return next;
};
