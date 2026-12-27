/* @vitest-environment jsdom */

import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ texts: {} as Record<string, string>, sent: [] as { names: string }[] }));

vi.mock('../../../api', () => ({
    localizeWithFallback: (key: string, fallback: string) => h.texts[key] ?? fallback,
    SendMessageComposer: (composer: { names: string }) => h.sent.push(composer)
}));

import { usePetCommandNames } from './usePetCommandNames';

describe('usePetCommandNames', () => {
    beforeEach(() => {
        h.sent = [];
        h.texts = { 'pet.command.1': 'Zit', 'pet.command.3': ' Kom\n hier ' };
    });

    it('tells the server the texts that exist on entering a room and when they change', () => {
        const { rerender, unmount } = renderHook(({ roomId }) => usePetCommandNames(roomId), { initialProps: { roomId: -1 } });
        expect(h.sent).toEqual([]);

        rerender({ roomId: 5 });
        expect(h.sent.map((composer) => composer.names)).toEqual(['1=Zit\n3=Kom hier']);

        h.texts = { 'pet.command.1': 'Sit' };
        window.dispatchEvent(new Event('octane-localization-updated'));
        expect(h.sent.at(-1)?.names).toBe('1=Sit');

        unmount();
        window.dispatchEvent(new Event('octane-localization-updated'));
        expect(h.sent).toHaveLength(2);
    });

    it('sends nothing without texts', () => {
        h.texts = {};
        renderHook(() => usePetCommandNames(5));
        expect(h.sent).toEqual([]);
    });
});
