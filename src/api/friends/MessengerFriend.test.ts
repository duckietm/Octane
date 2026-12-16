import { describe, expect, it } from 'vitest';
import { resolveAvatarGender } from '../../components/friends/views/friends-list/resolveAvatarGender';
import { friendGenderFromWire, MessengerFriend } from './MessengerFriend';

describe('MessengerFriend gender', () => {
    it('reads the friend list form (0 male, 1 female) into the form the avatar helpers use', () => {
        expect(friendGenderFromWire(0)).toBe(1);
        expect(friendGenderFromWire(1)).toBe(2);
    });

    it('draws a female friend as female', () => {
        const friend = new MessengerFriend();

        friend.populate({ id: 1, name: 'anna', gender: 1, figure: '', motto: '' } as unknown as Parameters<MessengerFriend['populate']>[0]);

        expect(resolveAvatarGender(friend.gender)).toBe('F');

        friend.populate({ id: 2, name: 'bob', gender: 0, figure: '', motto: '' } as unknown as Parameters<MessengerFriend['populate']>[0]);

        expect(resolveAvatarGender(friend.gender)).toBe('M');
    });
});
