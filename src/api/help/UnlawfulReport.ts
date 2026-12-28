/** AIR's category that asks who is reporting (TopicsFlowHelpController: unlawful_activity). */
const UNLAWFUL_CATEGORY = 'unlawful_activity';

/** The emulator keeps this much of the name and of the e-mail (ModToolReportInputGuard). */
export const REPORTER_CONTACT_MAX_LENGTH = 255;

/** Who reports something unlawful, and that they believe it to be true. */
export interface IReporterContact {
    name: string;
    email: string;
    confirmed: boolean;
}

export const EMPTY_REPORTER_CONTACT: IReporterContact = { name: '', email: '', confirmed: false };

export const isUnlawfulReport = (categoryName: string | undefined): boolean => categoryName === UNLAWFUL_CATEGORY;

export const isCompleteReporterContact = ({ name, email, confirmed }: IReporterContact): boolean => confirmed && !!name.trim() && !!email.trim();

/** The two fields a report ends with: only for the unlawful category, also when a contact was typed before the topic was changed. */
export const reporterContactFields = (contact: IReporterContact | undefined, categoryName: string | undefined): [name?: string, email?: string] =>
    contact && isUnlawfulReport(categoryName) ? [contact.name.trim(), contact.email.trim()] : [];
