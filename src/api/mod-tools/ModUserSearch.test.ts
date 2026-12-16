import { describe, expect, it } from 'vitest';
import { isModUserSearchAnswer, MOD_USER_SEARCH_ANSWER_MS } from './ModUserSearch';

describe('isModUserSearchAnswer', () => {
    it('takes an answer soon after its own search whose names start with the searched text', () => {
        expect(isModUserSearchAnswer(['NoelTje', 'noeli'], 'Noel', 1000, 1500)).toBe(true);
        expect(isModUserSearchAnswer([], 'noel', 1000, 1500)).toBe(true);
    });

    it("leaves another window's answer and a late one alone", () => {
        expect(isModUserSearchAnswer(['Alice'], 'noel', 1000, 1500)).toBe(false);
        expect(isModUserSearchAnswer(['noeltje'], 'noel', 1000, 1000 + MOD_USER_SEARCH_ANSWER_MS)).toBe(false);
        expect(isModUserSearchAnswer(['noeltje'], 'noel', 0, 1500)).toBe(false);
    });

    it('searches the name as the server does: no spaces, lower case', () => {
        expect(isModUserSearchAnswer(['noeltje'], 'No El', 1000, 1500)).toBe(true);
    });
});
