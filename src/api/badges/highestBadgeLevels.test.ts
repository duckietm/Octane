import { describe, expect, it } from 'vitest';
import { highestBadgeLevels } from './highestBadgeLevels';

describe('highestBadgeLevels', () => {
    it('keeps only the highest level of an achievement, in the order of the list', () => {
        expect(highestBadgeLevels(['ADM', 'ACH_Login2', 'ACH_Login10', 'NL1', 'NL2'])).toEqual(['ADM', 'ACH_Login10', 'NL1', 'NL2']);
    });

    it('leaves a year inside the code alone', () => {
        const codes = ['ACH_Valentines12QuestCompleted', 'ACH_AprilFools12QuestCompleted', 'ACH_VipParties1_Entry', 'ACH_VipParties2_Entry'];

        expect(highestBadgeLevels(codes)).toEqual(codes);
        expect(highestBadgeLevels(['ACH_Xm10QuestCompleted9', 'ACH_Xm10QuestCompleted10'])).toEqual(['ACH_Xm10QuestCompleted10']);
    });
});
