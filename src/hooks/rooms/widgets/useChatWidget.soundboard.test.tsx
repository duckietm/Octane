import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Soundboard room feedback', () => {
    it('tells a play in room chat as a system bubble with the soundboard badge', () => {
        const source = readFileSync(resolve(process.cwd(), 'src/hooks/rooms/widgets/useChatWidget.ts'), 'utf8');

        expect(source).toContain('useUiEvent<SoundboardRoomMessageEvent>(SoundboardRoomMessageEvent.ROOM_MESSAGE');
        expect(source).toContain("LocalizeText('soundboard.room.played'");
        expect(source).toContain('chatMessage.soundboard = true;');
        expect(source).toContain('SystemChatStyleEnum.GENERIC');
    });
});
