import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The emulator answers the all-time SnowStorm lists on 2594 / 47, which nothing listened to: the list stayed loading. */
describe('SnowStorm all-time leaderboards', () => {
    const source = readFileSync(join(process.cwd(), 'src/hooks/game-center/useSnowWar.ts'), 'utf8').replace(/\s+/g, ' ');

    it('listens to the all-time lists the emulator sends', () => {
        expect(source).toContain('useMessageEvent<Game2TotalLeaderboardEvent>(Game2TotalLeaderboardEvent, onAllTimeLeaderboard);');
        expect(source).toContain('useMessageEvent<Game2FriendsLeaderboardEvent>(Game2FriendsLeaderboardEvent, onAllTimeFriendsLeaderboard);');
    });

    it('reads the week only from the lists that carry one', () => {
        expect(source).toContain("const week = 'week' in parser ? parser : null;");
        expect(source).toContain('totalListSize: parser.totalListSize,');
    });
});
