/** The emulator's limits on a report's own words (ModToolReportInputGuard): the text is trimmed first. */
export const REPORT_MESSAGE_MIN_LENGTH = 15;
export const REPORT_MESSAGE_MAX_LENGTH = 1000;

/**
 * Whether the words of a report can be sent. The emulator drops a report whose trimmed text is empty or longer than
 * 1000 characters without an answer, while the help window closes as if it was sent: no ticket was ever made.
 */
export const isSendableReportMessage = (message: string): boolean => {
    const length = (message ?? '').trim().length;

    return length >= REPORT_MESSAGE_MIN_LENGTH && length <= REPORT_MESSAGE_MAX_LENGTH;
};
