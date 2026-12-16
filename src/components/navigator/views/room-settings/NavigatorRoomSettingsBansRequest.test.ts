import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(join(process.cwd(), 'src/components/navigator/views/room-settings', name), 'utf8');

describe('room settings bans list', () => {
    it('is asked for once, by the Mod tab that shows it', () => {
        expect(read('NavigatorRoomSettingsView.tsx')).not.toContain('RoomBannedUsersComposer');
        expect(read('NavigatorRoomSettingsModTabView.tsx')).toContain('SendMessageComposer(new RoomBannedUsersComposer(roomData.roomId));');
    });
});
