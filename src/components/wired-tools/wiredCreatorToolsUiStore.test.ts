import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyMonitorSnapshot } from './WiredCreatorTools.helpers';
import { useWiredCreatorToolsUiStore } from './wiredCreatorToolsUiStore';

const INITIAL = useWiredCreatorToolsUiStore.getInitialState();
const store = () => useWiredCreatorToolsUiStore.getState();

describe('useWiredCreatorToolsUiStore', () => {
    beforeEach(() => {
        useWiredCreatorToolsUiStore.setState({ ...INITIAL, monitorSnapshot: createEmptyMonitorSnapshot() }, true);
    });

    describe('setIsVisible', () => {
        it('accepts a direct boolean', () => {
            useWiredCreatorToolsUiStore.getState().setIsVisible(true);
            expect(useWiredCreatorToolsUiStore.getState().isVisible).toBe(true);
        });

        it('accepts a functional updater (toggle pattern)', () => {
            useWiredCreatorToolsUiStore.getState().setIsVisible((prev) => !prev);
            expect(useWiredCreatorToolsUiStore.getState().isVisible).toBe(true);

            useWiredCreatorToolsUiStore.getState().setIsVisible((prev) => !prev);
            expect(useWiredCreatorToolsUiStore.getState().isVisible).toBe(false);
        });
    });

    describe('setActiveTab', () => {
        it('switches the active tab', () => {
            useWiredCreatorToolsUiStore.getState().setActiveTab('variables');
            expect(useWiredCreatorToolsUiStore.getState().activeTab).toBe('variables');

            useWiredCreatorToolsUiStore.getState().setActiveTab('inspection');
            expect(useWiredCreatorToolsUiStore.getState().activeTab).toBe('inspection');
        });
    });

    describe('setInspectionType / setVariablesType', () => {
        it('updates the inspection element type', () => {
            useWiredCreatorToolsUiStore.getState().setInspectionType('user');
            expect(useWiredCreatorToolsUiStore.getState().inspectionType).toBe('user');
        });

        it('updates the variables element type (including context)', () => {
            useWiredCreatorToolsUiStore.getState().setVariablesType('context');
            expect(useWiredCreatorToolsUiStore.getState().variablesType).toBe('context');
        });
    });

    describe('modal/popover flags', () => {
        it('setIsMonitorHistoryOpen toggles the history modal flag', () => {
            useWiredCreatorToolsUiStore.getState().setIsMonitorHistoryOpen(true);
            expect(useWiredCreatorToolsUiStore.getState().isMonitorHistoryOpen).toBe(true);

            useWiredCreatorToolsUiStore.getState().setIsMonitorHistoryOpen(false);
            expect(useWiredCreatorToolsUiStore.getState().isMonitorHistoryOpen).toBe(false);
        });

        it('setIsMonitorInfoOpen toggles the info modal flag', () => {
            useWiredCreatorToolsUiStore.getState().setIsMonitorInfoOpen(true);
            expect(useWiredCreatorToolsUiStore.getState().isMonitorInfoOpen).toBe(true);
        });
    });

    describe('monitor history filters', () => {
        it('setMonitorHistorySeverityFilter narrows to ERROR / WARNING / ALL', () => {
            useWiredCreatorToolsUiStore.getState().setMonitorHistorySeverityFilter('ERROR');
            expect(useWiredCreatorToolsUiStore.getState().monitorHistorySeverityFilter).toBe('ERROR');

            useWiredCreatorToolsUiStore.getState().setMonitorHistorySeverityFilter('WARNING');
            expect(useWiredCreatorToolsUiStore.getState().monitorHistorySeverityFilter).toBe('WARNING');

            useWiredCreatorToolsUiStore.getState().setMonitorHistorySeverityFilter('ALL');
            expect(useWiredCreatorToolsUiStore.getState().monitorHistorySeverityFilter).toBe('ALL');
        });

        it('setMonitorHistoryTypeFilter stores an arbitrary type label', () => {
            useWiredCreatorToolsUiStore.getState().setMonitorHistoryTypeFilter('FurnitureRuntime');
            expect(useWiredCreatorToolsUiStore.getState().monitorHistoryTypeFilter).toBe('FurnitureRuntime');
        });
    });

    describe('the windows beside the menu', () => {
        const variable = { variableId: '1:5', name: 'score', hasValue: true, type: 'user' as const, isPersisted: true };
        const holder = { type: 'user' as const, entityId: 7, entityName: 'Test 1', categoryLabel: 'Habbo', isPersisted: true };

        it('counts every request, so an open window starts again and comes to the front', () => {
            store().openRoomLogs();
            store().openRoomLogs();
            expect(store()).toMatchObject({ isRoomLogsOpen: true, roomLogsRequest: 2 });

            store().closeRoomLogs();
            expect(store().isRoomLogsOpen).toBe(false);

            store().openManagedVariable(variable);
            store().openManagedVariable(variable);
            expect(store()).toMatchObject({ managedVariable: variable, managedVariableRequest: 2 });

            store().openManagedHolder(holder);
            expect(store()).toMatchObject({ managedHolder: holder, managedHolderRequest: 1 });
        });

        it('stay when the menu closes and go when the room is left', () => {
            store().setIsVisible(true);
            store().openRoomLogs();
            store().openManagedVariable(variable);
            store().openManagedHolder(holder);
            store().setIsVisible(false);
            expect(store()).toMatchObject({ isRoomLogsOpen: true, managedVariable: variable, managedHolder: holder });

            store().setIsVisible(true);
            store().setKeepSelected(true);
            store().setIsVariableHighlightActive(true);
            store().leaveRoom();
            expect(store()).toMatchObject({
                isVisible: false,
                isRoomLogsOpen: false,
                managedVariable: null,
                managedHolder: null,
                keepSelected: false,
                isVariableHighlightActive: false
            });
        });
    });

    describe('monitorSnapshot', () => {
        it('setMonitorSnapshot replaces the snapshot with the server payload shape', () => {
            const next = {
                ...createEmptyMonitorSnapshot(),
                usageCurrentWindow: 7,
                usageLimitPerWindow: 10,
                isHeavy: true,
                averageExecutionMs: 42
            };

            useWiredCreatorToolsUiStore.getState().setMonitorSnapshot(next);

            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot).toEqual(next);
            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot.isHeavy).toBe(true);
        });

        it('resetMonitorSnapshot returns a fresh empty snapshot (new reference)', () => {
            const populated = {
                ...createEmptyMonitorSnapshot(),
                usageCurrentWindow: 5,
                logs: [{ latestReason: '', latestSourceId: 0, latestSourceLabel: '', type: 'foo' }],
                history: [{ occurredAtSeconds: 0, reason: '', sourceId: 0, sourceLabel: '', severity: 'ERROR', type: 'foo' }]
            };
            useWiredCreatorToolsUiStore.getState().setMonitorSnapshot(populated);

            useWiredCreatorToolsUiStore.getState().resetMonitorSnapshot();

            const cleared = useWiredCreatorToolsUiStore.getState().monitorSnapshot;
            expect(cleared).toEqual(createEmptyMonitorSnapshot());
            expect(cleared).not.toBe(populated);
            expect(cleared.logs).toEqual([]);
            expect(cleared.history).toEqual([]);
        });

        it('AIR room stats (1891) arrive on their own and survive the next monitor packet', () => {
            const roomStats = {
                usage: 120,
                usageLimit: 500,
                isHeavy: false,
                floorCount: 12,
                floorLimit: 2500,
                wallCount: 3,
                wallLimit: 4000,
                permanentFurniVariables: 1,
                permanentFurniVariablesLimit: 23,
                permanentUserVariables: 2,
                permanentUserVariablesLimit: 93,
                permanentGlobalVariables: 3,
                permanentGlobalVariablesLimit: 70
            };

            useWiredCreatorToolsUiStore.getState().setMonitorRoomStats(roomStats);
            useWiredCreatorToolsUiStore.getState().setMonitorSnapshot({ ...createEmptyMonitorSnapshot(), usageCurrentWindow: 9 });

            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot.usageCurrentWindow).toBe(9);
            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot.roomStats).toEqual(roomStats);

            useWiredCreatorToolsUiStore.getState().resetMonitorSnapshot();

            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot.roomStats).toBeNull();
        });

        it('AIR error list (15) arrives on its own and survives the next monitor packet', () => {
            const errors = [{ errorId: 4, name: 'KILLED', category: 'ERROR', amount: 2, latestOccurredAtMs: 1000 }];

            useWiredCreatorToolsUiStore.getState().setMonitorErrorLogs(errors);
            useWiredCreatorToolsUiStore.getState().setMonitorSnapshot({ ...createEmptyMonitorSnapshot(), usageCurrentWindow: 4 });

            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot.usageCurrentWindow).toBe(4);
            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot.errors).toEqual(errors);

            useWiredCreatorToolsUiStore.getState().resetMonitorSnapshot();

            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot.errors).toEqual([]);
        });

        it('the snapshot persists across the panel close/reopen lifecycle (UI flag flip)', () => {
            // Server pushed a non-empty snapshot while the panel was open.
            const payload = { ...createEmptyMonitorSnapshot(), usageCurrentWindow: 3 };
            useWiredCreatorToolsUiStore.getState().setMonitorSnapshot(payload);

            // User closes the panel — UI flag flips, snapshot should NOT reset.
            useWiredCreatorToolsUiStore.getState().setIsVisible(false);

            // User reopens — the last-known stats are still there.
            useWiredCreatorToolsUiStore.getState().setIsVisible(true);

            expect(useWiredCreatorToolsUiStore.getState().monitorSnapshot.usageCurrentWindow).toBe(3);
        });
    });

    describe('inspection selection', () => {
        const furniSelection = {
            objectId: 42,
            category: 10,
            info: { id: 42, name: 'sofa', description: '', image: null } as never
        };
        it('setSelectedFurni stores the picked furni selection', () => {
            useWiredCreatorToolsUiStore.getState().setSelectedFurni(furniSelection);

            expect(useWiredCreatorToolsUiStore.getState().selectedFurni).toEqual(furniSelection);
        });

        it('setSelectedFurni(null) clears the selection (deselect path)', () => {
            useWiredCreatorToolsUiStore.getState().setSelectedFurni(furniSelection);
            useWiredCreatorToolsUiStore.getState().setSelectedFurni(null);

            expect(useWiredCreatorToolsUiStore.getState().selectedFurni).toBeNull();
        });

        it('another type starts with nothing selected; the same type keeps it', () => {
            store().setSelectedFurni(furniSelection);
            store().setInspectionType('furni');
            expect(store().selectedFurni).toEqual(furniSelection);

            store().setInspectionType('user');
            expect(store().selectedFurni).toBeNull();
        });

        it('the selection persists across the panel close/reopen lifecycle', () => {
            useWiredCreatorToolsUiStore.getState().setSelectedFurni(furniSelection);
            useWiredCreatorToolsUiStore.getState().setIsVisible(false);
            useWiredCreatorToolsUiStore.getState().setIsVisible(true);

            expect(useWiredCreatorToolsUiStore.getState().selectedFurni).toEqual(furniSelection);
        });
    });

    describe('variable highlight', () => {
        const overlay = { itemId: 1, key: 'foo', x: 100, y: 200, screenX: 100, screenY: 200, value: '42', objectId: 7, category: 10 } as never;

        it('setIsVariableHighlightActive accepts a direct boolean and a toggle updater', () => {
            useWiredCreatorToolsUiStore.getState().setIsVariableHighlightActive(true);
            expect(useWiredCreatorToolsUiStore.getState().isVariableHighlightActive).toBe(true);

            useWiredCreatorToolsUiStore.getState().setIsVariableHighlightActive((prev) => !prev);
            expect(useWiredCreatorToolsUiStore.getState().isVariableHighlightActive).toBe(false);

            useWiredCreatorToolsUiStore.getState().setIsVariableHighlightActive((prev) => !prev);
            expect(useWiredCreatorToolsUiStore.getState().isVariableHighlightActive).toBe(true);
        });

        it('setVariableHighlightOverlays replaces the overlay array', () => {
            useWiredCreatorToolsUiStore.getState().setVariableHighlightOverlays([overlay]);
            expect(useWiredCreatorToolsUiStore.getState().variableHighlightOverlays).toEqual([overlay]);

            useWiredCreatorToolsUiStore.getState().setVariableHighlightOverlays([]);
            expect(useWiredCreatorToolsUiStore.getState().variableHighlightOverlays).toEqual([]);
        });

        it('the highlight survives a panel close/reopen lifecycle', () => {
            useWiredCreatorToolsUiStore.getState().setIsVariableHighlightActive(true);
            useWiredCreatorToolsUiStore.getState().setVariableHighlightOverlays([overlay]);

            useWiredCreatorToolsUiStore.getState().setIsVisible(false);
            useWiredCreatorToolsUiStore.getState().setIsVisible(true);

            expect(useWiredCreatorToolsUiStore.getState().isVariableHighlightActive).toBe(true);
            expect(useWiredCreatorToolsUiStore.getState().variableHighlightOverlays).toEqual([overlay]);
        });
    });

    describe('variable-key records', () => {
        it('setSelectedVariableKeys preserves untouched keys when patching a single type', () => {
            useWiredCreatorToolsUiStore.getState().setSelectedVariableKeys((prev) => ({ ...prev, furni: '@state', user: 'level' }));
            useWiredCreatorToolsUiStore.getState().setSelectedVariableKeys((prev) => ({ ...prev, context: 'hotel.uptime' }));

            expect(useWiredCreatorToolsUiStore.getState().selectedVariableKeys).toEqual({
                furni: '@state',
                user: 'level',
                global: '',
                context: 'hotel.uptime'
            });
        });

        it('setSelectedVariableKeys accepts a direct record (definition-sync write path)', () => {
            useWiredCreatorToolsUiStore.getState().setSelectedVariableKeys({
                furni: '~teleport.target_id',
                user: 'username',
                global: 'hotel.uptime',
                context: 'event.type'
            });

            expect(useWiredCreatorToolsUiStore.getState().selectedVariableKeys.furni).toBe('~teleport.target_id');
            expect(useWiredCreatorToolsUiStore.getState().selectedVariableKeys.context).toBe('event.type');
        });

        it('variable-key records persist across the panel close/reopen lifecycle', () => {
            useWiredCreatorToolsUiStore.getState().setSelectedVariableKeys((prev) => ({ ...prev, furni: '@state' }));

            useWiredCreatorToolsUiStore.getState().setIsVisible(false);
            useWiredCreatorToolsUiStore.getState().setIsVisible(true);

            expect(useWiredCreatorToolsUiStore.getState().selectedVariableKeys.furni).toBe('@state');
        });
    });
});
