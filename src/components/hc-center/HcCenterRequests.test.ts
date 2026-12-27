import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const view = readFileSync(join(process.cwd(), 'src/components/hc-center/HcCenterView.tsx'), 'utf8').replace(/\s+/g, ' ');

describe('HC center requests', () => {
    it('asks for the gift and payday info each time the window opens', () => {
        expect(view).toContain(
            "useEffect(() => { if (!isVisible) return; SendMessageComposer(new UserSubscriptionComposer('habbo_club')); SendMessageComposer(new GetClubGiftInfo()); SendMessageComposer(new ScrGetKickbackInfoMessageComposer()); }, [isVisible]);"
        );
    });
});
