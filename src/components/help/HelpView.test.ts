import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('HelpView', () => {
    it('keeps report steps inside a compact responsive window', () => {
        const source = readFileSync(join(process.cwd(), 'src/components/help/HelpView.tsx'), 'utf8');

        expect(source).toContain('w-[min(448px,calc(100vw-16px))]');
        expect(source).not.toContain("${activeReport ? '' : ' w-");
    });

    it('draws the current step with a call, so a step keeps what was typed when the view redraws', () => {
        const source = readFileSync(join(process.cwd(), 'src/components/help/HelpView.tsx'), 'utf8');

        expect(source).not.toContain('<CurrentStepView />');
        expect(source).toContain('{renderCurrentStep()}');
    });
});
