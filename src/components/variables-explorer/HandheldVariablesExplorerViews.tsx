import type { FC, ReactNode } from 'react';
import { type ExplorerConnectField, localizeWithFallback } from '../../api';
import { Checkbox } from '../../common/Checkbox';
import { DraggableWindow } from '../../common/draggable-window/DraggableWindow';
import { HandheldCenterCard } from '../../common/handheld/HandheldCenterCard';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Select } from '../../common/Select';
import { HandheldWiredButton, HandheldWiredCard, HandheldWiredField } from '../wired-tools/handheld/HandheldWiredParts';
import { HandheldWiredVariablesTab } from '../wired-tools/handheld/HandheldWiredVariablesTab';
import type { WiredVariablesTabViewProps } from '../wired-tools/WiredVariablesTabView';
import { explorerAccessLabel, explorerRoomLabel } from './VariablesExplorer.helpers';

const explorerTitle = () => localizeWithFallback('wiredmenu.variables_explorer.title', 'Variables Explorer');

/** The explorer as a phone sheet in the wired tools' look (HandheldWiredTools.css + HandheldWiredEditor.css). */
const HandheldExplorerSheet: FC<{ uniqueKey: string; onClose: () => void; children: ReactNode }> = ({ uniqueKey, onClose, children }) => (
    <NativeTextTree>
        <DraggableWindow handheldSheet uniqueKey={uniqueKey}>
            <HandheldSheetFrame className="octane-handheld-wired octane-explorer-phone" icon="icon-wired-tools" title={explorerTitle()} onClose={onClose}>
                <div className="octane-handheld-wired__scroll">{children}</div>
            </HandheldSheetFrame>
        </DraggableWindow>
    </NativeTextTree>
);

const ErrorLine: FC<{ text?: string }> = ({ text }) =>
    text ? (
        <span className="octane-explorer-phone__error" role="alert">
            {text}
        </span>
    ) : null;

export interface HandheldVariablesExplorerConnectProps {
    hotels: { name: string; url: string }[];
    hotelUrl: string;
    roomId: string;
    readKey: string;
    writeKey: string;
    remember: boolean;
    errors: Partial<Record<ExplorerConnectField, string>>;
    message: string;
    busy: boolean;
    onHotelUrl: (value: string) => void;
    onRoomId: (value: string) => void;
    onRoomIdBlur: () => void;
    onReadKey: (value: string) => void;
    onWriteKey: (value: string) => void;
    onRemember: (value: boolean) => void;
    onSubmit: () => void;
    onClose: () => void;
}

/** The connect form on a phone: the desktop's fields and checks, 16 px fields and a green Open button. */
export const HandheldVariablesExplorerConnect: FC<HandheldVariablesExplorerConnectProps> = (props) => {
    const { hotels, hotelUrl, roomId, readKey, writeKey, remember, errors, message, busy, onSubmit, onClose } = props;

    return (
        <HandheldExplorerSheet uniqueKey="variables-explorer" onClose={onClose}>
            <form
                className="octane-explorer-phone__form"
                noValidate
                onKeyDown={(event) => {
                    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement) || event.target.type === 'checkbox') return;

                    event.preventDefault();
                    onSubmit();
                }}
                onSubmit={(event) => {
                    event.preventDefault();
                    onSubmit();
                }}
            >
                <HandheldWiredCard title={localizeWithFallback('wiredmenu.variables_explorer.connect.title', 'Connect to a room')}>
                    <p className="octane-explorer-phone__text">
                        {localizeWithFallback(
                            'wiredmenu.variables_explorer.connect.desc',
                            'Browse and manage variables and variable holders in your room, making use of the Variables Web API.'
                        )}
                    </p>
                    <HandheldWiredField label={localizeWithFallback('wiredmenu.variables_explorer.hotel', 'Hotel')}>
                        <Select value={hotelUrl} onChange={(event) => props.onHotelUrl(event.target.value)}>
                            {!hotels.length && <option value="">-</option>}
                            {hotels.map((hotel) => (
                                <option key={hotel.url} value={hotel.url}>
                                    {hotel.name}
                                </option>
                            ))}
                        </Select>
                    </HandheldWiredField>
                    <ErrorLine text={errors.hotelUrl} />
                    <HandheldWiredField label={localizeWithFallback('wiredmenu.variables_explorer.room_id', 'Room ID')}>
                        <input
                            className="octane-handheld-wired__input"
                            inputMode="numeric"
                            type="text"
                            value={roomId}
                            onBlur={props.onRoomIdBlur}
                            onChange={(event) => props.onRoomId(event.target.value)}
                        />
                    </HandheldWiredField>
                    <ErrorLine text={errors.roomId} />
                    <HandheldWiredField label={localizeWithFallback('wiredmenu.variables_explorer.read_key', 'Wired read key')}>
                        <input
                            autoComplete="off"
                            className="octane-handheld-wired__input octane-explorer-phone__key"
                            spellCheck={false}
                            type="password"
                            value={readKey}
                            onChange={(event) => props.onReadKey(event.target.value)}
                        />
                    </HandheldWiredField>
                    <ErrorLine text={errors.readKey} />
                    <HandheldWiredField label={localizeWithFallback('wiredmenu.variables_explorer.write_key', 'Wired write key')}>
                        <input
                            autoComplete="off"
                            className="octane-handheld-wired__input octane-explorer-phone__key"
                            spellCheck={false}
                            type="password"
                            value={writeKey}
                            onChange={(event) => props.onWriteKey(event.target.value)}
                        />
                    </HandheldWiredField>
                    <ErrorLine text={errors.writeKey} />
                    <label className="octane-explorer-phone__check">
                        <Checkbox checked={remember} onCheckedChange={(next) => props.onRemember(next)} />
                        <span>{localizeWithFallback('wiredmenu.variables_explorer.remember', 'Remember the keys for this room on this device')}</span>
                    </label>
                    <ErrorLine text={message} />
                </HandheldWiredCard>
                <HandheldWiredButton disabled={busy || !hotels.length} testId="explorer-open" tone="primary" onClick={onSubmit}>
                    {localizeWithFallback('wiredmenu.variables_explorer.open', 'Open explorer')}
                </HandheldWiredButton>
            </form>
        </HandheldExplorerSheet>
    );
};

export interface HandheldVariablesExplorerMainProps {
    hotelName: string;
    roomId: number;
    hasWriteAccess: boolean;
    tab: WiredVariablesTabViewProps;
    lookupKinds: readonly { value: string; label: string }[];
    lookupKind: string;
    lookupInput: string;
    status: { text: string; isError: boolean } | null;
    onLookupKind: (value: string) => void;
    onLookupInput: (value: string) => void;
    onOpenLookup: () => void;
    onGlobalVariables: () => void;
    onReload: () => void;
    onDisconnect: () => void;
    onClose: () => void;
}

/**
 * The explorer on a phone: the connection (hotel, room, access) with Reload and Disconnect, the creator tools' phone
 * variables tab (type chips, the list, a variable's page with its actions and properties), and the holder lookup.
 */
export const HandheldVariablesExplorerMain: FC<HandheldVariablesExplorerMainProps> = (props) => {
    const { hotelName, roomId, hasWriteAccess, tab, lookupKinds, lookupKind, lookupInput, status, onClose } = props;

    return (
        <HandheldExplorerSheet uniqueKey="variables-explorer" onClose={onClose}>
            <HandheldWiredCard
                testId="explorer-connection"
                title={
                    <>
                        {hotelName} &middot; {explorerRoomLabel(roomId)}
                    </>
                }
            >
                <span className="octane-handheld-wired__muted">{explorerAccessLabel(hasWriteAccess)}</span>
                <div className="octane-handheld-wired__actions">
                    <HandheldWiredButton onClick={props.onReload}>{localizeWithFallback('octane.variables_explorer.reload', 'Reload')}</HandheldWiredButton>
                    <HandheldWiredButton onClick={props.onDisconnect}>
                        {localizeWithFallback('octane.variables_explorer.disconnect', 'Disconnect')}
                    </HandheldWiredButton>
                </div>
            </HandheldWiredCard>
            {!!status && (
                <div className={`octane-explorer-phone__status${status.isError ? ' is-error' : ''}`} role={status.isError ? 'alert' : 'status'}>
                    {status.text}
                </div>
            )}
            <div className="octane-explorer-phone__variables">
                <HandheldWiredVariablesTab {...tab} />
            </div>
            <HandheldWiredCard title={localizeWithFallback('octane.variables_explorer.look_up_a_holder', 'Look up a holder:')}>
                <HandheldWiredField label={localizeWithFallback('octane.variables_explorer.holder_kind', 'Holder kind')}>
                    <Select value={lookupKind} onChange={(event) => props.onLookupKind(event.target.value)}>
                        {lookupKinds.map((kind) => (
                            <option key={kind.value} value={kind.value}>
                                {kind.label}
                            </option>
                        ))}
                    </Select>
                </HandheldWiredField>
                <HandheldWiredField label={localizeWithFallback('octane.variables_explorer.holder', 'Holder')}>
                    <input
                        className="octane-handheld-wired__input"
                        type="text"
                        value={lookupInput}
                        onChange={(event) => props.onLookupInput(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key !== 'Enter') return;

                            event.preventDefault();
                            props.onOpenLookup();
                        }}
                    />
                </HandheldWiredField>
                <div className="octane-handheld-wired__actions">
                    <HandheldWiredButton testId="explorer-lookup" tone="primary" onClick={props.onOpenLookup}>
                        {localizeWithFallback('octane.variables_explorer.open', 'Open')}
                    </HandheldWiredButton>
                    <HandheldWiredButton onClick={props.onGlobalVariables}>
                        {localizeWithFallback('octane.variables_explorer.global_variables', 'Global variables')}
                    </HandheldWiredButton>
                </div>
            </HandheldWiredCard>
        </HandheldExplorerSheet>
    );
};

export interface HandheldVariablesExplorerBulkDeleteProps {
    variableName: string;
    warning: string;
    typed: string;
    matches: boolean;
    busy: boolean;
    onTyped: (value: string) => void;
    onConfirm: () => void;
    onCancel: () => void;
}

/** Clearing a variable for every holder on a phone: a centred card; the name still has to be typed to go ahead. */
export const HandheldVariablesExplorerBulkDelete: FC<HandheldVariablesExplorerBulkDeleteProps> = (props) => {
    const { variableName, warning, typed, matches, busy, onConfirm, onCancel } = props;

    return (
        <HandheldCenterCard
            actions={
                <>
                    <HandheldWiredButton onClick={onCancel}>{localizeWithFallback('generic.cancel', 'Cancel')}</HandheldWiredButton>
                    <HandheldWiredButton disabled={!matches || busy} testId="explorer-bulk-delete" tone="danger" onClick={() => matches && onConfirm()}>
                        {localizeWithFallback('wiredmenu.variable_management.delete', 'Delete')}
                    </HandheldWiredButton>
                </>
            }
            className="octane-handheld-wired octane-explorer-phone"
            testId="explorer-bulk-delete-card"
            title={localizeWithFallback('wiredmenu.variable_overview.delete_all.title', 'Clear this variable')}
            onClose={onCancel}
        >
            <div className="octane-explorer-phone__warning">
                <strong>
                    {localizeWithFallback(
                        'octane.variables_explorer.delete_from_every_holder',
                        'Delete %name% from every holder in this room?',
                        ['name'],
                        [String(variableName)]
                    )}
                </strong>
                <span>{warning}</span>
            </div>
            <HandheldWiredField
                label={
                    <>
                        {localizeWithFallback('octane.variables_explorer.type', 'Type')} <b>{variableName}</b> to confirm:
                    </>
                }
            >
                <input
                    aria-label={localizeWithFallback('octane.variables_explorer.variable_name', 'Variable name')}
                    autoComplete="off"
                    className="octane-handheld-wired__input"
                    spellCheck={false}
                    type="text"
                    value={typed}
                    onChange={(event) => props.onTyped(event.target.value)}
                />
            </HandheldWiredField>
        </HandheldCenterCard>
    );
};
