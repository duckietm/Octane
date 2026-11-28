import { describe, expect, it } from 'vitest';
import { getHelpReportFirstStep, getHelpReportProgress } from './HelpReportProgress';
import { ReportState } from './ReportState';
import { ReportType } from './ReportType';

describe('getHelpReportProgress', () => {
    it('counts the five steps of a bully or emergency report from the user', () => {
        expect(getHelpReportFirstStep(ReportType.EMERGENCY)).toBe(ReportState.SELECT_USER);
        expect(getHelpReportProgress(ReportType.EMERGENCY, ReportState.SELECT_USER)).toEqual({ step: 1, count: 5 });
        expect(getHelpReportProgress(ReportType.BULLY, ReportState.REPORT_SUMMARY)).toEqual({ step: 5, count: 5 });
    });

    it('starts a messenger report at its messages and a room, forum or photo report at the topic', () => {
        expect(getHelpReportProgress(ReportType.IM, ReportState.SELECT_CHATS)).toEqual({ step: 1, count: 4 });
        expect(getHelpReportProgress(ReportType.ROOM, ReportState.INPUT_REPORT_MESSAGE)).toEqual({ step: 2, count: 3 });
        expect(getHelpReportProgress(ReportType.PHOTO, ReportState.SELECT_TOPICS)).toEqual({ step: 1, count: 3 });
    });

    it('never shows step 0 when Back went past the first step, and has one step for the Guardians', () => {
        expect(getHelpReportProgress(ReportType.ROOM, ReportState.SELECT_CHATS)).toEqual({ step: 1, count: 4 });
        expect(getHelpReportProgress(ReportType.BULLY, ReportState.SELECT_USER, true)).toEqual({ step: 1, count: 1 });
        expect(getHelpReportProgress(ReportType.BULLY, -1)).toBeNull();
    });
});
