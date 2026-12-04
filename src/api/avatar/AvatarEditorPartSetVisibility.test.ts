import { describe, expect, it } from 'vitest';
import { isListedInAvatarEditor } from './AvatarEditorPartSetVisibility';

describe('which figure sets the avatar editor lists', () => {
    const toastfriend = { id: 6539, isSellable: true };

    it('lists a sellable set (a companion) only once the player owns it', () => {
        expect(isListedInAvatarEditor(toastfriend, [], false)).toBe(false);
        expect(isListedInAvatarEditor(toastfriend, [3322, 6539], false)).toBe(true);
    });

    it('always lists a set that is not sold, and every set when the hotel shows unowned ones', () => {
        expect(isListedInAvatarEditor({ id: 1, isSellable: false }, [], false)).toBe(true);
        expect(isListedInAvatarEditor(toastfriend, [], true)).toBe(true);
    });
});
