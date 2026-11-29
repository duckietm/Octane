import { ReportState } from './ReportState';
import { ReportType } from './ReportType';

export interface HelpReportProgress {
    /** The step on screen, from 1. */
    step: number;
    /** How many steps the report has. */
    count: number;
}

/**
 * The step a report of this type opens on: a bully or an emergency starts by picking the user, a chat report from the
 * messenger already knows who (it starts at the messages), a report of a room, a forum post or a photo at the topic.
 */
export const getHelpReportFirstStep = (reportType: number): number => {
    switch (reportType) {
        case ReportType.BULLY:
        case ReportType.EMERGENCY:
            return ReportState.SELECT_USER;
        case ReportType.IM:
            return ReportState.SELECT_CHATS;
        default:
            return ReportState.SELECT_TOPICS;
    }
};

/**
 * Where a report stands, for the step indicator of the phone sheet. A bully report that goes to the Guardians is the
 * user alone (one step). A step before the first one (Back from the topic of a room report lands on the messages) counts
 * as the first, so the indicator never shows step 0.
 */
export const getHelpReportProgress = (reportType: number, currentStep: number, guardianReport: boolean = false): HelpReportProgress | null => {
    if (currentStep < ReportState.SELECT_USER || currentStep > ReportState.REPORT_SUMMARY) return null;

    if (guardianReport) return { step: 1, count: 1 };

    const first = Math.min(getHelpReportFirstStep(reportType), currentStep);

    return { step: currentStep - first + 1, count: ReportState.REPORT_SUMMARY - first + 1 };
};
