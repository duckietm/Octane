import type { FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import { Checkbox } from '../../../../common/Checkbox';
import { DraggableWindow } from '../../../../common/draggable-window/DraggableWindow';
import { HandheldSheetFrame } from '../../../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import {
    HandheldWiredButton,
    HandheldWiredCard,
    HandheldWiredEmpty,
    HandheldWiredPage,
    HandheldWiredPair
} from '../../../wired-tools/handheld/HandheldWiredParts';

/** One of the user's networks as the phone lists it; every handler is the desktop table's own. */
export interface HandheldWiredLinkNetworkRow {
    id: string;
    name: string;
    connectionCount: number;
    /** Connected / Linked in room, or null when the Link can connect to it. */
    stateText: string | null;
    isCurrent: boolean;
    canConnect: boolean;
    onConnect: () => void;
    onManage: () => void;
}

export interface HandheldWiredLinkViewProps {
    title: string;
    selectedLine: string;
    networks: HandheldWiredLinkNetworkRow[];
    emptyText: string;
    nameInput: string;
    receiveLocal: boolean;
    status: { text: string; error: boolean } | null;
    onName: (text: string) => void;
    onCreate: () => void;
    onClear: () => void;
    onReceiveLocal: (value: boolean) => void;
    onClose: () => void;
}

/**
 * The WIRED Link on a phone: a sheet in the wired tools' look. The Link's network with Clear connection, the user's
 * networks as cards (connected Links, Connect / its state, Manage), a new network's name with Create, and receiving
 * this room's own messages. Connect, Clear and Receive save at once, as on the desktop.
 */
export const HandheldWiredLinkView: FC<HandheldWiredLinkViewProps> = (props) => {
    const { title, selectedLine, networks, emptyText, nameInput, receiveLocal, status } = props;

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet uniqueKey="wired-link">
                <HandheldSheetFrame className="octane-handheld-wired octane-wired-link-phone" icon="icon-wired-tools" title={title} onClose={props.onClose}>
                    <div className="octane-handheld-wired__scroll">
                        <HandheldWiredCard
                            className="is-form"
                            extra={
                                <HandheldWiredButton testId="wired-link-clear" onClick={props.onClear}>
                                    {localizeWithFallback('wiredlink.clear', 'Clear connection')}
                                </HandheldWiredButton>
                            }
                            title={selectedLine}
                        />
                        <HandheldWiredCard title={localizeWithFallback('wiredlink.networks.title', 'My networks:')}>
                            {!networks.length && (
                                <HandheldWiredEmpty>{emptyText || localizeWithFallback('wiredmenu.table.empty', 'Nothing to display')}</HandheldWiredEmpty>
                            )}
                            {networks.map((network) => (
                                <div
                                    key={network.id}
                                    className={`octane-wired-link-phone__network${network.isCurrent ? ' is-current' : ''}`}
                                    data-testid="wired-link-network"
                                >
                                    <div className="octane-wired-link-phone__network-name">{network.name}</div>
                                    <HandheldWiredPair
                                        label={localizeWithFallback('wiredlink.column.count', 'Connected Links')}
                                        value={String(network.connectionCount)}
                                    />
                                    <div className="octane-handheld-wired__actions">
                                        {network.stateText === null ? (
                                            <HandheldWiredButton disabled={!network.canConnect} tone="primary" onClick={network.onConnect}>
                                                {localizeWithFallback('wiredlink.status.connect', 'Connect')}
                                            </HandheldWiredButton>
                                        ) : (
                                            <span className="octane-wired-link-phone__state">{network.stateText}</span>
                                        )}
                                        <HandheldWiredButton onClick={network.onManage}>
                                            {localizeWithFallback('wiredlink.manage', 'Manage')}
                                        </HandheldWiredButton>
                                    </div>
                                </div>
                            ))}
                        </HandheldWiredCard>
                        <HandheldWiredCard title={localizeWithFallback('wiredlink.new_name', 'New network:')}>
                            <input
                                aria-label={localizeWithFallback('wiredlink.new_name', 'New network:')}
                                className="octane-handheld-wired__input"
                                maxLength={255}
                                type="text"
                                value={nameInput}
                                onChange={(event) => props.onName(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') props.onCreate();
                                }}
                            />
                            <HandheldWiredButton testId="wired-link-create" tone="primary" onClick={props.onCreate}>
                                {localizeWithFallback('wiredlink.create', 'Create network')}
                            </HandheldWiredButton>
                        </HandheldWiredCard>
                        <label className="octane-wired-link-phone__check">
                            <Checkbox checked={receiveLocal} onCheckedChange={(next) => props.onReceiveLocal(next)} />
                            <span>{localizeWithFallback('wiredlink.receive', 'Receive messages sent by this room')}</span>
                        </label>
                        {!!status && (
                            <div className={`octane-explorer-phone__status${status.error ? ' is-error' : ''}`} role="status">
                                {status.text}
                            </div>
                        )}
                    </div>
                </HandheldSheetFrame>
            </DraggableWindow>
        </NativeTextTree>
    );
};

export interface HandheldWiredLinkConnectionRow {
    id: string;
    roomName: string;
    roomId: number;
    furniId: number;
    receiveLocal: boolean;
    onVisit: () => void;
}

export interface HandheldWiredLinkConnectionsProps {
    title: string;
    rows: HandheldWiredLinkConnectionRow[];
    emptyText: string;
    hint: string;
    nameInput: string;
    statusText: string;
    isError: boolean;
    onName: (text: string) => void;
    onRename: () => void;
    onDelete: () => void;
    onClose: () => void;
}

/** A network's connected rooms on a phone: a page over the Link (beside it on its side) with Back, rename and delete. */
export const HandheldWiredLinkConnections: FC<HandheldWiredLinkConnectionsProps> = (props) => {
    const { title, rows, emptyText, hint, nameInput, statusText, isError } = props;
    const yes = localizeWithFallback('wiredlink.receive_local.yes', 'Yes');
    const no = localizeWithFallback('wiredlink.receive_local.no', 'No');

    return (
        <HandheldWiredPage side className="octane-wired-link-phone" title={title} uniqueKey="wired-link-connections" onClose={props.onClose}>
            {!!statusText && (
                <div className={`octane-explorer-phone__status${isError ? ' is-error' : ''}`} role="status">
                    {statusText}
                </div>
            )}
            {!rows.length && !!emptyText && <HandheldWiredEmpty>{emptyText}</HandheldWiredEmpty>}
            {rows.map((row) => (
                <HandheldWiredCard
                    key={row.id}
                    extra={<HandheldWiredButton onClick={row.onVisit}>{localizeWithFallback('wiredlink.visit_room', 'Visit')}</HandheldWiredButton>}
                    testId="wired-link-connection"
                    title={row.roomName}
                >
                    <HandheldWiredPair label={localizeWithFallback('wiredlink.column.room_id', 'Room ID')} value={String(row.roomId)} />
                    <HandheldWiredPair label={localizeWithFallback('wiredlink.column.furni', 'Link ID')} value={String(row.furniId)} />
                    <HandheldWiredPair label={localizeWithFallback('wiredlink.column.receive_local', 'Self-receiving')} value={row.receiveLocal ? yes : no} />
                </HandheldWiredCard>
            ))}
            {!!hint && <div className="octane-handheld-wired__note">{hint}</div>}
            <HandheldWiredCard title={localizeWithFallback('wiredlink.column.name', 'Network name')}>
                <input
                    aria-label={localizeWithFallback('wiredlink.column.name', 'Network name')}
                    className="octane-handheld-wired__input"
                    maxLength={255}
                    type="text"
                    value={nameInput}
                    onChange={(event) => props.onName(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') props.onRename();
                    }}
                />
                <div className="octane-handheld-wired__actions">
                    <HandheldWiredButton testId="wired-link-rename" tone="primary" onClick={props.onRename}>
                        {localizeWithFallback('wiredlink.rename', 'Rename')}
                    </HandheldWiredButton>
                    <HandheldWiredButton testId="wired-link-delete" tone="danger" onClick={props.onDelete}>
                        {localizeWithFallback('wiredlink.delete', 'Delete network')}
                    </HandheldWiredButton>
                </div>
            </HandheldWiredCard>
        </HandheldWiredPage>
    );
};
