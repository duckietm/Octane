import type { RoomSessionFavoriteGroupUpdateEvent, RoomSessionUserBadgesEvent, RoomSessionUserFigureUpdateEvent } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import { AvatarInfoUser } from '../../../api/room/widgets/AvatarInfoUser';
import type { IAvatarInfo } from '../../../api/room/widgets/IAvatarInfo';
import { applyFavouriteGroupUpdate, applyUserBadgesUpdate, applyUserFigureUpdate } from './avatarInfo.reducers';

/**
 * Pure reducers for the InfoStand pilot. They take the inspected
 * AvatarInfoUser plus a room-session event and return the next state
 * (or the same reference if the event doesn't apply, to let React
 * skip the re-render).
 *
 * The TS types reference renderer event classes
 * (RoomSessionUserBadgesEvent etc.) but the reducer body only reads
 * plain fields — no `instanceof EventType` checks — so the tests can
 * pass plain objects cast to the renderer types.
 */

const buildAvatarInfoUser = (overrides: Partial<AvatarInfoUser> = {}): AvatarInfoUser => {
    const instance = new AvatarInfoUser(AvatarInfoUser.OWN_USER);

    Object.assign(instance, overrides);

    return instance;
};

describe('applyUserBadgesUpdate', () => {
    it('returns the same reference when state is not an AvatarInfoUser', () => {
        const state: IAvatarInfo = { type: 'NOT_USER' } as IAvatarInfo;
        const event = { userId: 42, badges: ['a'] } as RoomSessionUserBadgesEvent;

        expect(applyUserBadgesUpdate(state, event)).toBe(state);
    });

    it('takes a badge moved to another slot, though the codes read alike without the gaps', () => {
        const state = buildAvatarInfoUser({ webID: 42, badges: ['', 'TAIL'] });
        const event = { userId: 42, badges: ['TAIL', ''] } as RoomSessionUserBadgesEvent;

        const next = applyUserBadgesUpdate(state, event) as AvatarInfoUser;

        expect(next).not.toBe(state);
        expect(next.badges).toEqual(['TAIL', '']);
    });

    it('returns the same reference when state is null', () => {
        const event = { userId: 42, badges: ['a'] } as RoomSessionUserBadgesEvent;

        expect(applyUserBadgesUpdate(null, event)).toBeNull();
    });

    it('returns the same reference when the event is for a different user', () => {
        const state = buildAvatarInfoUser({ webID: 1, badges: [] });
        const event = { userId: 99, badges: ['a'] } as RoomSessionUserBadgesEvent;

        expect(applyUserBadgesUpdate(state, event)).toBe(state);
    });

    it('returns the same reference when the dedup result equals the existing badges', () => {
        const state = buildAvatarInfoUser({ webID: 42, badges: ['a', 'b'] });
        const event = { userId: 42, badges: ['a', 'b'] } as RoomSessionUserBadgesEvent;

        expect(applyUserBadgesUpdate(state, event)).toBe(state);
    });

    it('returns a cloned AvatarInfoUser with deduped badges when the event applies', () => {
        const state = buildAvatarInfoUser({ webID: 42, badges: ['a'], name: 'alice' });
        const event = { userId: 42, badges: ['b', 'b', 'c'] } as RoomSessionUserBadgesEvent;

        const next = applyUserBadgesUpdate(state, event) as AvatarInfoUser;

        expect(next).not.toBe(state);
        expect(next).toBeInstanceOf(AvatarInfoUser);
        expect(next.badges).toEqual(['b', '', 'c']);
        // surrounding fields propagate via Object.assign
        expect(next.name).toBe('alice');
    });
});

describe('applyUserFigureUpdate', () => {
    it('returns the same reference when state is not an AvatarInfoUser', () => {
        const state: IAvatarInfo = { type: 'NOT_USER' } as IAvatarInfo;
        const event = { roomIndex: 5, figure: 'hr-100' } as RoomSessionUserFigureUpdateEvent;

        expect(applyUserFigureUpdate(state, event)).toBe(state);
    });

    it('ignores events targeting a different roomIndex', () => {
        const state = buildAvatarInfoUser({ roomIndex: 3, figure: 'old' });
        const event = { roomIndex: 7, figure: 'new' } as RoomSessionUserFigureUpdateEvent;

        expect(applyUserFigureUpdate(state, event)).toBe(state);
    });

    it('applies all 13 figure-related fields when roomIndex matches', () => {
        const state = buildAvatarInfoUser({ roomIndex: 3 });
        const event = {
            roomIndex: 3,
            figure: 'hr-100-7.hd-180-1',
            customInfo: 'new motto',
            activityPoints: 1234,
            nickIcon: 'icon-vip',
            prefixText: '[Mod]',
            prefixColor: '#ff0000',
            prefixIcon: 'icon-mod',
            prefixEffect: 'glow',
            displayOrder: 'prefix-icon-name',
            backgroundId: 8,
            standId: 4,
            overlayId: 2,
            cardBackgroundId: 9
        } as RoomSessionUserFigureUpdateEvent;

        const next = applyUserFigureUpdate(state, event) as AvatarInfoUser;

        expect(next).not.toBe(state);
        expect(next.figure).toBe('hr-100-7.hd-180-1');
        expect(next.motto).toBe('new motto');
        expect(next.achievementScore).toBe(1234);
        expect(next.nickIcon).toBe('icon-vip');
        expect(next.prefixText).toBe('[Mod]');
        expect(next.prefixColor).toBe('#ff0000');
        expect(next.prefixIcon).toBe('icon-mod');
        expect(next.prefixEffect).toBe('glow');
        expect(next.displayOrder).toBe('prefix-icon-name');
        expect(next.backgroundId).toBe(8);
        expect(next.standId).toBe(4);
        expect(next.overlayId).toBe(2);
        expect(next.cardBackgroundId).toBe(9);
    });

    it('carries the prefix font and the border on a live update', () => {
        const state = buildAvatarInfoUser({ roomIndex: 3 });
        const event = { roomIndex: 3, prefixFont: 'pixel', borderId: 6 } as RoomSessionUserFigureUpdateEvent;

        const next = applyUserFigureUpdate(state, event) as AvatarInfoUser;

        expect(next.prefixFont).toBe('pixel');
        expect(next.borderId).toBe(6);
    });

    it("carries the profile picture pose on a live update, today's look when the event has none", () => {
        const state = buildAvatarInfoUser({ roomIndex: 3 });

        const posed = applyUserFigureUpdate(state, {
            roomIndex: 3,
            avatarDirection: 6,
            avatarOffsetX: -4,
            avatarOffsetY: 7
        } as RoomSessionUserFigureUpdateEvent) as AvatarInfoUser;
        const plain = applyUserFigureUpdate(posed, { roomIndex: 3 } as RoomSessionUserFigureUpdateEvent) as AvatarInfoUser;

        expect([posed.avatarDirection, posed.avatarOffsetX, posed.avatarOffsetY]).toEqual([6, -4, 7]);
        expect([plain.avatarDirection, plain.avatarOffsetX, plain.avatarOffsetY]).toEqual([2, 0, 0]);
    });

    it('defaults cardBackgroundId to 0 when the server omits it', () => {
        const state = buildAvatarInfoUser({ roomIndex: 3, cardBackgroundId: 7 });
        const event = {
            roomIndex: 3,
            figure: 'x',
            customInfo: '',
            activityPoints: 0,
            nickIcon: '',
            prefixText: '',
            prefixColor: '',
            prefixIcon: '',
            prefixEffect: '',
            displayOrder: 'icon-prefix-name',
            backgroundId: 0,
            standId: 0,
            overlayId: 0
            // no cardBackgroundId
        } as RoomSessionUserFigureUpdateEvent;

        const next = applyUserFigureUpdate(state, event) as AvatarInfoUser;

        expect(next.cardBackgroundId).toBe(0);
    });
});

describe('applyFavouriteGroupUpdate', () => {
    const resolveGroupBadge = (groupId: number) => `badge-${groupId}`;

    it('returns the same reference when state is not an AvatarInfoUser', () => {
        const state: IAvatarInfo = { type: 'NOT_USER' } as IAvatarInfo;
        const event = { roomIndex: 5, status: 1, habboGroupId: 42, habboGroupName: 'Cool Group' } as RoomSessionFavoriteGroupUpdateEvent;

        expect(applyFavouriteGroupUpdate(state, event, resolveGroupBadge)).toBe(state);
    });

    it('ignores events targeting a different roomIndex', () => {
        const state = buildAvatarInfoUser({ roomIndex: 3 });
        const event = { roomIndex: 7, status: 1, habboGroupId: 42, habboGroupName: 'g' } as RoomSessionFavoriteGroupUpdateEvent;

        expect(applyFavouriteGroupUpdate(state, event, resolveGroupBadge)).toBe(state);
    });

    it('applies a fresh group when status is positive and groupId is positive', () => {
        const state = buildAvatarInfoUser({ roomIndex: 3, groupId: -1 });
        const event = { roomIndex: 3, status: 1, habboGroupId: 42, habboGroupName: 'Cool Group' } as RoomSessionFavoriteGroupUpdateEvent;

        const next = applyFavouriteGroupUpdate(state, event, resolveGroupBadge) as AvatarInfoUser;

        expect(next.groupId).toBe(42);
        expect(next.groupName).toBe('Cool Group');
        expect(next.groupBadgeId).toBe('badge-42');
    });

    it('clears the group when status is -1', () => {
        const state = buildAvatarInfoUser({ roomIndex: 3, groupId: 42, groupName: 'old', groupBadgeId: 'badge-42' });
        const event = { roomIndex: 3, status: -1, habboGroupId: 42, habboGroupName: 'ignored' } as RoomSessionFavoriteGroupUpdateEvent;

        const next = applyFavouriteGroupUpdate(state, event, resolveGroupBadge) as AvatarInfoUser;

        expect(next.groupId).toBe(-1);
        expect(next.groupName).toBeNull();
        expect(next.groupBadgeId).toBeNull();
    });

    it('clears the group when habboGroupId is 0 (no favourite)', () => {
        const state = buildAvatarInfoUser({ roomIndex: 3, groupId: 7 });
        const event = { roomIndex: 3, status: 1, habboGroupId: 0, habboGroupName: 'ignored' } as RoomSessionFavoriteGroupUpdateEvent;

        const next = applyFavouriteGroupUpdate(state, event, resolveGroupBadge) as AvatarInfoUser;

        expect(next.groupId).toBe(-1);
        expect(next.groupName).toBeNull();
    });
});
