/* @vitest-environment jsdom */

import { AddLinkEventTracker, HabboSearchResultEvent } from '@octane/renderer';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFriends, useMessageEvent } from '../../../../hooks';
import { FRIEND_SEARCH_ANSWER_MS, FriendsListView } from './FriendsListView';

vi.mock('../../../../hooks', () => ({ useFriends: vi.fn(), useMessageEvent: vi.fn(), useNotificationActions: () => ({ simpleAlert: vi.fn() }) }));

vi.mock('./FriendsListSearchView', () => ({
    FriendsSearchView: ({ friendResults, onSearchSent }: { friendResults: unknown[]; onSearchSent: () => void }) => (
        <div data-testid="friend-search">
            <button type="button" data-testid="send-search" onClick={onSearchSent} />
            <span data-testid="search-count">{friendResults ? friendResults.length : 'none'}</span>
        </div>
    )
}));

vi.mock('./friends-list-group/FriendsListGroupView', () => ({
    FriendsListGroupView: ({ list, selectFriend }: { list: { id: number }[]; selectFriend: (id: number) => void }) => (
        <div data-testid="friend-group">
            {list.map((friend) => (
                <button type="button" key={friend.id} data-testid={`select-${friend.id}`} onClick={() => selectFriend(friend.id)} />
            ))}
        </div>
    )
}));

vi.mock('./friends-list-request/FriendsListRequestView', () => ({
    FriendsListRequestView: () => <div data-testid="friend-requests">requests</div>
}));

const friends = (onlineFriends: { id: number }[]) =>
    ({
        onlineFriends,
        offlineFriends: [],
        requests: [],
        requestFriend: vi.fn(),
        requestResponse: vi.fn(),
        requestResponseAll: vi.fn(),
        settings: { categories: [] }
    }) as unknown as ReturnType<typeof useFriends>;

const searchAnswer = { getParser: () => ({ friends: [{ id: 1 }], others: [] }) };

describe('FriendsListView search answers and selection', () => {
    beforeEach(() => {
        vi.mocked(AddLinkEventTracker).mockClear();
        vi.mocked(useMessageEvent).mockClear();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    const renderOpen = () => {
        const result = render(<FriendsListView />);
        const tracker = vi.mocked(AddLinkEventTracker).mock.calls[0][0];

        act(() => tracker.linkReceived('friends/show'));

        return result.baseElement;
    };

    const searchHandler = () => {
        const calls = vi.mocked(useMessageEvent).mock.calls.filter(([type]) => type === HabboSearchResultEvent);

        return calls[calls.length - 1][1] as (event: unknown) => void;
    };

    it('ignores a search answer that comes after the answer window', () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.mocked(useFriends).mockReturnValue(friends([]));

        const container = renderOpen();

        fireEvent.click(container.querySelector<HTMLButtonElement>('.hfl-search-strip'));
        fireEvent.click(container.querySelector<HTMLButtonElement>('[data-testid="send-search"]'));
        vi.setSystemTime(Date.now() + FRIEND_SEARCH_ANSWER_MS + 1);
        act(() => searchHandler()(searchAnswer));

        expect(container.querySelector('[data-testid="search-count"]')).toHaveTextContent('none');

        fireEvent.click(container.querySelector<HTMLButtonElement>('[data-testid="send-search"]'));
        act(() => searchHandler()(searchAnswer));

        expect(container.querySelector('[data-testid="search-count"]')).toHaveTextContent('1');
    });

    it('drops a friend who left the list from the selection', () => {
        vi.mocked(useFriends).mockReturnValue(friends([{ id: 5 }]));

        const result = render(<FriendsListView />);
        const tracker = vi.mocked(AddLinkEventTracker).mock.calls[0][0];

        act(() => tracker.linkReceived('friends/show'));

        const container = result.baseElement;

        fireEvent.click(container.querySelector<HTMLButtonElement>('[data-testid="select-5"]'));
        expect(container.querySelector('.hfl-footer-button.delete')).not.toBeDisabled();

        vi.mocked(useFriends).mockReturnValue(friends([]));
        result.rerender(<FriendsListView />);

        expect(container.querySelector('.hfl-footer-button.delete')).toBeDisabled();
    });

    it('opens the requests from the icon while some wait, and the friends otherwise', () => {
        vi.mocked(useFriends).mockReturnValue({ ...friends([]), requests: [{ id: 3, name: 'Anna' }] } as never);

        const { baseElement, unmount } = render(<FriendsListView />);

        act(() => vi.mocked(AddLinkEventTracker).mock.calls.at(-1)[0].linkReceived('friends/toggle'));
        expect(baseElement.querySelector('[data-testid="friend-requests"]')).not.toBeNull();

        act(() => vi.mocked(AddLinkEventTracker).mock.calls.at(-1)[0].linkReceived('friends/toggle'));
        expect(baseElement.querySelector('.habbo-friend-list')).toBeNull();
        unmount();

        vi.mocked(useFriends).mockReturnValue(friends([]));
        const other = render(<FriendsListView />);

        act(() => vi.mocked(AddLinkEventTracker).mock.calls.at(-1)[0].linkReceived('friends/toggle'));
        expect(other.baseElement.querySelector('[data-testid="friends-footer"]')).not.toBeNull();
    });

    it('takes friends out of the selection when their section is folded', () => {
        vi.mocked(useFriends).mockReturnValue(friends([{ id: 5 }]));

        const container = renderOpen();

        fireEvent.click(container.querySelector<HTMLButtonElement>('[data-testid="select-5"]'));
        expect(container.querySelector('.hfl-footer-button.delete')).not.toBeDisabled();

        fireEvent.click(container.querySelector<HTMLButtonElement>('.hfl-section-header'));
        expect(container.querySelector('.hfl-footer-button.delete')).toBeDisabled();
    });
});
