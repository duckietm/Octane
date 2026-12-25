import type { FC, ReactNode } from 'react';
import { HtmlContent } from '../../../common/HtmlContent';
import { HandheldCenterCard } from '../../../common/handheld/HandheldCenterCard';
import { LayoutAvatarImageView } from '../../../common/layout/LayoutAvatarImageView';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { HandheldHelpButton } from '../HandheldHelpParts';

export interface HandheldMyReport {
    id: number;
    date: string;
    account: string;
    reason: string;
    state: string;
    /** What came of it, once decided. */
    outcome: string;
    tone: 'pending' | 'decided' | 'appealed';
    canAppeal: boolean;
}

interface HandheldMyReportsViewProps {
    title: string;
    emptyText: string;
    reports: HandheldMyReport[];
    labels: { date: string; account: string; reason: string };
    appealLabel: string;
    onAppeal: (reportId: number) => void;
    onClose: () => void;
}

/** My reports on a phone: one card per report (who, when, why), its state as a coloured pill and the appeal as a 44 px button. */
export const HandheldMyReportsView: FC<HandheldMyReportsViewProps> = ({ title, emptyText, reports, labels, appealLabel, onAppeal, onClose }) => (
    <NativeTextTree>
        <HandheldCenterCard className="octane-handheld-help-card is-reports" testId="help-my-reports" title={title} onClose={onClose}>
            {reports.length === 0 && <p className="octane-handheld-help__empty">{emptyText}</p>}
            {reports.map((report) => (
                <article key={report.id} className="octane-handheld-help__report" data-testid={`help-report-${report.id}`}>
                    <div className="octane-handheld-help__report-head">
                        <span className="octane-handheld-help__report-account">
                            <span className="octane-handheld-help__report-label">{labels.account}</span>
                            <b>{report.account}</b>
                        </span>
                        <span className="octane-handheld-help__pill" data-tone={report.tone}>
                            {report.state}
                        </span>
                    </div>
                    <div className="octane-handheld-help__report-meta">
                        <span className="octane-handheld-help__report-label">{labels.date}</span>
                        <span>{report.date}</span>
                    </div>
                    {!!report.reason && (
                        <div className="octane-handheld-help__report-reason">
                            <span className="octane-handheld-help__report-label">{labels.reason}</span>
                            <span>{report.reason}</span>
                        </div>
                    )}
                    {(!!report.outcome || report.canAppeal) && (
                        <div className="octane-handheld-help__report-foot">
                            {!!report.outcome && <span className="octane-handheld-help__report-outcome">{report.outcome}</span>}
                            {report.canAppeal && (
                                <HandheldHelpButton tone="secondary" onClick={() => onAppeal(report.id)}>
                                    {appealLabel}
                                </HandheldHelpButton>
                            )}
                        </div>
                    )}
                </article>
            ))}
        </HandheldCenterCard>
    </NativeTextTree>
);

export interface HandheldSanctionLine {
    text: string;
    /** A heading line (bold); `alert` paints it red (a sanction that is new). */
    look?: 'plain' | 'strong' | 'alert';
}

interface HandheldSanctionStatusViewProps {
    title: string;
    lines: HandheldSanctionLine[];
    faqLabel: string;
    okLabel: string;
    onFaq: () => void;
    onClose: () => void;
}

/** The sanction status on a phone: a card of the desktop's lines, the FAQ and "Got it" as 44 px buttons. */
export const HandheldSanctionStatusView: FC<HandheldSanctionStatusViewProps> = ({ title, lines, faqLabel, okLabel, onFaq, onClose }) => (
    <NativeTextTree>
        <HandheldCenterCard
            actions={
                <>
                    <HandheldHelpButton tone="secondary" onClick={onFaq}>
                        {faqLabel}
                    </HandheldHelpButton>
                    <HandheldHelpButton tone="primary" onClick={onClose}>
                        {okLabel}
                    </HandheldHelpButton>
                </>
            }
            className="octane-handheld-help-card is-sanction"
            testId="help-sanction"
            title={title}
            onClose={onClose}
        >
            <div className="octane-handheld-help__lines">
                {lines.map((line, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one status text, in reading order; two can read the same.
                    <p key={index} className="octane-handheld-help__line" data-look={line.look ?? 'plain'}>
                        {line.text}
                    </p>
                ))}
            </div>
        </HandheldCenterCard>
    </NativeTextTree>
);

interface HandheldGuardianNoticeViewProps {
    title: string;
    caption: string;
    /** The body, as text or (the reporter feedback) as markup, which is sanitized where it is rendered. */
    body?: string;
    bodyHtml?: string;
    illustration: string;
    closeLabel: string;
    onClose: () => void;
    testId: string;
    children?: ReactNode;
}

/** A notice of the Guardians on a phone (the reporter feedback, a report still open): picture, caption, text and Close. */
export const HandheldGuardianNoticeView: FC<HandheldGuardianNoticeViewProps> = ({
    title,
    caption,
    body,
    bodyHtml,
    illustration,
    closeLabel,
    onClose,
    testId,
    children = null
}) => (
    <NativeTextTree>
        <HandheldCenterCard
            actions={
                <HandheldHelpButton className="is-wide" tone="secondary" onClick={onClose}>
                    {closeLabel}
                </HandheldHelpButton>
            }
            className="octane-handheld-help-card is-guardian"
            testId={testId}
            title={title}
            onClose={onClose}
        >
            <div className="octane-handheld-help__notice">
                <img alt="" className="octane-handheld-help__notice-picture" draggable={false} src={illustration} />
                <div className="octane-handheld-help__notice-text">
                    <p className="octane-handheld-help__notice-caption">{caption}</p>
                    {bodyHtml !== undefined ? (
                        <HtmlContent html={bodyHtml} policy="text" render={<div className="octane-handheld-help__notice-body" />} />
                    ) : (
                        <p className="octane-handheld-help__notice-body">{body}</p>
                    )}
                </div>
            </div>
            {children}
        </HandheldCenterCard>
    </NativeTextTree>
);

/** The note under the reporter feedback, with its bell. */
export const HandheldGuardianNote: FC<{ icon: string; text: string }> = ({ icon, text }) => (
    <div className="octane-handheld-help__note">
        <img alt="" draggable={false} src={icon} />
        <span>{text}</span>
    </div>
);

/** The report still open, under the pending notice: who, where and how long ago. */
export const HandheldPendingTicket: FC<{ heading: string; name: string; figure: string; details: string[] }> = ({ heading, name, figure, details }) => (
    <NativeTextTree>
        <div className="octane-handheld-help__ticket">
            <span className="octane-handheld-help__caption">{heading}</span>
            <div className="octane-handheld-help__ticket-user">
                <span className="octane-handheld-help__head">
                    <LayoutAvatarImageView headOnly compactHead compactHeadPadding={0} compactHeadSize={30} direction={2} figure={figure} />
                </span>
                <span className="octane-handheld-help__ticket-text">
                    <b>{name}</b>
                    {details
                        .filter((detail) => !!detail)
                        .map((detail) => (
                            <span key={detail}>{detail}</span>
                        ))}
                </span>
            </div>
        </div>
    </NativeTextTree>
);
