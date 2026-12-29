import { GetRoomEngine, RoomObjectCategory, RoomObjectVariable, WiredErrorLogsClearComposer } from '@octane/renderer';
import { type FC, useCallback, useEffect, useMemo, useState } from 'react';
import { LocalizeText, localizeWithFallback, SendMessageComposer } from '../../api';
import { HANDHELD_MIN_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import {
    isPersistedWiredVariable,
    WIRED_VARIABLE_TYPE_CREATED,
    WIRED_VARIABLE_TYPE_INTERNAL,
    wiredVariablePickerRows
} from '../../api/wired/WiredVariableCatalog';
import { WIRED_OFFICIAL_TARGET_FURNI, WIRED_OFFICIAL_TARGET_USER } from '../../api/wired/WiredVariableTargets';
import {
    DraggableWindowPosition,
    OctaneCardContentView,
    OctaneCardHeaderView,
    OctaneCardTabsItemView,
    OctaneCardTabsView,
    OctaneCardView,
    Text
} from '../../common';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useNotificationActions, useRoom, useWiredTools, useWiredVariableCatalog, WIRED_VARIABLE_HOLDERS_POLL_MS } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { useWiredCreatorToolsLinks } from '../../hooks/wired-tools/useWiredCreatorToolsLinks';
import { useWiredInspectionTab } from '../../hooks/wired-tools/useWiredInspectionTab';
import { useWiredMonitorFeed } from '../../hooks/wired-tools/useWiredMonitorFeed';
import { useWiredVariableHighlight } from '../../hooks/wired-tools/useWiredVariableHighlight';
import { useVariablesExplorerStore } from '../../state/variablesExplorer';
import { HandheldWiredInspectionTab } from './handheld/HandheldWiredInspectionTab';
import { HandheldWiredMonitorTab } from './handheld/HandheldWiredMonitorTab';
import { HandheldWiredToolsView } from './handheld/HandheldWiredToolsView';
import { HandheldWiredVariablesTab } from './handheld/HandheldWiredVariablesTab';
import { WiredArrayInspectorView, wiredArrayVariableTypeOf } from './WiredArrayInspectorView';
import { WiredChestsTabView } from './WiredChestsTabView';
import { MONITOR_ERROR_INFO, MONITOR_LOG_ORDER, TABS, WIRED_CLOCK_REFRESH_MS } from './WiredCreatorTools.constants';
import {
    buildMonitorLogs,
    formatMonitorSource,
    isStackOnlyVariable,
    normalizeMonitorReason,
    resolveMonitorRoomCounters,
    WIRED_MONITOR_CLEAR_LOGS_TIMEOUT_MS
} from './WiredCreatorTools.helpers';
import type { MonitorLog, MonitorLogDetails, MonitorStat, VariableDefinition, VariablesElementType, WiredToolsTab } from './WiredCreatorTools.types';
import { WiredInspectionTabView } from './WiredInspectionTabView';
import { WiredManagedHolderView } from './WiredManagedHolderView';
import { WiredMenuHeader } from './WiredMenuHeader';
import { wiredMenuTabKey, wiredMenuTitleKey } from './WiredMenuLinks';
import { WiredMenuLoading } from './WiredMenuLoading';
import {
    buildMonitorHistoryRows,
    buildMonitorInfoSections,
    buildMonitorStats,
    filterMonitorHistoryRows,
    isMonitorInTrouble,
    resolveMonitorErrorInfo
} from './WiredMonitorDisplay.helpers';
import type { WiredMonitorTabViewProps } from './WiredMonitorTabView';
import { WiredMonitorTabView } from './WiredMonitorTabView';
import { WiredMonitorErrorView, WiredMonitorHistoryView, WiredMonitorInfoView } from './WiredMonitorWindows';
import { WiredRoomLogsView } from './WiredRoomLogsView';
import { WiredSelfDonationView } from './WiredSelfDonationView';
import { WiredShareTabView } from './WiredShareTabView';
import { WiredToolsSettingsTabView } from './WiredToolsSettingsTabView';
import { VARIABLES_TYPE_TARGET, wiredVariablePropertyRows, wiredVariableToDefinition } from './WiredVariableCatalog.helpers';
import { WiredVariableHighlightOverlays } from './WiredVariableHighlightOverlays';
import { describeWiredVariableHolder } from './WiredVariableManage.helpers';
import { WiredVariableOwnersView } from './WiredVariableOwnersView';
import type { WiredVariablesTabViewProps } from './WiredVariablesTabView';
import { WiredVariablesTabView } from './WiredVariablesTabView';
import { useWiredCreatorToolsUiStore } from './wiredCreatorToolsUiStore';

const VARIABLE_TYPES: VariablesElementType[] = ['furni', 'user', 'global', 'context'];

const {
    setIsVisible,
    setActiveTab,
    setVariablesType,
    setSelectedVariableKeys,
    setIsMonitorHistoryOpen,
    setIsMonitorInfoOpen,
    setIsArrayInspectorOpen,
    setIsSelfDonationOpen,
    setMonitorHistorySeverityFilter,
    setMonitorHistoryTypeFilter,
    setIsVariableHighlightActive,
    openRoomLogs,
    closeRoomLogs,
    openManagedVariable,
    closeManagedVariable,
    openManagedHolder,
    closeManagedHolder,
    leaveRoom
} = useWiredCreatorToolsUiStore.getState();

/**
 * The Wired creator tools (`:wired`): AIR's wired menu with its tabs, and the windows that open from it. The logs,
 * the owners of a variable, a holder's details and an error's meaning are windows of their own: they stay when the
 * menu shows another tab or closes, and go when the room is left.
 */
export const WiredCreatorToolsView: FC = () => {
    const isVisible = useWiredCreatorToolsUiStore((s) => s.isVisible);
    const activeTab = useWiredCreatorToolsUiStore((s) => s.activeTab);
    const inspectionType = useWiredCreatorToolsUiStore((s) => s.inspectionType);
    const variablesType = useWiredCreatorToolsUiStore((s) => s.variablesType);
    const isMonitorHistoryOpen = useWiredCreatorToolsUiStore((s) => s.isMonitorHistoryOpen);
    const isMonitorInfoOpen = useWiredCreatorToolsUiStore((s) => s.isMonitorInfoOpen);
    const isArrayInspectorOpen = useWiredCreatorToolsUiStore((s) => s.isArrayInspectorOpen);
    const isRoomLogsOpen = useWiredCreatorToolsUiStore((s) => s.isRoomLogsOpen);
    const roomLogsRequest = useWiredCreatorToolsUiStore((s) => s.roomLogsRequest);
    const isSelfDonationOpen = useWiredCreatorToolsUiStore((s) => s.isSelfDonationOpen);
    const managedVariable = useWiredCreatorToolsUiStore((s) => s.managedVariable);
    const managedVariableRequest = useWiredCreatorToolsUiStore((s) => s.managedVariableRequest);
    const managedHolder = useWiredCreatorToolsUiStore((s) => s.managedHolder);
    const managedHolderRequest = useWiredCreatorToolsUiStore((s) => s.managedHolderRequest);
    const severityFilter = useWiredCreatorToolsUiStore((s) => s.monitorHistorySeverityFilter);
    const typeFilter = useWiredCreatorToolsUiStore((s) => s.monitorHistoryTypeFilter);
    const monitorSnapshot = useWiredCreatorToolsUiStore((s) => s.monitorSnapshot);
    const selectedVariableKeys = useWiredCreatorToolsUiStore((s) => s.selectedVariableKeys);
    const openVariablesExplorer = useVariablesExplorerStore((s) => s.open);
    const [globalClock, setGlobalClock] = useState(() => Date.now());
    const [errorDetails, setErrorDetails] = useState<MonitorLogDetails | null>(null);
    const [isClearCoolingDown, setIsClearCoolingDown] = useState(false);
    const [pendingVariableName, setPendingVariableName] = useState('');
    const isHandheld = useIsHandheld();
    const { roomSession = null } = useRoom('roomSession');
    const { roomSettings, clearVariableForAllHolders } = useWiredTools('roomSettings', 'clearVariableForAllHolders');
    const { catalog, ready: catalogReady, refresh: refreshCatalog } = useWiredVariableCatalog();
    const { simpleAlert = null, showConfirm = null } = useNotificationActions();
    const roomId = roomSession?.roomId ?? 0;
    const canInspect = !!roomSettings.canInspect;
    const canModify = !!roomSettings.canModify;
    const isMonitorShown = isVisible && activeTab === 'monitor';
    const isCatalogShown = (isVisible && (activeTab === 'variables' || activeTab === 'inspection')) || !!managedHolder;
    const inspection = useWiredInspectionTab({
        roomSession,
        isViewing: isVisible && activeTab === 'inspection',
        canInspect,
        canModify,
        catalog,
        catalogReady
    });

    useWiredMonitorFeed({ roomSession, isVisible, activeTab });
    useWiredCreatorToolsLinks({
        canInspect,
        inspectFurni: inspection.inspectFurni,
        inspectUser: inspection.inspectUser,
        simpleAlert,
        setPendingVariableName
    });

    useEffect(() => {
        if (!roomId) return;

        return () => {
            leaveRoom();
            setErrorDetails(null);
            setPendingVariableName('');
            setMonitorHistorySeverityFilter('ALL');
            setMonitorHistoryTypeFilter('ALL');
        };
    }, [roomId]);

    useEffect(() => {
        if (!roomId || !roomSettings.isLoaded || canInspect) return;

        leaveRoom();
        setErrorDetails(null);
    }, [roomId, roomSettings.isLoaded, canInspect]);

    useEffect(() => {
        if (isVisible) return;

        setPendingVariableName('');
        setIsVariableHighlightActive(false);
    }, [isVisible]);

    useEffect(() => {
        if (!isMonitorShown) return;

        setGlobalClock(Date.now());

        const interval = window.setInterval(() => setGlobalClock(Date.now()), WIRED_CLOCK_REFRESH_MS);

        return () => window.clearInterval(interval);
    }, [isMonitorShown, roomId]);

    useEffect(() => {
        if (!isClearCoolingDown) return;

        const timeout = window.setTimeout(() => setIsClearCoolingDown(false), WIRED_MONITOR_CLEAR_LOGS_TIMEOUT_MS);

        return () => window.clearTimeout(timeout);
    }, [isClearCoolingDown]);

    useEffect(() => {
        if (!isCatalogShown) return;

        refreshCatalog();

        const interval = window.setInterval(refreshCatalog, WIRED_VARIABLE_HOLDERS_POLL_MS);

        return () => window.clearInterval(interval);
    }, [isCatalogShown, refreshCatalog]);

    const roomCounters = useMemo(() => {
        if (!roomSession) return resolveMonitorRoomCounters(null, { floorCount: 0, wallCount: 0, itemLimit: 0, permanentFurniVariables: 0 });

        const floorObjects = GetRoomEngine().getRoomObjects(roomSession.roomId, RoomObjectCategory.FLOOR);
        const wallObjects = GetRoomEngine().getRoomObjects(roomSession.roomId, RoomObjectCategory.WALL);

        return resolveMonitorRoomCounters(monitorSnapshot.roomStats, {
            floorCount: floorObjects.length,
            wallCount: wallObjects.length,
            itemLimit: Number(roomSession.roomItemLimit ?? 0),
            permanentFurniVariables: [...floorObjects, ...wallObjects].reduce(
                (total, roomObject) => total + (roomObject?.model.getValue<string[]>(RoomObjectVariable.FURNITURE_CUSTOM_VARIABLES)?.length ?? 0),
                0
            )
        });
    }, [roomSession, globalClock, monitorSnapshot.roomStats]);
    const monitorStats = useMemo<MonitorStat[]>(
        () => buildMonitorStats(monitorSnapshot, roomCounters, !!roomSession),
        [roomSession, roomCounters, monitorSnapshot]
    );
    // AIR's error list (15) in the server's order, with the latest detail of each row from our monitor packet (5101).
    const monitorLogs = useMemo<MonitorLog[]>(
        () => buildMonitorLogs(monitorSnapshot.errors, monitorSnapshot.logs, globalClock),
        [monitorSnapshot.errors, monitorSnapshot.logs, globalClock]
    );
    const historyRows = useMemo(() => buildMonitorHistoryRows(monitorSnapshot.history), [monitorSnapshot.history]);
    const filteredHistoryRows = useMemo(() => filterMonitorHistoryRows(historyRows, severityFilter, typeFilter), [historyRows, severityFilter, typeFilter]);
    const historyTypeOptions = useMemo(
        () => ['ALL', ...new Set([...MONITOR_LOG_ORDER, ...monitorSnapshot.history.map((entry) => entry.type)])],
        [monitorSnapshot.history]
    );
    const infoSections = useMemo(() => buildMonitorInfoSections(monitorSnapshot, roomCounters), [monitorSnapshot, roomCounters]);
    const errorInfo = useMemo(() => resolveMonitorErrorInfo(errorDetails?.type ?? null, errorDetails?.errorId), [errorDetails]);

    // AIR WiredMenuOverviewTab: the picker lists the room's variable catalogue as the server sends it.
    const definitionsByType = useMemo<Record<VariablesElementType, VariableDefinition[]>>(() => {
        const rows = (type: VariablesElementType) => wiredVariablePickerRows(catalog, VARIABLES_TYPE_TARGET[type]).map(wiredVariableToDefinition);

        return { furni: rows('furni'), user: rows('user'), global: rows('global'), context: rows('context') };
    }, [catalog]);

    useEffect(() => {
        if (!catalogReady) return;

        setSelectedVariableKeys((previous) => {
            const next = { ...previous };

            for (const type of VARIABLE_TYPES) {
                const definitions = definitionsByType[type];

                if (!definitions.some((definition) => definition.key === next[type])) next[type] = definitions[0]?.key ?? '';
            }

            return VARIABLE_TYPES.some((type) => next[type] !== previous[type]) ? next : previous;
        });
    }, [catalogReady, definitionsByType]);

    // AIR: a variable_overview link waits for the catalogue, then picks the exact name or else the first "<name>." one.
    useEffect(() => {
        if (!pendingVariableName || !catalogReady) return;

        const rows = VARIABLE_TYPES.flatMap((type) => definitionsByType[type].map((definition) => ({ type, key: definition.key })));
        const found = rows.find((row) => row.key === pendingVariableName) ?? rows.find((row) => row.key.startsWith(`${pendingVariableName}.`));

        if (found) {
            setVariablesType(found.type);
            setSelectedVariableKeys((previous) => ({ ...previous, [found.type]: found.key }));
        }

        setPendingVariableName('');
    }, [pendingVariableName, catalogReady, definitionsByType]);

    const pickerDefinitions = definitionsByType[variablesType];
    const selectedDefinition = pickerDefinitions.find((variable) => variable.key === selectedVariableKeys[variablesType]) ?? pickerDefinitions[0] ?? null;
    const selectedProperties = useMemo(() => wiredVariablePropertyRows(selectedDefinition), [selectedDefinition]);
    // AIR canHighlightCurrentVariable: not a pointer, not internal, and held by users or furni.
    const canHighlight =
        !!roomSession &&
        !!selectedDefinition?.variableId &&
        !isStackOnlyVariable(selectedDefinition) &&
        selectedDefinition.variableType !== WIRED_VARIABLE_TYPE_INTERNAL &&
        (selectedDefinition.variableTarget === WIRED_OFFICIAL_TARGET_USER || selectedDefinition.variableTarget === WIRED_OFFICIAL_TARGET_FURNI);
    // Manage opens on a variable made with a box (AIR allows only persisted user variables; furni and global
    // variables keep the owners window here).
    const canManage = !!selectedDefinition?.itemId && variablesType !== 'context' && !isStackOnlyVariable(selectedDefinition);
    const canClear =
        canManage &&
        canModify &&
        (variablesType === 'user' || variablesType === 'furni') &&
        !!selectedDefinition?.canCreateDelete &&
        selectedDefinition.variableType === WIRED_VARIABLE_TYPE_CREATED &&
        isPersistedWiredVariable(selectedDefinition);

    useWiredVariableHighlight({
        roomSession,
        isViewing: isVisible && activeTab === 'variables',
        variable: canHighlight ? (catalog.get(selectedDefinition.variableId)?.variable ?? null) : null
    });

    const describeHolder = useCallback(
        (entityType: number, entityId: number, entityName: string) => describeWiredVariableHolder(roomSession, entityType, entityId, entityName),
        [roomSession]
    );

    const confirmClearVariable = () => {
        const itemId = selectedDefinition?.itemId;

        if (!canClear || !showConfirm || !itemId) return;

        showConfirm(
            localizeWithFallback(
                'wiredmenu.variable_overview.delete_all.desc',
                'Are you sure you want to clear this variable? All users/furni that hold this variable will lose it. This action cannot be undone'
            ),
            () => {
                setIsVariableHighlightActive(false);
                clearVariableForAllHolders(variablesType === 'furni' ? 'furni' : 'user', itemId);
            },
            null,
            LocalizeText('generic.ok'),
            LocalizeText('generic.cancel'),
            localizeWithFallback('wiredmenu.variable_overview.delete_all.title', 'Clear this variable')
        );
    };

    const openErrorDetails = (type: string, details: Partial<MonitorLogDetails>) =>
        setErrorDetails({
            errorId: details.errorId,
            type,
            severity: String(details.severity ?? MONITOR_ERROR_INFO[type]?.severity ?? 'ERROR'),
            reason: normalizeMonitorReason(details.reason ?? ''),
            sourceLabel: String(details.sourceLabel ?? ''),
            sourceId: Number(details.sourceId ?? 0),
            amount: details.amount ? String(details.amount) : undefined,
            latest: details.latest ? String(details.latest) : undefined,
            occurredAt: details.occurredAt ? String(details.occurredAt) : undefined
        });

    const clearMonitorLogs = () => {
        if (isClearCoolingDown) return;

        setIsClearCoolingDown(true);
        SendMessageComposer(new WiredErrorLogsClearComposer());
    };

    const monitorTabProps: WiredMonitorTabViewProps = {
        monitorStats,
        monitorLogs,
        monitorHistoryRows: historyRows,
        isInTrouble: isMonitorInTrouble(monitorSnapshot, roomCounters),
        onOpenMonitorInfo: () => setIsMonitorInfoOpen(true),
        onOpenMonitorHistory: () => setIsMonitorHistoryOpen(true),
        onOpenRoomLogs: openRoomLogs,
        isClearCoolingDown,
        canClearLogs: canModify,
        onClearMonitorLogs: clearMonitorLogs,
        onOpenMonitorLogDetails: openErrorDetails
    };
    const variablesTabProps: WiredVariablesTabViewProps = {
        variablePickerDefinitions: pickerDefinitions,
        selectedVariableDefinition: selectedDefinition,
        onPickVariable: (key) => setSelectedVariableKeys((previous) => ({ ...previous, [variablesType]: key })),
        canVariableHighlight: canHighlight,
        variableManageCanOpen: canManage,
        canVariableClear: canClear,
        onClearVariable: confirmClearVariable,
        onOpenManagePanel: () => {
            if (!selectedDefinition) return;

            openManagedVariable({
                variableId: selectedDefinition.variableId,
                name: selectedDefinition.key,
                hasValue: !!selectedDefinition.hasValue,
                type: variablesType,
                isPersisted: isPersistedWiredVariable(selectedDefinition)
            });
        },
        arrayInspectorCanOpen: !!selectedDefinition?.itemId,
        onOpenArrayInspector: () => setIsArrayInspectorOpen(true),
        selectedVariableProperties: selectedProperties,
        selectedVariableTextValues: selectedDefinition?.textConnector ?? [],
        onOpenWebApiExplorer: () => openVariablesExplorer({ roomId })
    };
    const isTabLoading =
        activeTab === 'monitor' ? !monitorSnapshot.roomStats || !monitorSnapshot.errors.length : activeTab === 'variables' ? !catalogReady : false;
    const roomWindows = !!roomSession && (
        <>
            {managedVariable && (
                <WiredVariableOwnersView
                    describeHolder={describeHolder}
                    hasValue={managedVariable.hasValue}
                    isPersisted={managedVariable.isPersisted}
                    request={managedVariableRequest}
                    variable={catalog.get(managedVariable.variableId)?.variable ?? null}
                    variableId={managedVariable.variableId}
                    variableName={managedVariable.name}
                    variablesType={managedVariable.type}
                    onClose={closeManagedVariable}
                    onManage={openManagedHolder}
                />
            )}
            {isRoomLogsOpen && <WiredRoomLogsView request={roomLogsRequest} onClose={closeRoomLogs} />}
            {isSelfDonationOpen && <WiredSelfDonationView onClose={() => setIsSelfDonationOpen(false)} />}
            {managedHolder && (
                <WiredManagedHolderView
                    canInspect={canInspect}
                    canModify={canModify}
                    catalog={catalog}
                    holder={managedHolder}
                    request={managedHolderRequest}
                    roomSession={roomSession}
                    onClose={closeManagedHolder}
                />
            )}
            {isVisible && isArrayInspectorOpen && !!selectedDefinition?.itemId && (
                <WiredArrayInspectorView
                    definitionItemId={selectedDefinition.itemId}
                    variableName={selectedDefinition.key}
                    variableType={wiredArrayVariableTypeOf(variablesType)}
                    onClose={() => setIsArrayInspectorOpen(false)}
                />
            )}
        </>
    );
    const title = localizeWithFallback('wiredmenu.title', 'Wired Creator Tools (:wired)');
    const tabLabel = (tab: (typeof TABS)[number]) => localizeWithFallback(wiredMenuTabKey(tab.key), tab.label);
    const openTab = TABS.find((tab) => tab.key === activeTab) ?? TABS[0];

    // A phone gets the tools as a sheet of its own (HandheldWiredToolsView): the same tabs, data and handlers.
    if (isHandheld)
        return (
            <NativeTextTree>
                {isVisible && (
                    <>
                        <WiredVariableHighlightOverlays />
                        <HandheldWiredToolsView
                            activeTab={activeTab}
                            pickedKey={inspection.pickedKey}
                            pickHint={
                                inspectionType === 'user'
                                    ? localizeWithFallback('octane.handheld.wired_tools.pick_user', 'Tap a user in the room')
                                    : localizeWithFallback('octane.handheld.wired_tools.pick_furni', 'Tap a furni in the room')
                            }
                            tabs={TABS.map((tab) => ({ id: tab.key, label: tabLabel(tab) }))}
                            title={title}
                            onClose={() => setIsVisible(false)}
                            onTab={(id) => setActiveTab(id as WiredToolsTab)}
                        >
                            {({ startPicking }) => (
                                <>
                                    {isTabLoading && <WiredMenuLoading />}
                                    {activeTab === 'monitor' && (
                                        <HandheldWiredMonitorTab
                                            {...monitorTabProps}
                                            errorDetails={errorDetails}
                                            errorInfo={errorInfo}
                                            errorSource={errorDetails ? formatMonitorSource(errorDetails.sourceLabel, errorDetails.sourceId) : ''}
                                            formatSource={formatMonitorSource}
                                            historyRows={filteredHistoryRows}
                                            infoSections={infoSections}
                                            isHistoryOpen={isMonitorHistoryOpen}
                                            isInfoOpen={isMonitorInfoOpen}
                                            severityFilter={severityFilter}
                                            typeFilter={typeFilter}
                                            typeOptions={historyTypeOptions}
                                            onCloseError={() => setErrorDetails(null)}
                                            onCloseHistory={() => setIsMonitorHistoryOpen(false)}
                                            onCloseInfo={() => setIsMonitorInfoOpen(false)}
                                            onOpenHistoryDetails={openErrorDetails}
                                            onSeverityFilterChange={setMonitorHistorySeverityFilter}
                                            onTypeFilterChange={setMonitorHistoryTypeFilter}
                                        />
                                    )}
                                    {activeTab === 'inspection' && <HandheldWiredInspectionTab {...inspection.props} onStartPicking={startPicking} />}
                                    {activeTab === 'variables' && <HandheldWiredVariablesTab {...variablesTabProps} />}
                                    {activeTab === 'settings' && <WiredToolsSettingsTabView onOpenSelfDonation={() => setIsSelfDonationOpen(true)} />}
                                    {activeTab === 'chests' && <WiredChestsTabView />}
                                    {activeTab === 'share' && <WiredShareTabView />}
                                </>
                            )}
                        </HandheldWiredToolsView>
                    </>
                )}
                {roomWindows}
            </NativeTextTree>
        );

    return (
        <NativeTextTree>
            {isVisible && (
                <>
                    <WiredVariableHighlightOverlays />
                    <OctaneCardView
                        handheldScale={HANDHELD_MIN_FRAME_SCALE}
                        handheldPeek={{ label: title }}
                        className="octane-wired-menu min-w-130 max-w-130"
                        theme="primary-slim"
                        uniqueKey="wired-creator-tools"
                        windowPosition={DraggableWindowPosition.TOP_LEFT}
                    >
                        <OctaneCardHeaderView headerText={title} onCloseClick={() => setIsVisible(false)} />
                        <OctaneCardTabsView justifyContent="start">
                            {TABS.map((tab) => (
                                <OctaneCardTabsItemView key={tab.key} isActive={activeTab === tab.key} onClick={() => setActiveTab(tab.key)}>
                                    <Text>{tabLabel(tab)}</Text>
                                </OctaneCardTabsItemView>
                            ))}
                        </OctaneCardTabsView>
                        <WiredMenuHeader title={localizeWithFallback(wiredMenuTitleKey(activeTab), tabLabel(openTab))} />
                        <OctaneCardContentView className="relative text-black bg-[#e9e6d9]" gap={3}>
                            {activeTab === 'monitor' && <WiredMonitorTabView {...monitorTabProps} />}
                            {activeTab === 'inspection' && <WiredInspectionTabView {...inspection.props} />}
                            {activeTab === 'variables' && <WiredVariablesTabView {...variablesTabProps} />}
                            {activeTab === 'settings' && <WiredToolsSettingsTabView onOpenSelfDonation={() => setIsSelfDonationOpen(true)} />}
                            {activeTab === 'chests' && <WiredChestsTabView />}
                            {activeTab === 'share' && <WiredShareTabView />}
                            {isTabLoading && <WiredMenuLoading />}
                        </OctaneCardContentView>
                    </OctaneCardView>
                    {activeTab === 'monitor' && isMonitorHistoryOpen && (
                        <WiredMonitorHistoryView
                            rows={filteredHistoryRows}
                            severityFilter={severityFilter}
                            typeFilter={typeFilter}
                            typeOptions={historyTypeOptions}
                            onClose={() => setIsMonitorHistoryOpen(false)}
                            onOpenDetails={openErrorDetails}
                            onSeverityFilterChange={setMonitorHistorySeverityFilter}
                            onTypeFilterChange={setMonitorHistoryTypeFilter}
                        />
                    )}
                    {activeTab === 'monitor' && isMonitorInfoOpen && (
                        <WiredMonitorInfoView sections={infoSections} onClose={() => setIsMonitorInfoOpen(false)} />
                    )}
                </>
            )}
            {roomWindows}
            {!!roomSession && errorInfo && <WiredMonitorErrorView details={errorDetails} info={errorInfo} onClose={() => setErrorDetails(null)} />}
        </NativeTextTree>
    );
};
