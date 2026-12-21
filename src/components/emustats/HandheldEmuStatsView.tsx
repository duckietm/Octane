import type { FC, ReactNode } from 'react';
import {
    type EmuStatsRoomRow,
    type EmuStatsSnapshot,
    type EmuStatsUserRow,
    type EmuStatsWiredRow,
    type EmuStatsWiredTopRoomRow,
    localizeWithFallback
} from '../../api';
import { DraggableWindow } from '../../common/draggable-window/DraggableWindow';
import { HandheldPageButton } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

export type HandheldEmuStatsSection = 'overview' | 'system' | 'wiredInsights' | 'users' | 'rooms' | 'wired';

/** The desktop's own formatters, handed over so a number reads the same on both. */
export interface HandheldEmuStatsFormat {
    boolean: (value: boolean) => string;
    throughput: (value: number, suffix: string) => string;
    compact: (value: number) => string;
    roomLabel: (roomId: number, roomName: string) => string;
}

export interface HandheldEmuStatsViewProps {
    title: string;
    /** The signed-in staff member, as the desktop sidebar names them. */
    operator: string;
    tabs: { key: HandheldEmuStatsSection; label: string; count?: number }[];
    section: HandheldEmuStatsSection;
    snapshot: EmuStatsSnapshot | null;
    isLoading: boolean;
    error: string | null;
    autoRefreshText: string;
    /** The desktop's overview and system health sections, reflowed into one column by HandheldStaffTools.css. */
    desktopContent: ReactNode;
    format: HandheldEmuStatsFormat;
    onSection: (section: HandheldEmuStatsSection) => void;
    onRefresh: () => void;
    onClose: () => void;
}

type Tone = 'default' | 'good' | 'warn';

interface StatField<T> {
    label: string;
    value: (row: T) => string;
    tone?: (row: T) => Tone;
}

const StatPair: FC<{ label: string; value: string; tone?: Tone }> = ({ label, value, tone = 'default' }) => (
    <div className="octane-handheld-staff__pair">
        <span className="octane-handheld-staff__pair-label">{label}</span>
        <span className="octane-handheld-staff__pair-value" data-tone={tone}>
            {value}
        </span>
    </div>
);

const nothingText = () => localizeWithFallback('octane.emustats.nothing_to_show_right_now', 'Nothing to show right now.');

/** A table of the desktop as a list of cards: the row's name on top, every other column as a "label value" line. */
const StatCards = <T,>({
    rows,
    title,
    fields,
    rowKey,
    testId
}: {
    rows: T[];
    title: (row: T) => string;
    fields: StatField<T>[];
    rowKey: (row: T) => string;
    testId: string;
}) => {
    if (!rows.length) return <div className="octane-handheld-staff__empty">{nothingText()}</div>;

    return (
        <ul className="octane-handheld-staff__cards">
            {rows.map((row) => (
                <li key={rowKey(row)} className="octane-handheld-staff__card" data-testid={testId}>
                    <div className="octane-handheld-staff__card-title">{title(row)}</div>
                    <div className="octane-handheld-staff__pairs">
                        {fields.map((field) => (
                            <StatPair key={field.label} label={field.label} tone={field.tone?.(row)} value={field.value(row)} />
                        ))}
                    </div>
                </li>
            ))}
        </ul>
    );
};

/**
 * Emulator statistics on a phone (HandheldStaffTools.css): the shared sheet with the six sections as pill tabs (their
 * counts on them), a strip with the operator, the server status, the auto refresh line and Refresh now. Overview and
 * system health are the desktop's own cards in one column; the tables (wired insights, online users, active rooms,
 * wired diagnostics) are lists of cards. Every fetch and the refresh timer stay in EmuStatsView.
 */
export const HandheldEmuStatsView: FC<HandheldEmuStatsViewProps> = (props) => {
    const { title, operator, tabs, section, snapshot, isLoading, error, autoRefreshText, desktopContent, format, onSection, onRefresh, onClose } = props;
    const overview = snapshot?.overview;
    const warnIf = (value: boolean): Tone => (value ? 'warn' : 'good');
    const avgTick = localizeWithFallback('octane.emustats.avg_tick', 'Avg Tick');
    const peakTick = localizeWithFallback('octane.emustats.peak_tick', 'Peak Tick');

    const body = (): ReactNode => {
        if (!snapshot || !overview) return null;

        switch (section) {
            case 'wiredInsights':
                return (
                    <>
                        <section className="octane-handheld-staff__card is-panel">
                            <div className="octane-handheld-staff__card-title">{localizeWithFallback('octane.emustats.wired_pressure', 'Wired Pressure')}</div>
                            <p className="octane-handheld-staff__card-hint">
                                {localizeWithFallback(
                                    'octane.emustats.live_summary_of_tick_load_delayed',
                                    'Live summary of tick load, delayed actions and heavy rooms.'
                                )}
                            </p>
                            <div className="octane-handheld-staff__pairs">
                                <StatPair label="Tickables" value={format.compact(overview.wiredTickables)} />
                                <StatPair
                                    label={localizeWithFallback('octane.emustats.delayed_events', 'Delayed Events')}
                                    tone={warnIf(overview.delayedEventsPending > 0)}
                                    value={format.compact(overview.delayedEventsPending)}
                                />
                                <StatPair
                                    label={localizeWithFallback('octane.emustats.heavy_rooms', 'Heavy Rooms')}
                                    tone={warnIf(overview.heavyWiredRooms > 0)}
                                    value={format.compact(overview.heavyWiredRooms)}
                                />
                                <StatPair
                                    label={localizeWithFallback('octane.emustats.overloaded_rooms', 'Overloaded Rooms')}
                                    tone={warnIf(overview.overloadedWiredRooms > 0)}
                                    value={format.compact(overview.overloadedWiredRooms)}
                                />
                                <StatPair
                                    label={localizeWithFallback('octane.emustats.activity_second', 'Activity / Second')}
                                    value={format.throughput(overview.wiredActivityPerSecond, 'ops')}
                                />
                            </div>
                        </section>
                        <h3 className="octane-handheld-staff__heading">{localizeWithFallback('octane.emustats.top_wired_rooms', 'Top Wired Rooms')}</h3>
                        <StatCards<EmuStatsWiredTopRoomRow>
                            fields={[
                                { label: 'Usage', value: (row) => `${row.usagePercent}%` },
                                { label: avgTick, value: (row) => `${row.averageTickMs} ms` },
                                { label: peakTick, value: (row) => `${row.peakTickMs} ms` },
                                { label: 'Delayed', value: (row) => String(row.delayedEventsPending) },
                                { label: 'Ops/s', value: (row) => row.activityPerSecond.toFixed(1) },
                                { label: 'Heavy', value: (row) => format.boolean(row.heavy), tone: (row) => (row.heavy ? 'warn' : 'default') }
                            ]}
                            rowKey={(row) => `wired-top-${row.roomId}`}
                            rows={snapshot.wiredTopRooms}
                            testId="emustats-wired-top"
                            title={(row) => format.roomLabel(row.roomId, row.name)}
                        />
                    </>
                );
            case 'users':
                return (
                    <StatCards<EmuStatsUserRow>
                        fields={[
                            { label: 'ID', value: (row) => String(row.id) },
                            { label: 'Rank', value: (row) => String(row.rank) },
                            { label: localizeWithFallback('octane.emustats.room_id', 'Room ID'), value: (row) => String(row.roomId) }
                        ]}
                        rowKey={(row) => `user-${row.id}`}
                        rows={snapshot.users}
                        testId="emustats-user"
                        title={(row) => row.username}
                    />
                );
            case 'rooms':
                return (
                    <StatCards<EmuStatsRoomRow>
                        fields={[
                            { label: 'Players', value: (row) => String(row.players) },
                            { label: 'Items', value: (row) => String(row.items) },
                            { label: 'Tickables', value: (row) => String(row.tickables) },
                            { label: 'CPU (ms)', value: (row) => row.cpuMs.toFixed(2) },
                            { label: 'RAM (KB)', value: (row) => String(row.estimatedRamKb) },
                            { label: 'Thread', value: (row) => row.thread }
                        ]}
                        rowKey={(row) => `room-${row.roomId}`}
                        rows={snapshot.rooms}
                        testId="emustats-room"
                        title={(row) => format.roomLabel(row.roomId, row.name)}
                    />
                );
            case 'wired':
                return (
                    <StatCards<EmuStatsWiredRow>
                        fields={[
                            { label: avgTick, value: (row) => `${row.averageTickMs} ms` },
                            { label: peakTick, value: (row) => `${row.peakTickMs} ms` },
                            { label: 'Usage', value: (row) => `${row.usagePercent}%` },
                            { label: 'Delayed', value: (row) => String(row.delayedEventsPending) },
                            { label: 'Overloaded', value: (row) => format.boolean(row.overloaded), tone: (row) => (row.overloaded ? 'warn' : 'default') },
                            { label: 'Heavy', value: (row) => format.boolean(row.heavy), tone: (row) => (row.heavy ? 'warn' : 'default') }
                        ]}
                        rowKey={(row) => `wired-${row.roomId}`}
                        rows={snapshot.wired}
                        testId="emustats-wired"
                        title={(row) => `Room #${row.roomId}`}
                    />
                );
            default:
                return <div className="octane-handheld-staff-stats__reflow">{desktopContent}</div>;
        }
    };

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet uniqueKey="emu-stats">
                <HandheldSheetFrame
                    activeTab={section}
                    className="octane-handheld-staff octane-handheld-staff-stats"
                    icon="icon-housekeeping"
                    tabs={tabs.map((tab) => ({ id: tab.key, label: tab.label, count: tab.count }))}
                    tabsLabel={title}
                    title={title}
                    onClose={onClose}
                    onTab={(id) => onSection(id as HandheldEmuStatsSection)}
                >
                    <div className="octane-handheld-staff__strip">
                        <div className="octane-handheld-staff__strip-text">
                            <span className="octane-handheld-staff__strip-title">Arcturus</span>
                            <span className="octane-handheld-staff__strip-hint">{operator}</span>
                        </div>
                        {overview && (
                            <span
                                className="octane-handheld-staff-stats__status"
                                data-status={overview.guiStatus.toLowerCase().replace(/\s+/g, '-')}
                                role="status"
                            >
                                {overview.guiStatus}
                            </span>
                        )}
                    </div>
                    <div className="octane-handheld-staff__scroll" data-section={section}>
                        {error && (
                            <div className="octane-handheld-staff__error" role="alert">
                                {error}
                            </div>
                        )}
                        {isLoading && !snapshot && (
                            <div className="octane-handheld-staff__empty">
                                {localizeWithFallback('octane.emustats.loading_emulator_stats', 'Loading emulator stats...')}
                            </div>
                        )}
                        {!isLoading && !snapshot && !error && (
                            <div className="octane-handheld-staff__empty">
                                {localizeWithFallback('octane.emustats.no_emulator_stats_available_yet', 'No emulator stats available yet.')}
                            </div>
                        )}
                        {body()}
                    </div>
                    <div className="octane-handheld-staff__bar">
                        <span className="octane-handheld-staff__bar-note">{autoRefreshText}</span>
                        <HandheldPageButton testId="emustats-refresh" tone="primary" onClick={onRefresh}>
                            {localizeWithFallback('octane.emustats.refresh_now', 'Refresh now')}
                        </HandheldPageButton>
                    </div>
                </HandheldSheetFrame>
            </DraggableWindow>
        </NativeTextTree>
    );
};
