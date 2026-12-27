import { describe, expect, it } from 'vitest';
import {
    getCurrentLevelIndex,
    getCurrentTalentTrack,
    getTalentProductImageUrl,
    getTalentTaskAction,
    getTalentTaskActionKey,
    getTalentTrackProgress,
    hasTaskProgressDisplay,
    type ITalentLevel,
    isTalentPromoVisible,
    opensTalentTaskDirectly,
    prepareTalentTrack,
    shouldShowTalentLevelUp,
    TALENT_STATE_ACHIEVED,
    TALENT_STATE_IN_PROGRESS,
    TALENT_STATE_LOCKED,
    TALENT_TRACK_CITIZENSHIP,
    TALENT_TRACK_HELPER
} from './TalentTrack';

const task = (id: number, state: number, badgeCode = `ACH_Task${id}`) => ({ id, requiredLevel: 1, badgeCode, state, currentScore: 0, totalScore: 1 });

const levels: ITalentLevel[] = [
    { level: 0, state: TALENT_STATE_ACHIEVED, tasks: [task(1, TALENT_STATE_ACHIEVED)], perks: [], products: [] },
    { level: 1, state: TALENT_STATE_IN_PROGRESS, tasks: [task(2, TALENT_STATE_ACHIEVED), task(3, TALENT_STATE_IN_PROGRESS)], perks: [], products: [] },
    { level: 2, state: TALENT_STATE_LOCKED, tasks: [task(4, TALENT_STATE_LOCKED)], perks: [], products: [] },
    { level: 3, state: TALENT_STATE_LOCKED, tasks: [], perks: [], products: [] }
];

describe('TalentTrack', () => {
    it('picks the citizenship track until the user is a citizen', () => {
        expect(getCurrentTalentTrack(true, false)).toBe(TALENT_TRACK_CITIZENSHIP);
        expect(getCurrentTalentTrack(true, true)).toBe(TALENT_TRACK_HELPER);
        expect(getCurrentTalentTrack(false, false)).toBe(TALENT_TRACK_HELPER);
    });

    it('drops the first helper level while citizenship is on', () => {
        expect(prepareTalentTrack({ name: TALENT_TRACK_HELPER, levels }, true).levels).toHaveLength(3);
        expect(prepareTalentTrack({ name: TALENT_TRACK_HELPER, levels }, false).levels).toHaveLength(4);
        expect(prepareTalentTrack({ name: TALENT_TRACK_CITIZENSHIP, levels }, true).levels).toHaveLength(4);
    });

    it('fills the bar up to the achieved tasks of the current level', () => {
        expect(getCurrentLevelIndex(levels)).toBe(1);
        expect(getTalentTrackProgress(levels)).toBeCloseTo(0.25 + 0.125);
        expect(getTalentTrackProgress([])).toBe(0);
    });

    it('shows a finished track on its last level with a full bar', () => {
        const finished = levels.map((level) => ({ ...level, state: TALENT_STATE_ACHIEVED }));

        expect(getCurrentLevelIndex(finished)).toBe(3);
        expect(getTalentTrackProgress(finished)).toBe(1);
    });

    it('starts on the first level while nothing is achieved', () => {
        expect(getCurrentLevelIndex(levels.map((level) => ({ ...level, state: TALENT_STATE_LOCKED })))).toBe(0);
    });

    it('gives both room visit tasks the navigator hint', () => {
        for (const code of ['ACH_RoomEntry1', 'ACH_RoomEntry2']) {
            expect(getTalentTaskActionKey('citizenship', code, 'link')).toBe('talent.track.task.action.citizenship.ACH_RoomEntry.link');
        }

        expect(getTalentTaskActionKey('citizenship', 'ACH_AvatarLooks1', 'link')).toBe('talent.track.task.action.citizenship.ACH_AvatarLooks1.link');
    });

    it('opens only the safety quiz in progress without a dialog', () => {
        expect(opensTalentTaskDirectly(task(1, TALENT_STATE_IN_PROGRESS, 'ACH_SafetyQuizGraduate1'))).toBe(true);
        expect(opensTalentTaskDirectly(task(1, TALENT_STATE_ACHIEVED, 'ACH_SafetyQuizGraduate1'))).toBe(false);
        expect(opensTalentTaskDirectly(task(1, TALENT_STATE_IN_PROGRESS, 'ACH_HabboWayGraduate1'))).toBe(false);
    });

    it('maps the task action buttons and progress display', () => {
        expect(getTalentTaskAction('ACH_SafetyQuizGraduate1')).toBe('safety');
        expect(getTalentTaskAction('ACH_RoomEntry2')).toBe('navigator');
        expect(getTalentTaskAction('ACH_Other1')).toBeNull();
        expect(hasTaskProgressDisplay('ACH_HabboWayGraduate1')).toBe(false);
        expect(hasTaskProgressDisplay('ACH_RespectGiven1')).toBe(true);
    });

    it('keeps the AIR picture and popup rules', () => {
        expect(getTalentProductImageUrl('lib/', 'Habbo Club')).toBe('lib/talent/reward_product_habbo_club.png');
        expect(shouldShowTalentLevelUp(TALENT_TRACK_HELPER, 1, true)).toBe(false);
        expect(shouldShowTalentLevelUp(TALENT_TRACK_HELPER, 2, true)).toBe(true);
        expect(isTalentPromoVisible('citizenship', 2, 4)).toBe(true);
        expect(isTalentPromoVisible('citizenship', 4, 4)).toBe(false);
        expect(isTalentPromoVisible('', 0, 4)).toBe(false);
    });
});
