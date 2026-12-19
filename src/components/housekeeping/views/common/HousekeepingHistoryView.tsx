import { Collapsible } from '@base-ui/react/collapsible';
import { type FC, useState } from 'react';
import { FaHistory, FaInfoCircle, FaSync } from 'react-icons/fa';
import { formatRelativePast, type IHousekeepingActionLogEntry, LocalizeText, localizeHousekeepingAction } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useHousekeepingStore } from '../../../../hooks';
import { HousekeepingAuditEntryDetails } from './HousekeepingAuditEntryDetails';
import { HousekeepingButton, HousekeepingEmptyState } from './HousekeepingParts';

/**
 * Staff actions on one user or one room, read from the loaded action log.
 * The log holds the most recent entries only, so older actions are not here.
 */
export const HousekeepingHistoryView: FC<{ entries: IHousekeepingActionLogEntry[] }> = ({ entries }) => {
    const { refreshAuditLog } = useHousekeepingStore('refreshAuditLog');
    const [expandedId, setExpandedId] = useState<number | null>(null);

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                    <span className="text-[10px] italic text-zinc-500">{LocalizeText('housekeeping.history.hint')}</span>
                    <HousekeepingButton classNames={['ml-auto']} gap={1} size="sm" variant="secondary" onClick={() => refreshAuditLog()}>
                        <FaSync size={9} />
                        <span>{LocalizeText('housekeeping.history.refresh')}</span>
                    </HousekeepingButton>
                </div>
                {entries.length === 0 ? (
                    <HousekeepingEmptyState icon={<FaHistory size={13} />}>{LocalizeText('housekeeping.history.empty')}</HousekeepingEmptyState>
                ) : (
                    <ul className="m-0 flex max-h-65 list-none flex-col gap-0.5 overflow-y-auto p-0 pr-1">
                        {entries.map((entry) => (
                            <Collapsible.Root
                                key={entry.id}
                                render={<li />}
                                className={`flex flex-col rounded border px-2 py-1 text-[11px] ${entry.success ? 'border-zinc-200 bg-white' : 'border-rose-200 bg-rose-50/60'}`}
                                open={expandedId === entry.id}
                                onOpenChange={(open) => setExpandedId(open ? entry.id : null)}
                            >
                                <div className="flex items-center gap-2">
                                    <span className="w-16 shrink-0 tabular-nums text-zinc-400">{formatRelativePast(entry.timestamp)}</span>
                                    <span className="w-24 shrink-0 truncate font-semibold">{entry.actorName}</span>
                                    <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                                        {localizeHousekeepingAction(entry.action)}
                                    </span>
                                    <span className="grow truncate text-zinc-500">{entry.detail}</span>
                                    <Collapsible.Trigger
                                        className={`shrink-0 rounded p-0.5 transition-colors ${expandedId === entry.id ? 'bg-sky-100 text-sky-700' : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700'}`}
                                        title={LocalizeText('housekeeping.audit.detail.toggle')}
                                    >
                                        <FaInfoCircle size={11} />
                                    </Collapsible.Trigger>
                                </div>
                                <Collapsible.Panel>
                                    <HousekeepingAuditEntryDetails entry={entry} />
                                </Collapsible.Panel>
                            </Collapsible.Root>
                        ))}
                    </ul>
                )}
            </div>
        </NativeTextTree>
    );
};
