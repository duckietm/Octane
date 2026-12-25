import type { IHelpReport } from './IHelpReport';

/** A report with nothing filled in: every id is -1, never undefined (a packet with an undefined field is not sent). */
export const createHelpReport = (type: number): IHelpReport => ({
    reportType: type,
    reportedUserId: -1,
    reportedChats: [],
    cfhCategory: -1,
    cfhTopic: -1,
    roomId: -1,
    roomName: '',
    messageId: -1,
    threadId: -1,
    groupId: -1,
    extraData: '',
    roomObjectId: -1,
    message: '',
    currentStep: 0
});
