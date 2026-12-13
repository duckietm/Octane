import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const readSource = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), 'utf8');

describe('SnowWar chat', () => {
    it('uses the AIR game chat box (chatinput_game_window) and AIR team chat bubbles', () => {
        const arena = readSource('src/components/game-center/views/snowwar/SnowWarArenaView.tsx');
        const css = readSource('src/css/game-center/GameCenterView.css');

        expect(arena).toContain('snowwar-chat-input__field');
        // The room chat bar with its style button is not used in a game.
        expect(arena).not.toContain('swf-chat-input');
        expect(arena).toContain('maxLength={100}');
        expect(arena).toContain("avatar.teamId === 1 ? 'blue' : 'red'");
        expect(arena).toMatch(/<b>\{avatar\.name\}: <\/b>\s*\{message\.message\}/);
        expect(arena).not.toContain('snowwar-chat__log');
        expect(arena).not.toContain('snowwar-avatar__chat');
        expect(css).toContain('width: clamp(90px, calc(100% - 20px), 260px);');
        expect(css).toContain('bottom: 10px;');
        expect(css).toContain('height: 28px;');
        expect(css).toContain('border-ubuntu-8.png');
        expect(css).toContain('border-image-slice: 29 18 5 34 fill;');
        expect(css).toContain('.snowwar-chat-bubble--blue');
        expect(css).toContain('.snowwar-chat-bubble__face');
    });
});
