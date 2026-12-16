/* @vitest-environment jsdom */

import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ sent: [] as unknown[][] }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    HabboSearchComposer: class {
        args: unknown[];
        constructor(...args: unknown[]) {
            this.args = args;
        }
    }
}));
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../api')>()),
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    LocalizeText: (key: string) => key,
    SendMessageComposer: (composer: { args: unknown[] }) => h.sent.push(composer.args)
}));
vi.mock('../../../../hooks', () => ({
    useFriends: () => ({ canRequestFriend: () => true, requestFriend: () => true, isFriendListFull: () => false, showFriendListFullAlert: () => {} }),
    useNotificationActions: () => ({ simpleAlert: () => {} })
}));

import { FriendsSearchView } from './FriendsListSearchView';

const search = (container: HTMLElement, text: string) => {
    fireEvent.change(container.querySelector('.hfl-search-form input') as HTMLInputElement, { target: { value: text } });
    fireEvent.submit(container.querySelector('.hfl-search-form') as HTMLFormElement);
};

describe('friend search', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        h.sent.length = 0;
    });

    // The server answers a new search once every 3 s: a corrected search sent sooner got no answer.
    it('sends a search made within 3 s once those 3 s have passed', () => {
        const { container } = render(<FriendsSearchView friendResults={[]} otherResults={[]} />);

        search(container, 'bob');
        expect(h.sent).toEqual([['bob']]);

        act(() => vi.advanceTimersByTime(1000));
        search(container, 'bobby');
        expect(h.sent).toHaveLength(1);

        act(() => vi.advanceTimersByTime(2000));
        expect(h.sent).toEqual([['bob'], ['bobby']]);
    });
});

describe('friend list limits as the server counts them', () => {
    it('leaves Staff Chat out of the friend limit', () => {
        const source = readFileSync('src/hooks/friends/useFriends.ts', 'utf8').replace(/\s+/g, ' ');

        expect(source).toContain('friends.filter((friend) => friend.id !== STAFF_CHAT_FRIEND_ID).length + adding > settings.userFriendLimit');
    });

    it('invites at most 100 friends, the most the server takes', () => {
        const source = readFileSync('src/components/friends/views/friends-list/FriendsListView.tsx', 'utf8').replace(/\s+/g, ' ');

        expect(source).toContain('new SendRoomInviteComposer(message, selectedFriendsIds.slice(0, MAX_ROOM_INVITE_FRIENDS))');
        expect(source).toContain('const MAX_ROOM_INVITE_FRIENDS = 100;');
    });
});
