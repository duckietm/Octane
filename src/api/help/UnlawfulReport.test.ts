import { describe, expect, it } from 'vitest';
import { isCompleteReporterContact, reporterContactFields } from './UnlawfulReport';

const contact = { name: ' Test 1 ', email: 'test@example.com', confirmed: true };

describe('the contact of an unlawful-activity report', () => {
    it('is complete with a name, an e-mail and the tick', () => {
        expect(isCompleteReporterContact(contact)).toBe(true);
        expect(isCompleteReporterContact({ ...contact, confirmed: false })).toBe(false);
        expect(isCompleteReporterContact({ ...contact, name: '  ' })).toBe(false);
        expect(isCompleteReporterContact({ ...contact, email: '' })).toBe(false);
    });

    it('is sent with that category only', () => {
        expect(reporterContactFields(contact, 'unlawful_activity')).toEqual(['Test 1', 'test@example.com']);
        expect(reporterContactFields(contact, 'scamming')).toEqual([]);
        expect(reporterContactFields(undefined, 'unlawful_activity')).toEqual([]);
    });
});
