import { describe, expect, it } from 'vitest';
import { GuideToolMessage } from './GuideToolMessage';
import { appendGuideToolMessage } from './GuideToolMessageGroups';

describe('appendGuideToolMessage', () => {
    it('keeps both messages when two arrive before a render', () => {
        let groups = appendGuideToolMessage([], 1, new GuideToolMessage('hello'));
        const shown = groups;

        groups = appendGuideToolMessage(groups, 2, new GuideToolMessage('hi'));
        groups = appendGuideToolMessage(groups, 2, new GuideToolMessage('how can I help?'));

        expect(groups.map((group) => group.userId)).toEqual([1, 2]);
        expect(groups[1].messages.map((message) => message.message)).toEqual(['hi', 'how can I help?']);
        expect(shown).toHaveLength(1);
    });

    it('never changes the group already on screen', () => {
        const before = appendGuideToolMessage([], 1, new GuideToolMessage('one'));
        const after = appendGuideToolMessage(before, 1, new GuideToolMessage('two'));

        expect(before[0].messages).toHaveLength(1);
        expect(after[0].messages).toHaveLength(2);
        expect(after[0]).not.toBe(before[0]);
    });
});
