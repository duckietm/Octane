import { type FC, useEffect } from 'react';
import { localizeWithFallback } from '../../api';
import { HANDHELD_MIN_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import errorIcon from '../../assets/images/wiredtools/icon_wired_error.png';
import warningIcon from '../../assets/images/wiredtools/icon_wired_warning.png';
import { DraggableWindowPosition, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { raiseWindow } from '../../common/draggable-window/DraggableWindow';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Select } from '../../common/Select';
import { formatMonitorSource } from './WiredCreatorTools.helpers';
import type { MonitorLogDetails } from './WiredCreatorTools.types';
import type { buildMonitorHistoryRows, MonitorErrorInfo } from './WiredMonitorDisplay.helpers';

const ERROR_WINDOW_KEY = 'wired-monitor-error-info';

type SeverityFilter = 'ALL' | 'ERROR' | 'WARNING';

export interface WiredMonitorHistoryViewProps {
    rows: ReturnType<typeof buildMonitorHistoryRows>;
    severityFilter: SeverityFilter;
    onSeverityFilterChange: (severity: SeverityFilter) => void;
    typeFilter: string;
    typeOptions: string[];
    onTypeFilterChange: (type: string) => void;
    onOpenDetails: (type: string, details: Partial<MonitorLogDetails>) => void;
    onClose: () => void;
}

/** Our own list of what went wrong before, by severity and type. */
export const WiredMonitorHistoryView: FC<WiredMonitorHistoryViewProps> = ({
    rows,
    severityFilter,
    onSeverityFilterChange,
    typeFilter,
    typeOptions,
    onTypeFilterChange,
    onOpenDetails,
    onClose
}) => (
    <NativeTextTree>
        <OctaneCardView
            handheldScale={HANDHELD_MIN_FRAME_SCALE}
            className="octane-wired-menu min-w-190 max-w-190 max-h-130"
            theme="primary-slim"
            uniqueKey="wired-monitor-history"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
            offsetLeft={560}
            offsetTop={40}
        >
            <OctaneCardHeaderView headerText={localizeWithFallback('wiredmenu.monitor.history.title', 'Wired Monitor Logs')} onCloseClick={onClose} />
            <OctaneCardContentView className="text-black bg-[#f4efe3] p-3 flex flex-col gap-3" overflow="hidden">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="text-[#555]">{localizeWithFallback('octane.wired_tools.severity', 'Severity:')}</span>
                    {['ALL', 'WARNING', 'ERROR'].map((severity) => (
                        <BaseButton
                            key={severity}
                            className={`rounded border px-2 py-0.5 ${severityFilter === severity ? 'border-[#4d7892] bg-[#dbeaf4] text-[#1a4d68]' : 'border-[#b8b2a4] bg-white text-[#555]'}`}
                            type="button"
                            onClick={() => onSeverityFilterChange(severity as 'ALL' | 'ERROR' | 'WARNING')}
                        >
                            {severity}
                        </BaseButton>
                    ))}
                    <span className="ml-2 text-[#555]">{localizeWithFallback('octane.wired_tools.type', 'Type:')}</span>
                    <Select
                        className="rounded border border-[#b8b2a4] bg-white px-2 py-0.5 text-[12px]"
                        value={typeFilter}
                        onChange={(event) => onTypeFilterChange(event.target.value)}
                    >
                        {typeOptions.map((type) => (
                            <option key={type} value={type}>
                                {type}
                            </option>
                        ))}
                    </Select>
                </div>
                <div className="grow overflow-y-auto border border-[#d1ccbf] rounded bg-white">
                    <table className="w-full text-[12px]">
                        <thead className="bg-[#efede5] sticky top-0">
                            <tr>
                                <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.type_2', 'Type')}</th>
                                <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.severity_2', 'Severity')}</th>
                                <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.trigger', 'Trigger')}</th>
                                <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.motivation', 'Motivation')}</th>
                                <th className="text-left px-2 py-1">{localizeWithFallback('octane.wired_tools.occurred_at', 'Occurred at')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {!rows.length && (
                                <tr>
                                    <td className="px-2 py-3 text-center text-[#8b8678]" colSpan={5}>
                                        {localizeWithFallback('octane.wired_tools.no_log_history_for_the_current', 'No log history for the current filters')}
                                    </td>
                                </tr>
                            )}
                            {rows.map((row, index) => (
                                <tr key={row.id} className={index % 2 === 0 ? 'bg-white' : 'bg-[#f8f6f0]'}>
                                    <td className="px-2 py-1">
                                        <BaseButton
                                            className="octane-wired-link"
                                            onClick={() =>
                                                onOpenDetails(row.type, {
                                                    severity: row.category,
                                                    occurredAt: row.occurredAt,
                                                    reason: row.reason,
                                                    sourceLabel: row.sourceLabel,
                                                    sourceId: row.sourceId
                                                })
                                            }
                                        >
                                            {row.type}
                                        </BaseButton>
                                    </td>
                                    <td className="px-2 py-1">{row.category}</td>
                                    <td className="px-2 py-1">{formatMonitorSource(row.sourceLabel, row.sourceId)}</td>
                                    <td className="px-2 py-1 text-[#555]">{row.reason}</td>
                                    <td className="px-2 py-1">{row.occurredAt}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </OctaneCardContentView>
        </OctaneCardView>
    </NativeTextTree>
);

export interface WiredMonitorInfoViewProps {
    sections: { title: string; lines: string[] }[];
    onClose: () => void;
}

/** Our own explanation of the monitor's numbers. */
export const WiredMonitorInfoView: FC<WiredMonitorInfoViewProps> = ({ sections, onClose }) => (
    <NativeTextTree>
        <OctaneCardView
            handheldScale={HANDHELD_MIN_FRAME_SCALE}
            className="octane-wired-menu min-w-140 max-w-140 max-h-130"
            theme="primary-slim"
            uniqueKey="wired-monitor-info"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
            offsetLeft={610}
            offsetTop={80}
        >
            <OctaneCardHeaderView headerText={localizeWithFallback('wiredmenu.monitor.info.title', 'Wired Monitor Information')} onCloseClick={onClose} />
            <OctaneCardContentView className="text-black bg-[#f4efe3] p-4 flex flex-col gap-4 overflow-y-auto">
                {sections.map((section) => (
                    <div key={section.title} className="flex flex-col gap-1">
                        <Text bold>{section.title}</Text>
                        {section.lines.map((line, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one section of text, in reading order.
                            <Text key={`${section.title}-${index}`}>{line}</Text>
                        ))}
                    </div>
                ))}
            </OctaneCardContentView>
        </OctaneCardView>
    </NativeTextTree>
);

export interface WiredMonitorErrorViewProps {
    info: MonitorErrorInfo;
    details: MonitorLogDetails | null;
    onClose: () => void;
}

/**
 * AIR WiredErrorInfoView: what an error means, under its name with the wired icon of its kind. One window is reused
 * for every error and stays when another tab opens; the lines about the latest occurrence are ours.
 */
export const WiredMonitorErrorView: FC<WiredMonitorErrorViewProps> = ({ info, details, onClose }) => {
    const severity = details?.severity ?? info.severity;
    const source = details ? formatMonitorSource(details.sourceLabel, details.sourceId) : '';

    useEffect(() => {
        if (info.title) raiseWindow(ERROR_WINDOW_KEY);
    }, [info.title, details]);

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_MIN_FRAME_SCALE}
                className="octane-wired-menu octane-wired-error"
                theme="primary-slim"
                uniqueKey={ERROR_WINDOW_KEY}
                windowPosition={DraggableWindowPosition.TOP_LEFT}
                offsetLeft={660}
                offsetTop={120}
            >
                <OctaneCardHeaderView headerText={localizeWithFallback('wiredmenu.error_info.title', 'Wired Error Information')} onCloseClick={onClose} />
                <OctaneCardContentView className="text-black bg-[#f4efe3] p-4 flex flex-col gap-3 overflow-y-auto">
                    <div className="octane-wired-error__head">
                        <Text bold>{info.title}</Text>
                        <img alt={severity} height={40} src={severity === 'WARNING' || severity === 'INFO' ? warningIcon : errorIcon} width={40} />
                    </div>
                    {!!details && (
                        <div className="rounded border border-[#d8d2c3] bg-white/60 p-3 flex flex-col gap-1">
                            <Text>
                                <b>{localizeWithFallback('octane.wired_tools.trigger_2', 'Trigger:')}</b> {source}
                            </Text>
                            <Text>
                                <b>{localizeWithFallback('octane.wired_tools.motivation_2', 'Motivation:')}</b> {details.reason}
                            </Text>
                            {!!details.amount && (
                                <Text>
                                    <b>{localizeWithFallback('octane.wired_tools.amount_2', 'Amount:')}</b> {details.amount}
                                </Text>
                            )}
                            {!!details.latest && (
                                <Text>
                                    <b>{localizeWithFallback('octane.wired_tools.latest_occurrence', 'Latest occurrence:')}</b> {details.latest}
                                </Text>
                            )}
                            {!!details.occurredAt && (
                                <Text>
                                    <b>{localizeWithFallback('octane.wired_tools.occurred_at_2', 'Occurred at:')}</b> {details.occurredAt}
                                </Text>
                            )}
                        </div>
                    )}
                    {info.description.map((paragraph, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: the paragraphs of one error description, in reading order.
                        <Text key={index}>{paragraph}</Text>
                    ))}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
