import type { IChatEntry } from '../chat-history';
import type { IReporterContact } from './UnlawfulReport';

export interface IHelpReport {
    reportType: number;
    reportedUserId: number;
    reportedChats: IChatEntry[];
    cfhCategory: number;
    cfhTopic: number;
    roomId: number;
    roomName: string;
    groupId: number;
    threadId: number;
    messageId: number;
    extraData: string;
    roomObjectId: number;
    message: string;
    currentStep: number;
    /** The emergency report was sent with "I want to leave the room" ticked. */
    leaveRoom?: boolean;
    /** Who reports, asked for the unlawful category only. */
    reporter?: IReporterContact;
}
