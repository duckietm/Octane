import { describe, expect, it } from 'vitest';
import {
    buildOwnedGroupRows,
    GROUP_MEMBERSHIP_LEFT,
    GROUP_MEMBERSHIP_PICKED_GROUP,
    GROUP_MEMBERSHIP_ROOM_GROUP,
    readGroupMembershipTrigger,
    WIRED_GROUP_NONE_KEY,
    WIRED_GROUP_SELECT_KEY,
    writeGroupMembershipAction,
    writeGroupMembershipTriggerString
} from './WiredGroupMembership';
import { getSpeechIndicatorColor, readSpeechVisibilityColor } from './WiredSpeechVisibility';
import { clampWiredTraxSample, getWiredTraxSampleId, readWiredTraxSound, WIRED_TRAX_PACK_IDS, writeWiredTraxSound } from './WiredTraxSound';
import { buildUserEffectOptions, clampSandboxEffectId, readUserEffectSelection, USER_EFFECT_FROM_FX_FURNI, writeUserEffectSelection } from './WiredUserEffect';

describe('WiredUserEffect', () => {
    it('puts the FX furni pseudo-option after None and keeps an unknown stored effect', () => {
        expect(buildUserEffectOptions([0, 3, 5], 3)).toEqual([0, -1, 3, 5]);
        expect(buildUserEffectOptions([0, 3], 99)).toEqual([99, 0, -1, 3]);
        expect(buildUserEffectOptions(null, 0)).toEqual([0]);
    });

    it('reads and writes [effect, fromFx]', () => {
        expect(readUserEffectSelection([0, 1])).toBe(USER_EFFECT_FROM_FX_FURNI);
        expect(readUserEffectSelection([12, 0])).toBe(12);
        expect(readUserEffectSelection([])).toBe(0);
        expect(writeUserEffectSelection(USER_EFFECT_FROM_FX_FURNI)).toEqual([0, 1]);
        expect(writeUserEffectSelection(12)).toEqual([12, 0]);
    });

    it('clamps the sandbox id to 0..int max', () => {
        expect(clampSandboxEffectId(-4)).toBe(0);
        expect(clampSandboxEffectId(3e10)).toBe(2_147_483_647);
        expect(clampSandboxEffectId(Number.NaN)).toBe(0);
    });
});

describe('WiredGroupMembership', () => {
    it('builds the owned groups dropdown as AIR does', () => {
        expect(buildOwnedGroupRows([], 4)).toEqual({ rows: [{ value: 0, label: '', nameKey: WIRED_GROUP_NONE_KEY }], selected: 0 });
        expect(buildOwnedGroupRows([{ groupId: 4, name: 'A' }], 4)).toEqual({ rows: [{ value: 4, label: 'A' }], selected: 4 });
        expect(buildOwnedGroupRows([{ groupId: 4, name: 'A' }], 7).rows[0]).toEqual({ value: 0, label: '', nameKey: WIRED_GROUP_SELECT_KEY });
    });

    it('writes the action params with the cancel flag only on remove', () => {
        expect(writeGroupMembershipAction(4, false, true)).toEqual([4]);
        expect(writeGroupMembershipAction(4, true, true)).toEqual([4, 1]);
        expect(writeGroupMembershipAction(4, true, false)).toEqual([4, 0]);
    });

    it('reads and writes the trigger string', () => {
        expect(readGroupMembershipTrigger([1], '12')).toEqual({ mode: GROUP_MEMBERSHIP_PICKED_GROUP, groupId: 12, change: GROUP_MEMBERSHIP_LEFT });
        expect(readGroupMembershipTrigger([], '')).toEqual({ mode: GROUP_MEMBERSHIP_ROOM_GROUP, groupId: 0, change: 0 });
        expect(writeGroupMembershipTriggerString(GROUP_MEMBERSHIP_PICKED_GROUP, 12)).toBe('12');
        expect(writeGroupMembershipTriggerString(GROUP_MEMBERSHIP_PICKED_GROUP, 0)).toBe('');
        expect(writeGroupMembershipTriggerString(GROUP_MEMBERSHIP_ROOM_GROUP, 12)).toBe('');
    });
});

describe('WiredTraxSound', () => {
    it('lists packs 80, 81 and 1..72', () => {
        expect(WIRED_TRAX_PACK_IDS.slice(0, 3)).toEqual([80, 81, 1]);
        expect(WIRED_TRAX_PACK_IDS).toHaveLength(74);
    });

    it('maps a pack and index to the AIR sample id', () => {
        expect(getWiredTraxSampleId(80, 1)).toBe(737);
        expect(getWiredTraxSampleId(81, 9)).toBe(754);
        expect(getWiredTraxSampleId(3, 2)).toBe(20);
        expect(clampWiredTraxSample(0)).toBe(1);
        expect(clampWiredTraxSample(12)).toBe(9);
    });

    it('round-trips the params and repairs unknown values', () => {
        const state = readWiredTraxSound([5, 1, 3, 1, 1, 1]);

        expect(writeWiredTraxSound(state)).toEqual([5, 1, 3, 1, 1, 1]);
        expect(writeWiredTraxSound(readWiredTraxSound([999, 0, 40, 0, 7, 7]))).toEqual([80, 0, 9, 0, 0, 0]);
    });
});

describe('WiredSpeechVisibility', () => {
    it('maps 0..8 to the badge colours and anything else to none', () => {
        expect(getSpeechIndicatorColor(0)).toBe('#64B5F6');
        expect(getSpeechIndicatorColor(8)).toBe('#E5E9EF');
        expect(getSpeechIndicatorColor(-1)).toBeNull();
        expect(getSpeechIndicatorColor(9)).toBeNull();
        expect(readSpeechVisibilityColor([5])).toBe(5);
        expect(readSpeechVisibilityColor([42])).toBe(0);
    });
});
