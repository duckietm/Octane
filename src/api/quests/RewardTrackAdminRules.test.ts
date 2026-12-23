import { describe, expect, it } from 'vitest';
import {
    reorderRewardTrackEntries,
    suggestRewardTrackPrizePoints,
    validateRewardTrackInput,
    validateRewardTrackPrizeInput,
    validateRewardTrackTaskInput
} from './RewardTrackAdminRules';

const track = {
    id: 'season_1',
    theme: 'blue',
    startsAt: 0,
    endsAt: 0,
    hasPremium: true,
    premiumBoostPercent: 150,
    premiumInstantPoints: 50,
    premiumCostDiamonds: 25,
    premiumCostCredits: 0
};

describe('reward track editor rules', () => {
    it('mirror the server on ids, dates and premium bounds', () => {
        expect(validateRewardTrackInput(track)).toEqual({});
        expect(validateRewardTrackInput({ ...track, id: 'has space' }).id).toBeTruthy();
        expect(validateRewardTrackInput({ ...track, theme: '' }).theme).toBeTruthy();
        expect(validateRewardTrackInput({ ...track, startsAt: 200, endsAt: 100 }).endsAt).toBeTruthy();
        expect(validateRewardTrackInput({ ...track, premiumBoostPercent: 5000 }).premiumBoostPercent).toBeTruthy();
        expect(validateRewardTrackInput({ ...track, hasPremium: false, premiumBoostPercent: 5000 })).toEqual({});
    });

    // The server refuses these: a boost under 1x would lower the points, a currency prize of 0 hands out nothing.
    it('mirror the server on the boost floor and empty currency prizes', () => {
        expect(validateRewardTrackInput({ ...track, premiumBoostPercent: 50 }).premiumBoostPercent).toBeTruthy();
        expect(validateRewardTrackInput({ ...track, premiumBoostPercent: 0 })).toEqual({});
        expect(validateRewardTrackInput({ ...track, premiumBoostPercent: 100 })).toEqual({});

        const prize = { id: 'p1', requiredPoints: 20, productItemTypeId: 0, rewardType: 'duckets', extraParams: '', rewardAmount: 0 };

        expect(validateRewardTrackPrizeInput(prize, ['duckets']).rewardAmount).toBeTruthy();
        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'badge', extraParams: 'ACH1' }, ['badge'])).toEqual({});
    });

    it('point at the level that breaks the growing order', () => {
        const actions = ['chat_with_someone'];
        const task = {
            id: 'talk',
            actionType: 'chat_with_someone',
            parameter: '',
            levels: [
                { requiredCount: 2, pointsReward: 10 },
                { requiredCount: 4, pointsReward: 20 }
            ]
        };

        expect(validateRewardTrackTaskInput(task, actions)).toEqual({});
        expect(validateRewardTrackTaskInput({ ...task, actionType: 'dance' }, actions).actionType).toBeTruthy();
        expect(validateRewardTrackTaskInput({ ...task, levels: [] }, actions).levels).toBeTruthy();

        const broken = validateRewardTrackTaskInput(
            {
                ...task,
                levels: [
                    { requiredCount: 4, pointsReward: 10 },
                    { requiredCount: 2, pointsReward: 20 }
                ]
            },
            actions
        );
        expect(broken['level.1.requiredCount']).toBeTruthy();
        expect(broken['level.0.requiredCount']).toBeUndefined();
    });

    it('ask a badge for its code and a furni for its name and a sane amount', () => {
        const types = ['duckets', 'badge', 'furni'];
        const prize = { id: 'p1', requiredPoints: 20, productItemTypeId: 0, rewardType: 'duckets', extraParams: '', rewardAmount: 50 };

        expect(validateRewardTrackPrizeInput(prize, types)).toEqual({});
        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'badge' }, types).extraParams).toBeTruthy();
        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'furni', extraParams: 'club_sofa', rewardAmount: 50 }, types).rewardAmount).toBeTruthy();
        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'furni', extraParams: 'club_sofa', rewardAmount: 1 }, types)).toEqual({});
        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'gold' }, types).rewardType).toBeTruthy();
    });

    it('refuse a prize at 0 points, which every player could claim the moment it is saved', () => {
        const prize = { id: 'p1', requiredPoints: 0, productItemTypeId: 0, rewardType: 'duckets', extraParams: '', rewardAmount: 50 };

        expect(validateRewardTrackPrizeInput(prize, ['duckets']).requiredPoints).toBeTruthy();
        expect(validateRewardTrackPrizeInput({ ...prize, requiredPoints: 1 }, ['duckets'])).toEqual({});
    });

    it('start a new prize one step past the highest prize of the track', () => {
        expect(suggestRewardTrackPrizePoints([])).toBe(10);
        expect(suggestRewardTrackPrizePoints([{ requiredPoints: 40 }, { requiredPoints: 25 }])).toBe(50);
    });

    it('ask a bot prize for its figure and a pet prize for its type, race and colour', () => {
        const types = ['bot', 'pet'];
        const prize = { id: 'p1', requiredPoints: 20, productItemTypeId: 0, rewardType: 'bot', extraParams: '', rewardAmount: 1 };

        expect(validateRewardTrackPrizeInput(prize, types).extraParams).toBeTruthy();
        expect(validateRewardTrackPrizeInput({ ...prize, extraParams: 'bartender;name:Frank' }, types).extraParams).toBeTruthy();
        expect(validateRewardTrackPrizeInput({ ...prize, extraParams: 'figure:hd-180-1' }, types)).toEqual({});
        expect(validateRewardTrackPrizeInput({ ...prize, extraParams: 'bartender;name:Frank;figure:hd-180-1;gender:M' }, types)).toEqual({});

        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'pet', extraParams: 'horse' }, types).extraParams).toBeTruthy();
        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'pet', extraParams: '15 2 red' }, types).extraParams).toBeTruthy();
        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'pet', extraParams: '15' }, types)).toEqual({});
        expect(validateRewardTrackPrizeInput({ ...prize, rewardType: 'pet', extraParams: '15 2 FFFFFF Shadowfax the Grey' }, types)).toEqual({});
    });

    it('renumber only the entries a move touches', () => {
        const entries = [
            { id: 'a', sortOrder: 1 },
            { id: 'b', sortOrder: 2 },
            { id: 'c', sortOrder: 3 }
        ];

        expect(reorderRewardTrackEntries(entries, 2, 0)).toEqual([
            { id: 'c', sortOrder: 1 },
            { id: 'a', sortOrder: 2 },
            { id: 'b', sortOrder: 3 }
        ]);
        expect(reorderRewardTrackEntries(entries, 0, 1)).toEqual([
            { id: 'b', sortOrder: 1 },
            { id: 'a', sortOrder: 2 }
        ]);
        expect(reorderRewardTrackEntries(entries, 1, 1)).toEqual([]);
        expect(reorderRewardTrackEntries(entries, 0, 5)).toEqual([]);
    });
});
