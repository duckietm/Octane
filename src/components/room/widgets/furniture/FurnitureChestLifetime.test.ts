import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(resolve(__dirname, 'FurnitureChestView.tsx'), 'utf8');

// The chest's window kept showing (and acting on) a chest that was picked up, and came back with the room left.
describe('wired chest window lifetime', () => {
    it('closes with its chest and its room', () => {
        expect(source).toContain('useFurniWindowLifetime(itemId, RoomObjectCategory.FLOOR, closeFromLifetime);');
    });

    it('hands the lifetime a stable close, so a re-render does not close the window', () => {
        expect(source).toContain('const closeFromLifetime = useCallback(() => closeRef.current?.(), []);');
    });
});
