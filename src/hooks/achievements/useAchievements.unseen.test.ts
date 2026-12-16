import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(process.cwd(), 'src/hooks/achievements/useAchievements.ts'), 'utf8').replace(/\s+/g, ' ');

describe('achievement progress while the window is closed', () => {
    it('marks the last selected achievement unseen when the window is not open', () => {
        expect(source).toContain(
            'achievement.unseen = previous?.unseen || (!isVisible || selectedAchievement?.achievementId !== achievement.achievementId ? 1 : 0);'
        );
    });
});
