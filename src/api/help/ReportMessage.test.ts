import { describe, expect, it } from 'vitest';
import { isSendableReportMessage } from './ReportMessage';

describe('report words', () => {
    it('are sent only within the trimmed 15 to 1000 characters the emulator takes', () => {
        expect(isSendableReportMessage('he keeps spamming the room')).toBe(true);
        // Blanks only, or a long story: dropped by the emulator while the window closed as if sent.
        expect(isSendableReportMessage(' '.repeat(20))).toBe(false);
        expect(isSendableReportMessage(`   ${'a'.repeat(14)}   `)).toBe(false);
        expect(isSendableReportMessage('a'.repeat(1000))).toBe(true);
        expect(isSendableReportMessage('a'.repeat(1001))).toBe(false);
    });
});
