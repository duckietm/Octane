import { AppealReportMessageComposer, MyReportStatusData, MyReportsStatusMessageEvent } from '@octane/renderer';
import { type FC, useState } from 'react';
import { localizeWithFallback, SendMessageComposer } from '../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../api/handheld/handheldWindowFit';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useMessageEvent } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { OctaneButton } from '../../../layout';
import { HandheldMyReportsView } from './HandheldHelpStatusViews';

const formatTime = (time: number): string => (time > 0 ? new Date(time).toLocaleString() : '-');

/** The official appeal button is only enabled on a decided report without a sanction that was never appealed. */
const canAppeal = (report: MyReportStatusData): boolean => report.closeTime > 0 && !report.sanctioned && report.appealStatus === MyReportStatusData.APPEAL_NONE;

/** The state of a report and, once it is decided, what came of it: the texts of the official table. */
const statusText = (report: MyReportStatusData): { state: string; outcome: string } => {
    if (report.appealStatus === MyReportStatusData.APPEAL_ACTION) {
        return {
            state: localizeWithFallback('report.status.state.decided', 'Decided'),
            outcome: localizeWithFallback('report.status.info.appeal.action', 'Appeal granted, action taken')
        };
    }

    if (report.appealStatus === MyReportStatusData.APPEAL_NO_ACTION) {
        return {
            state: localizeWithFallback('report.status.state.decided', 'Decided'),
            outcome: localizeWithFallback('report.status.info.appeal.no_action', 'Appeal rejected, no action taken')
        };
    }

    if (report.appealStatus !== MyReportStatusData.APPEAL_NONE) {
        return { state: localizeWithFallback('report.status.state.appealed', 'Appealed'), outcome: '' };
    }

    if (report.closeTime <= 0) return { state: localizeWithFallback('report.status.state.pending', 'Pending'), outcome: '' };

    return {
        state: localizeWithFallback('report.status.state.decided', 'Decided'),
        outcome: report.sanctioned
            ? localizeWithFallback('report.status.info.action', 'Action taken')
            : localizeWithFallback('report.status.info.no_action', 'No action taken')
    };
};

/** The reports this player filed and what became of them, with an appeal for the ones closed without action. */
export const MyReportsStatusView: FC = () => {
    const [reports, setReports] = useState<MyReportStatusData[]>(null);

    useMessageEvent<MyReportsStatusMessageEvent>(MyReportsStatusMessageEvent, (event) => setReports([...(event.getParser().reports ?? [])]));

    const isHandheld = useIsHandheld();

    if (!reports) return null;

    const appeal = (reportId: number) => SendMessageComposer(new AppealReportMessageComposer(reportId));

    if (isHandheld) {
        return (
            <HandheldMyReportsView
                appealLabel={localizeWithFallback('report.status.button.appeal', 'Appeal')}
                emptyText={localizeWithFallback('report.status.no_reports', 'Nothing to show')}
                labels={{
                    date: localizeWithFallback('report.status.col.report_date', 'Report date'),
                    account: localizeWithFallback('report.status.col.reported_account', 'Account'),
                    reason: localizeWithFallback('report.status.col.report_reason', 'Reason')
                }}
                reports={reports.map((report) => {
                    const status = statusText(report);

                    return {
                        id: report.id,
                        date: formatTime(report.creationTime),
                        account: report.reportedAccountName || '-',
                        reason: report.userMessage,
                        state: status.state,
                        outcome: status.outcome,
                        tone: report.appealStatus === MyReportStatusData.APPEAL_PENDING ? 'appealed' : report.closeTime <= 0 ? 'pending' : 'decided',
                        canAppeal: canAppeal(report)
                    };
                })}
                title={localizeWithFallback('report.status.title', 'My reports')}
                onAppeal={appeal}
                onClose={() => setReports(null)}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                className="octane-help octane-my-reports min-w-0 w-[min(538px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)]"
                theme="primary-slim"
                uniqueKey="help-my-reports"
            >
                <OctaneCardHeaderView headerText={localizeWithFallback('report.status.title', 'My reports')} onCloseClick={() => setReports(null)} />
                <OctaneCardContentView className="text-black">
                    {!reports.length && <div>{localizeWithFallback('report.status.no_reports', 'Nothing to show')}</div>}
                    {reports.length > 0 && (
                        <div className="octane-my-reports__scroll">
                            <table className="octane-my-reports__table">
                                <thead>
                                    <tr>
                                        <th className="is-date">{localizeWithFallback('report.status.col.report_date', 'Report date')}</th>
                                        <th className="is-account">{localizeWithFallback('report.status.col.reported_account', 'Account')}</th>
                                        <th>{localizeWithFallback('report.status.col.report_reason', 'Reason')}</th>
                                        <th className="is-status">{localizeWithFallback('report.status.col.report_status', 'Status')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {reports.map((report) => {
                                        const status = statusText(report);

                                        return (
                                            <tr key={report.id}>
                                                <td className="is-date">{formatTime(report.creationTime)}</td>
                                                <td className="is-account">{report.reportedAccountName || '-'}</td>
                                                <td className="is-reason">{report.userMessage}</td>
                                                <td className="is-status">
                                                    <div className="font-bold">{status.state}</div>
                                                    {status.outcome && <div>{status.outcome}</div>}
                                                    {canAppeal(report) && (
                                                        <OctaneButton className="octane-my-reports__appeal" onClick={() => appeal(report.id)}>
                                                            {localizeWithFallback('report.status.button.appeal', 'Appeal')}
                                                        </OctaneButton>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
