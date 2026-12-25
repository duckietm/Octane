import { type FC, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { localizeWithFallback } from '../../../api';
import { Button, Flex, Text } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NumberInput } from '../../../common/NumberInput';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { SuggestInput } from '../../../common/SuggestInput';
import { TabBar, TabBarTab } from '../../../common/TabBar';
import { ToggleButton } from '../../../common/ToggleButton';
import { Hint } from '../../../common/Tooltip';
import type { CatalogRef, FurniDetail, FurniItem } from '../../../hooks/furni-editor';
import { type AssetPresence, type AssetPresenceReport, checkAssetPresence } from '../furniAssetPresence';
import { readAssetStateCount } from '../furniAssetStates';
import {
    expectationsForType,
    multiheightMismatch,
    type RelatedRow,
    relateRows,
    type Suggestion,
    spriteIdMismatch,
    suggestFromFurnidata,
    suggestFromSiblings,
    suggestInteractionType
} from '../furniEditorSuggestions';
import {
    type EditField,
    type EditForm,
    editableForm,
    FIELD_GROUP,
    FIELD_LABELS,
    formatPrice,
    formatValue,
    GROUPS,
    type GroupId,
    JUMP_FIELD_LABELS,
    PERM_GROUPS,
    validateForm
} from './FurniEditorEditForm';
import { ConfirmModal, CopyValue, FurniPreview, InteractionTypePicker, Section, Tip } from './FurniEditorEditParts';

interface FurniEditorEditViewProps {
    item: FurniDetail;
    catalogItems: CatalogRef[];
    furniDataEntry: Record<string, unknown> | null;
    furniDataDiagnostic: Record<string, unknown> | null;
    interactions: string[];
    relatedItems: FurniItem[];
    loading: boolean;
    onUpdate: (id: number, fields: Record<string, unknown>) => void;
    onDelete: (id: number) => void;
    onBack: () => void;
    onUpdateFurnidata: (id: number, name: string, description: string) => void;
    onRevertFurnidata: (id: number) => void;
    onUpdateFurnidataStructure: (id: number, structure: Record<string, number | boolean>) => void;
    onSyncPublicName: (id: number, name: string) => void;
    onImportText: (id: number) => void;
    importResult: { found: boolean; name: string; description: string; classname: string; nonce: number } | null;
}

export const FurniEditorEditView: FC<FurniEditorEditViewProps> = (props) => {
    const uid = useId();
    const {
        item,
        catalogItems,
        furniDataEntry,
        furniDataDiagnostic,
        interactions,
        relatedItems,
        loading,
        onUpdate,
        onDelete,
        onBack,
        onUpdateFurnidata,
        onRevertFurnidata,
        onUpdateFurnidataStructure,
        onSyncPublicName,
        onImportText,
        importResult
    } = props;
    const saveRef = useRef<() => void>(null);

    const stored = useMemo(() => editableForm(item), [item]);
    const [form, setForm] = useState<EditForm>(stored);

    const [group, setGroup] = useState<GroupId>('names');
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [confirmSave, setConfirmSave] = useState(false);
    const [confirmBack, setConfirmBack] = useState(false);
    const [furniName, setFurniName] = useState('');
    const [furniDescription, setFurniDescription] = useState('');
    const [confirmFurnidata, setConfirmFurnidata] = useState(false);
    const [importNote, setImportNote] = useState('');
    const appliedImportNonce = useRef(0);

    useEffect(() => {
        if (!item) return;

        setForm(stored);
        setShowDeleteDialog(false);
        setConfirmSave(false);
        setConfirmBack(false);
        setFurniName(String(furniDataEntry?.name ?? ''));
        setFurniDescription(String(furniDataEntry?.description ?? ''));
        setConfirmFurnidata(false);
        setImportNote('');
    }, [item, stored, furniDataEntry]);

    const setField = useCallback(<K extends EditField>(key: K, value: EditForm[K]) => {
        setForm((prev) => ({ ...prev, [key]: value }));
    }, []);

    const changedFields = useMemo(() => (Object.keys(stored) as EditField[]).filter((key) => form[key] !== stored[key]), [form, stored]);
    const isDirty = changedFields.length > 0;
    const isChanged = useCallback((field: EditField) => form[field] !== stored[field], [form, stored]);

    const validation = useMemo(() => validateForm(form), [form]);

    // The server lists the interaction types it has a class for; a stored type
    // outside that list is one the item manager silently maps to default, and
    // one the server now refuses to save, so the select keeps it visible and flags it.
    const interactionUnregistered = useMemo(() => {
        const type = form.interactionType.trim().toLowerCase();
        return type !== '' && !interactions.some((known) => known.toLowerCase() === type);
    }, [form.interactionType, interactions]);
    const isValid = useMemo(() => Object.keys(validation).length === 0, [validation]);

    // Most classnames carry their interaction type: wired boxes are named after
    // it, and many furni start with or contain a registered type. Offer that as
    // a one-click suggestion whenever it differs from what is stored.
    const suggestedType = useMemo(() => {
        const match = suggestInteractionType(item.itemName, interactions);
        if (!match || match.type.toLowerCase() === form.interactionType.trim().toLowerCase()) return null;
        return match;
    }, [item.itemName, interactions, form.interactionType]);

    const changedByGroup = useMemo(() => {
        const counts: Record<GroupId, number> = { names: 0, behaviour: 0, placement: 0, catalogue: 0, data: 0 };
        for (const field of changedFields) counts[FIELD_GROUP[field]] += 1;
        return counts;
    }, [changedFields]);

    const invalidByGroup = useMemo(() => {
        const flags: Record<GroupId, boolean> = { names: false, behaviour: false, placement: false, catalogue: false, data: false };
        for (const field of Object.keys(validation) as EditField[]) flags[FIELD_GROUP[field]] = true;
        return flags;
    }, [validation]);

    // Furnidata name editing only works when the furni has a matching furnidata
    // entry: the server writer is edit-only and refuses classnames absent from
    // furnidata (pets, custom items, …). furniDataEntry is the entry resolved by
    // the server (by id); guard on it + a classname match so we never trigger the
    // cryptic "Classname not found in furnidata" error on save.
    const furnidataEditable = useMemo(() => {
        if (!furniDataEntry) return false;
        const cn = String((furniDataEntry as { classname?: unknown }).classname ?? '')
            .trim()
            .toLowerCase();
        const itemCn = String(item?.itemName ?? '')
            .trim()
            .toLowerCase();
        return cn ? cn === itemCn : true;
    }, [furniDataEntry, item]);

    // No furnidata entry at all → the editor can CREATE one (the server upserts:
    // it builds a complete entry from items_base on save). Distinct from the
    // classname-mismatch case (an entry resolved by id but for a different
    // classname), which stays locked to avoid an id collision.
    const furnidataCreatable = useMemo(() => !furniDataEntry, [furniDataEntry]);

    // Show a one-click "sync" when the DB public_name is empty but the (matching)
    // furnidata entry already has a name — fills items_base.public_name from the
    // stored furnidata name so the DB fallback stops being blank.
    const canSyncPublicName = useMemo(
        () => furnidataEditable && !String(item.publicName ?? '').trim() && !!String(furniDataEntry?.name ?? '').trim(),
        [furnidataEditable, item.publicName, furniDataEntry]
    );

    // True only when the name/description actually differ from the stored furnidata
    // entry. Used to gate the Save button: saving an unchanged value makes the
    // server writer return false, which the handler misreports as "Classname not
    // found in furnidata" — so we never let an unchanged save fire.
    const furnidataDirty = useMemo(
        () => furniName !== String(furniDataEntry?.name ?? '') || furniDescription !== String(furniDataEntry?.description ?? ''),
        [furniName, furniDescription, furniDataEntry]
    );

    // Rows the line probe brought back, split into the furni of the same line
    // and the rows that duplicate this classname or sprite id.
    const related = useMemo(() => relateRows(relatedItems, item), [relatedItems, item]);
    const duplicates = useMemo(() => {
        const byId = new Map<number, RelatedRow>();
        for (const row of [...related.duplicateNames, ...related.duplicateSprites]) byId.set(row.id, row);
        return [...byId.values()];
    }, [related]);
    const openFurni = useCallback((spriteId: number) => window.dispatchEvent(new CustomEvent('furni-editor:open', { detail: { spriteId } })), []);

    // The asset's own state count, read once the room engine has the furni
    // loaded (the preview triggers that). Retried a few times because the load
    // is asynchronous and the loader has no completion hook the client can use.
    const [assetStates, setAssetStates] = useState<number | null>(null);
    useEffect(() => {
        setAssetStates(null);
        let tries = 0;
        let handle = 0;
        const attempt = () => {
            const count = readAssetStateCount(item.itemName);
            if (count !== null) {
                setAssetStates(count);
                return;
            }
            if (++tries < 8) handle = window.setTimeout(attempt, 700);
        };
        attempt();
        return () => window.clearTimeout(handle);
    }, [item.itemName]);

    // Everything the editor can propose from data it already has. Furnidata is
    // trusted only when its entry matches this classname; the type table and
    // the asset count apply to whatever type is in the form right now.
    const { suggestions, warnings } = useMemo(() => {
        const all: Suggestion[] = furnidataEditable ? suggestFromFurnidata(furniDataEntry, form) : [];
        const typed = expectationsForType(form);
        all.push(...typed.suggestions);
        for (const s of suggestFromSiblings(related.siblings, form)) {
            if (!all.some((existing) => existing.field === s.field)) all.push(s);
        }
        if (assetStates !== null && assetStates > 0 && assetStates !== form.interactionModesCount) {
            const alreadyFromType = typed.suggestions.some((s) => s.field === 'interactionModesCount' && s.value === assetStates);
            if (!alreadyFromType) all.push({ field: 'interactionModesCount', value: assetStates, reason: `asset defines ${assetStates} states` });
        }
        const warnings = [...typed.warnings];
        const mh = multiheightMismatch(form, assetStates);
        if (mh) warnings.push(mh);
        return { suggestions: all, warnings };
    }, [furnidataEditable, furniDataEntry, form, assetStates, related.siblings]);

    // A furnidata entry found by classname but carrying another id: the room
    // resolves the sprite through that id, so it draws a different furni.
    const furnidataIdMismatch = useMemo(
        () => (furnidataEditable ? spriteIdMismatch(furniDataEntry, item.spriteId) : null),
        [furnidataEditable, furniDataEntry, item.spriteId]
    );

    // Whether the icon and the bundle actually exist where the renderer looks.
    const [assets, setAssets] = useState<AssetPresenceReport | null>(null);
    useEffect(() => {
        setAssets(null);
        const controller = new AbortController();
        void checkAssetPresence(item.itemName, controller.signal).then((report) => {
            if (!controller.signal.aborted) setAssets(report);
        });
        return () => controller.abort();
    }, [item.itemName]);

    // The values a save replaced, kept so one click can put them back into
    // the form while the sheet stays open. Cleared when another furni opens.
    const [lastSave, setLastSave] = useState<{ id: number; previous: EditForm } | null>(null);
    const undoAvailable = lastSave !== null && lastSave.id === item.id && (Object.keys(stored) as EditField[]).some((k) => stored[k] !== lastSave.previous[k]);
    const undoLastSave = useCallback(() => {
        if (lastSave) setForm(lastSave.previous);
    }, [lastSave]);

    // Fields whose change reshapes furni already standing in rooms.
    const placementFields: EditField[] = ['width', 'length', 'stackHeight', 'allowWalk', 'allowStack', 'allowSit', 'allowLay'];

    const applySuggestion = useCallback((s: Suggestion) => setForm((prev) => ({ ...prev, [s.field]: s.value })), []);
    const applyAllSuggestions = useCallback(
        () => setForm((prev) => ({ ...prev, ...Object.fromEntries(suggestions.map((s) => [s.field, s.value])) })),
        [suggestions]
    );

    const furnidataMissReason = useMemo(() => {
        const reason = String(furniDataDiagnostic?.reason ?? '');
        return reason || 'not_found';
    }, [furniDataDiagnostic]);

    const furnidataSourcePath = String(furniDataDiagnostic?.sourcePath ?? '');

    // Apply an "Import from Habbo" result into the editable fields (review then Save).
    useEffect(() => {
        if (!importResult || importResult.nonce === appliedImportNonce.current) return;
        appliedImportNonce.current = importResult.nonce;

        // Ignore a result that belongs to a different furni (user navigated away).
        if (
            importResult.classname &&
            importResult.classname.trim().toLowerCase() !==
                String(item?.itemName ?? '')
                    .trim()
                    .toLowerCase()
        )
            return;

        if (importResult.found) {
            setFurniName(importResult.name);
            setFurniDescription(importResult.description);
            setImportNote(localizeWithFallback('octane.furni_editor.imported_from_habbo_review_and_save', 'Imported from Habbo — review and Save'));
        } else {
            setImportNote(localizeWithFallback('octane.furni_editor.not_found_on_habbo_for_this', 'Not found on Habbo for this classname'));
        }
    }, [importResult, item]);

    // Save opens a diff of the changed fields; the packet only fires on Confirm.
    const handleSave = useCallback(() => {
        if (!isValid || !isDirty) return;

        setConfirmSave(true);
    }, [isValid, isDirty]);

    const handleSaveConfirm = useCallback(() => {
        setConfirmSave(false);
        setLastSave({ id: item.id, previous: stored });
        onUpdate(item.id, form);
    }, [item, form, stored, onUpdate]);

    // Expose save for keyboard shortcut
    saveRef.current = handleSave;

    const handleBack = useCallback(() => {
        if (isDirty) {
            setConfirmBack(true);
            return;
        }

        onBack();
    }, [isDirty, onBack]);

    const handleDiscard = useCallback(() => setForm(stored), [stored]);
    const closeSave = useCallback(() => setConfirmSave(false), []);
    const closeBack = useCallback(() => setConfirmBack(false), []);
    const closeDelete = useCallback(() => setShowDeleteDialog(false), []);
    const closeFurnidata = useCallback(() => setConfirmFurnidata(false), []);

    // The reverse of the furnidata chips: when items_base is right and the entry
    // is wrong, push the DB values into the entry. Only fields the entry carries
    // and that differ are offered; the save is confirmed like every other write.
    const [confirmStructure, setConfirmStructure] = useState(false);
    const structureDiff = useMemo(() => {
        if (!furnidataEditable || !furniDataEntry) return [] as { key: string; label: string; from: unknown; to: number | boolean }[];
        const rows: { key: string; label: string; from: unknown; to: number | boolean }[] = [];
        const consider = (key: string, label: string, to: number | boolean) => {
            if (!(key in furniDataEntry)) return;
            const from = furniDataEntry[key];
            if (String(from) !== String(to)) rows.push({ key, label, from, to });
        };
        consider('xdim', 'xdim', stored.width);
        consider('ydim', 'ydim', stored.length);
        consider('height', 'height', stored.stackHeight);
        consider('canstandon', 'canstandon', stored.allowWalk);
        consider('cansiton', 'cansiton', stored.allowSit);
        consider('canlayon', 'canlayon', stored.allowLay);
        return rows;
    }, [furnidataEditable, furniDataEntry, stored]);
    const closeStructure = useCallback(() => setConfirmStructure(false), []);
    const writeStructure = useCallback(() => {
        setConfirmStructure(false);
        onUpdateFurnidataStructure(item.id, Object.fromEntries(structureDiff.map((row) => [row.key, row.to])));
    }, [item.id, structureDiff, onUpdateFurnidataStructure]);

    const handleDeleteConfirm = useCallback(() => {
        onDelete(item.id);
        setShowDeleteDialog(false);
    }, [item, onDelete]);

    // Keyboard shortcuts
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                saveRef.current?.();
            }
        };

        window.addEventListener('keydown', handler);

        return () => window.removeEventListener('keydown', handler);
    }, []);

    // A changed field carries an amber edge until it is saved or discarded, an
    // invalid one a red edge; red wins because it blocks the save.
    const inputClass = (field?: EditField) => {
        const state = field && validation[field] ? ' border-red-400 bg-red-50' : field && isChanged(field) ? ' border-amber-400 bg-amber-50/40' : '';
        return `w-full px-3 py-1.5 text-sm leading-normal rounded-lg border border-slate-300 bg-[#ffffff] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 transition${state}`;
    };
    const labelClass = 'text-[11px] font-medium text-slate-500 mb-1 flex items-center gap-0.5';
    const fieldError = (field: EditField) => validation[field] && <span className="text-[9px] text-red-500">{validation[field]}</span>;

    // Groups stay mounted and only toggle visibility, so a field can be focused
    // right after its group is switched in.
    const jumpToField = useCallback(
        (field: EditField) => {
            setGroup(FIELD_GROUP[field]);
            window.setTimeout(() => document.getElementById(`${uid}-furni-editor-${field}`)?.focus(), 0);
        },
        [uid]
    );

    const [jumpQuery, setJumpQuery] = useState('');
    const handleJump = useCallback(
        (query: string) => {
            setJumpQuery(query);
            const needle = query.trim().toLowerCase();
            if (!needle) return;
            const fields = Object.keys(FIELD_LABELS) as EditField[];
            const match = fields.find((f) => FIELD_LABELS[f].toLowerCase() === needle) ?? fields.find((f) => FIELD_LABELS[f].toLowerCase().startsWith(needle));
            if (!match) return;
            setJumpQuery('');
            jumpToField(match);
        },
        [jumpToField]
    );

    // "was X" next to a changed field's label: one click puts the stored value back.
    const revert = (field: EditField) =>
        isChanged(field) && (
            <Hint content={localizeWithFallback('octane.furni_editor.put_the_stored_value_back', 'Put the stored value back')}>
                <BaseButton
                    type="button"
                    onClick={() => setField(field, stored[field])}
                    aria-label={`Revert ${FIELD_LABELS[field]}`}
                    className="ml-auto inline-flex items-center gap-0.5 text-[9px] font-normal text-amber-600 hover:text-amber-800 transition"
                >
                    <span aria-hidden="true">↺</span> was {formatValue(stored[field])}
                </BaseButton>
            </Hint>
        );

    const chipClass = 'mt-1 inline-flex items-center gap-1 text-[10px] font-medium rounded-md px-2 py-0.5 transition';
    const suggestionChip = (s: Suggestion) => (
        <Hint key={`${s.field}:${String(s.value)}`} content={s.reason}>
            <BaseButton
                type="button"
                onClick={() => applySuggestion(s)}
                aria-label={`Apply ${FIELD_LABELS[s.field]} ${formatValue(s.value)}`}
                className={`${chipClass} text-primary bg-primary/10 border border-primary/20 hover:bg-primary/15 mr-1`}
            >
                <span aria-hidden="true">✦</span> {localizeWithFallback('octane.furni_editor.suggested', 'Suggested:')}{' '}
                <span className="font-mono">{formatValue(s.value)}</span>
                <span className="text-primary/70 font-normal">· {s.reason}</span>
            </BaseButton>
        </Hint>
    );
    const warningChip = (w: { field: EditField; message: string }) => (
        <span key={w.field} role="note" className={`${chipClass} text-amber-700 bg-amber-100 border border-amber-200`}>
            <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" /> {w.message}
        </span>
    );
    const chipsFor = (field: EditField) => (
        <>
            {suggestions.filter((s) => s.field === field).map(suggestionChip)}
            {warnings.filter((w) => w.field === field).map(warningChip)}
        </>
    );

    const groupClass = (id: GroupId) => (group === id ? 'flex flex-col gap-1' : 'hidden');
    const statusRow = 'flex items-center justify-between gap-1 text-[10px] py-1 border-t border-slate-200';
    const statusLink = 'text-primary hover:underline cursor-pointer whitespace-nowrap';

    return (
        <NativeTextTree>
            <div className="h-full min-h-0 grid grid-cols-[176px_minmax(0,1fr)] gap-2">
                {/* Sidebar: who this furni is, what state it is in, and the actions. Never scrolls away. */}
                <aside className="min-h-0 flex flex-col gap-2 bg-[#ffffff] rounded-xl border border-slate-200 shadow-sm p-2 overflow-y-auto">
                    <BaseButton
                        type="button"
                        onClick={handleBack}
                        className="self-start inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-slate-800 transition"
                    >
                        <span aria-hidden="true">‹</span> {localizeWithFallback('octane.furni_editor.back', 'Back')}
                    </BaseButton>
                    <FurniPreview item={item} width={form.width} length={form.length} modes={form.interactionModesCount} />
                    <div className="min-w-0">
                        <div className="flex items-center gap-1">
                            <Text bold className="truncate text-slate-800 text-[13px] leading-tight flex-1 min-w-0">
                                {furniName || item.publicName || item.itemName}
                            </Text>
                            {furnidataEditable ? (
                                <span className="text-[8px] font-semibold text-primary bg-primary/10 rounded px-1 py-px">LIVE</span>
                            ) : furnidataCreatable ? (
                                <span className="text-[8px] font-semibold text-emerald-700 bg-emerald-100 rounded px-1 py-px">NEW</span>
                            ) : (
                                <span className="text-[8px] font-semibold text-amber-700 bg-amber-100 rounded px-1 py-px">LOCKED</span>
                            )}
                        </div>
                        <CopyValue value={`${item.itemName} · #${item.id} · s${item.spriteId}`} compact />
                    </div>
                    <div>
                        <div className={statusRow}>
                            <span className="text-slate-500">{localizeWithFallback('octane.furni_editor.type', 'Type')}</span>
                            <span className="text-slate-700">{item.type === 's' ? 'Floor' : 'Wall'}</span>
                        </div>
                        <div className={statusRow}>
                            <span className="text-slate-500">{localizeWithFallback('octane.furni_editor.catalogue', 'Catalogue')}</span>
                            <BaseButton type="button" className={statusLink} onClick={() => setGroup('catalogue')}>
                                {catalogItems.length === 0 ? 'not listed' : `${catalogItems.length} offer${catalogItems.length === 1 ? '' : 's'}`} ›
                            </BaseButton>
                        </div>
                        <div className={statusRow}>
                            <span className="text-slate-500">{localizeWithFallback('octane.furni_editor.placed_in_rooms', 'Placed in rooms')}</span>
                            <span className={item.usageCount > 0 ? 'text-emerald-700' : 'text-slate-400'}>{item.usageCount}</span>
                        </div>
                        {(suggestions.length > 0 || warnings.length > 0) && (
                            <div className={`${statusRow} text-primary`}>
                                <BaseButton type="button" className={statusLink} onClick={() => jumpToField((suggestions[0] ?? warnings[0]).field)}>
                                    {suggestions.length > 0
                                        ? `${suggestions.length} suggestion${suggestions.length === 1 ? '' : 's'}`
                                        : `${warnings.length} warning${warnings.length === 1 ? '' : 's'}`}{' '}
                                    ›
                                </BaseButton>
                                {suggestions.length > 1 && (
                                    <BaseButton type="button" className={statusLink} onClick={applyAllSuggestions}>
                                        {localizeWithFallback('octane.furni_editor.apply_all', 'apply all')}
                                    </BaseButton>
                                )}
                            </div>
                        )}
                        {duplicates.length > 0 && (
                            <div className={`${statusRow} text-amber-700`} role="note">
                                <span>
                                    {duplicates.length} duplicate{duplicates.length === 1 ? '' : 's'}
                                </span>
                                <BaseButton type="button" className={statusLink} onClick={() => setGroup('data')}>
                                    {localizeWithFallback('octane.furni_editor.see', 'see ›')}
                                </BaseButton>
                            </div>
                        )}
                        {related.siblings.length > 0 && (
                            <div className={statusRow}>
                                <span className="text-slate-500">{localizeWithFallback('octane.furni_editor.same_line', 'Same line')}</span>
                                <BaseButton type="button" className={statusLink} onClick={() => setGroup('data')}>
                                    {related.siblings.length} furni ›
                                </BaseButton>
                            </div>
                        )}
                        {furnidataIdMismatch !== null && (
                            <div className={`${statusRow} text-amber-700`} role="note">
                                <span
                                    title={`furnidata id ${furnidataIdMismatch}, sprite id ${item.spriteId}: rooms draw the furni that owns id ${furnidataIdMismatch}`}
                                >
                                    {localizeWithFallback(
                                        'octane.furni_editor.furnidata_id_differs_from_sprite',
                                        'Furnidata id %id% ≠ sprite',
                                        ['id'],
                                        [String(furnidataIdMismatch)]
                                    )}
                                </span>
                                <BaseButton type="button" className={statusLink} onClick={() => setGroup('data')}>
                                    {localizeWithFallback('octane.furni_editor.see', 'see ›')}
                                </BaseButton>
                            </div>
                        )}
                        <div className={statusRow}>
                            <span className="text-slate-500">{localizeWithFallback('octane.furni_editor.assets', 'Assets')}</span>
                            <span
                                className="flex items-center gap-1.5"
                                aria-label={assets ? `icon ${assets.icon}, bundle ${assets.bundle}` : 'checking assets'}
                                role="img"
                            >
                                {(['icon', 'bundle'] as const).map((kind) => {
                                    const state: AssetPresence | 'checking' = assets ? assets[kind] : 'checking';
                                    const tone = state === 'present' ? 'bg-[#10b981]' : state === 'missing' ? 'bg-[#ef4444]' : 'bg-slate-300';
                                    const url = assets ? (kind === 'icon' ? assets.iconUrl : assets.bundleUrl) : '';
                                    return (
                                        <span
                                            key={kind}
                                            className="inline-flex items-center gap-0.5"
                                            title={url ? `${kind} ${state}: ${url}` : `${kind} ${state}`}
                                        >
                                            <span className={`w-1.5 h-1.5 rounded-full ${tone}`} />
                                            <span className={state === 'missing' ? 'text-red-600' : 'text-slate-600'}>{kind}</span>
                                        </span>
                                    );
                                })}
                            </span>
                        </div>
                        {interactionUnregistered && (
                            <div className={`${statusRow} text-amber-700`}>
                                <span>{localizeWithFallback('octane.furni_editor.type_has_no_class', 'Type has no class')}</span>
                                <BaseButton type="button" className={statusLink} onClick={() => setGroup('behaviour')}>
                                    {localizeWithFallback('octane.furni_editor.fix', 'fix ›')}
                                </BaseButton>
                            </div>
                        )}
                        <div className={`${statusRow} border-b`}>
                            <span className="text-slate-500">{localizeWithFallback('octane.furni_editor.furnidata', 'Furnidata')}</span>
                            <BaseButton type="button" className={statusLink} onClick={() => setGroup('data')}>
                                {furnidataMissReason === 'not_found' && !furniDataEntry
                                    ? 'missing'
                                    : furnidataEditable
                                      ? 'resolved'
                                      : furnidataMissReason.replace(/_/g, ' ')}{' '}
                                ›
                            </BaseButton>
                        </div>
                    </div>
                    {isDirty && (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 px-2 py-1.5 text-[10px] text-amber-800">
                            <div className="font-medium">
                                {changedFields.length} unsaved change{changedFields.length === 1 ? '' : 's'}
                            </div>
                            <ul className="mt-0.5 space-y-px leading-snug">
                                {changedFields.map((field) => (
                                    <li key={field} className="truncate">
                                        <BaseButton type="button" className="text-amber-700 hover:underline" onClick={() => jumpToField(field)}>
                                            {FIELD_LABELS[field]}
                                        </BaseButton>{' '}
                                        · {formatValue(stored[field])} → {formatValue(form[field])}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <div className="mt-auto flex flex-col gap-1">
                        <Button variant="success" disabled={loading || !isValid || !isDirty} onClick={handleSave} className="w-full">
                            {loading
                                ? 'Saving...'
                                : isDirty
                                  ? localizeWithFallback(
                                        'octane.furni_editor.save_changed_fields',
                                        'Save (%changed_fields%)',
                                        ['changed_fields'],
                                        [String(changedFields.length)]
                                    )
                                  : 'Save'}
                        </Button>
                        <div className="flex gap-1">
                            {isDirty && (
                                <Button variant="secondary" disabled={loading} onClick={handleDiscard} className="flex-1">
                                    {localizeWithFallback('octane.furni_editor.discard_changes', 'Discard changes')}
                                </Button>
                            )}
                            <Button
                                variant="danger"
                                disabled={loading || item.usageCount > 0}
                                onClick={() => setShowDeleteDialog(true)}
                                className="flex-1"
                                title={
                                    item.usageCount > 0
                                        ? localizeWithFallback('octane.furni_editor.placed_furni_cannot_be_deleted', 'Placed furni cannot be deleted')
                                        : undefined
                                }
                            >
                                Delete
                            </Button>
                        </div>
                        {undoAvailable && (
                            <Button
                                variant="secondary"
                                disabled={loading}
                                onClick={undoLastSave}
                                className="w-full"
                                title={localizeWithFallback(
                                    'octane.furni_editor.put_the_values_the_last_save',
                                    'Put the values the last save replaced back into the form'
                                )}
                            >
                                Undo last save
                            </Button>
                        )}
                        <span className="text-[9px] text-slate-400 text-center">
                            {localizeWithFallback('octane.furni_editor.ctrl_s_saves', 'Ctrl+S saves')}
                        </span>
                    </div>
                </aside>

                {/* Field groups: one at a time, chips carry a dot when a group holds unsaved changes. */}
                <div className="min-h-0 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                        <TabBar
                            className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 border border-slate-200 p-0.5"
                            aria-label={localizeWithFallback('octane.furni_editor.field_groups', 'Field groups')}
                            value={group}
                        >
                            {GROUPS.map(({ id, label }) => {
                                const changed = changedByGroup[id];
                                const invalid = invalidByGroup[id];
                                return (
                                    <TabBarTab
                                        key={id}
                                        value={id}
                                        onClick={() => setGroup(id)}
                                        className={`relative inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md transition ${group === id ? 'bg-[#ffffff] text-slate-800 font-semibold shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/60'}`}
                                    >
                                        {label}
                                        {(changed > 0 || invalid) && (
                                            <span
                                                aria-label={invalid ? 'has invalid fields' : `${changed} unsaved`}
                                                role="img"
                                                className={`w-1.5 h-1.5 rounded-full ring-2 ring-[#ffffff] ${invalid ? 'bg-[#ef4444]' : 'bg-[#f59e0b]'}`}
                                            />
                                        )}
                                    </TabBarTab>
                                );
                            })}
                        </TabBar>
                        <SuggestInput
                            options={JUMP_FIELD_LABELS}
                            value={jumpQuery}
                            onChange={handleJump}
                            placeholder={localizeWithFallback('octane.furni_editor.jump_to_field', 'Jump to field')}
                            aria-label={localizeWithFallback('octane.furni_editor.jump_to_field', 'Jump to field')}
                            className="ml-auto w-28 px-2.5 py-1 text-[11px] rounded-lg border border-slate-200 bg-[#ffffff] text-slate-700 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 transition"
                        />
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
                        <div className={groupClass('names')}>
                            {/* Primary edit surface: furnidata display name + description (server-authoritative, live) */}
                            <div className="bg-[#ffffff] rounded-xl border border-slate-200 shadow-sm p-2.5">
                                <div className="flex items-center gap-2 mb-1.5">
                                    <Text className="octane-furni-editor__section-title text-[14px] font-bold text-black">Display name &amp; description</Text>
                                    {furnidataEditable ? (
                                        <span className="text-[9px] font-semibold text-primary bg-primary/10 rounded-md px-1.5 py-0.5">LIVE</span>
                                    ) : furnidataCreatable ? (
                                        <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-100 rounded-md px-1.5 py-0.5">NEW</span>
                                    ) : (
                                        <span className="text-[9px] font-semibold text-amber-700 bg-amber-100 rounded-md px-1.5 py-0.5">NO FURNIDATA</span>
                                    )}
                                    {furnidataEditable && furnidataDirty && (
                                        <span className="ml-auto text-[10px] text-amber-600 font-medium">
                                            {localizeWithFallback('octane.furni_editor.unsaved', 'Unsaved')}
                                        </span>
                                    )}
                                </div>
                                {furnidataEditable || furnidataCreatable ? (
                                    <>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className={labelClass} htmlFor={`${uid}-furniName`}>
                                                    Display Name (furnidata)
                                                </label>
                                                <input
                                                    id={`${uid}-furniName`}
                                                    className={inputClass()}
                                                    value={furniName}
                                                    onChange={(e) => setFurniName(e.target.value)}
                                                    maxLength={256}
                                                    placeholder={furnidataCreatable ? item.publicName || item.itemName : undefined}
                                                />
                                            </div>
                                            <div>
                                                <label className={labelClass} htmlFor={`${uid}-furniDescription`}>
                                                    {localizeWithFallback('octane.furni_editor.description', 'Description')}
                                                </label>
                                                <input
                                                    id={`${uid}-furniDescription`}
                                                    className={inputClass()}
                                                    value={furniDescription}
                                                    onChange={(e) => setFurniDescription(e.target.value)}
                                                    maxLength={256}
                                                />
                                            </div>
                                        </div>
                                        <Flex gap={1} className="mt-1.5" alignItems="center">
                                            <Button
                                                variant="success"
                                                disabled={furnidataEditable ? loading || !furnidataDirty : loading}
                                                onClick={() => setConfirmFurnidata(true)}
                                            >
                                                {furnidataEditable
                                                    ? localizeWithFallback('octane.furni_editor.save_name_desc', 'Save name/desc')
                                                    : localizeWithFallback('octane.furni_editor.create_entry', 'Create entry')}
                                            </Button>
                                            {furnidataEditable && (
                                                <>
                                                    <Button variant="secondary" disabled={loading} onClick={() => onRevertFurnidata(item.id)}>
                                                        {localizeWithFallback('octane.furni_editor.revert', 'Revert')}
                                                    </Button>
                                                    <Hint
                                                        content={localizeWithFallback(
                                                            'octane.furni_editor.fetch_the_official_name_description_from',
                                                            'Fetch the official name & description from Habbo'
                                                        )}
                                                    >
                                                        <BaseButton
                                                            type="button"
                                                            disabled={loading}
                                                            onClick={() => onImportText(item.id)}
                                                            className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1.5 rounded-lg border border-slate-300 bg-[#ffffff] text-slate-600 hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50 transition"
                                                        >
                                                            <svg
                                                                aria-hidden="true"
                                                                className="w-3.5 h-3.5"
                                                                viewBox="0 0 20 20"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                strokeWidth="1.8"
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                            >
                                                                <path d="M10 3v9" />
                                                                <path d="m6.5 8.5 3.5 3.5 3.5-3.5" />
                                                                <path d="M4 16h12" />
                                                            </svg>
                                                            {localizeWithFallback('octane.furni_editor.import_from_habbo', 'Import from Habbo')}
                                                        </BaseButton>
                                                    </Hint>
                                                </>
                                            )}
                                        </Flex>
                                        {furnidataCreatable && (
                                            <Text className="mt-1 text-[10px] text-emerald-600">
                                                {localizeWithFallback(
                                                    'octane.furni_editor.no_furnidata_entry_yet_saving_creates',
                                                    'No furnidata entry yet — saving creates a complete one from the item data.'
                                                )}
                                            </Text>
                                        )}
                                        {importNote && (
                                            <Text className={`mt-1 text-[10px] ${importNote.startsWith('Not found') ? 'text-amber-600' : 'text-primary'}`}>
                                                {importNote}
                                            </Text>
                                        )}
                                    </>
                                ) : (
                                    <div className="flex items-start gap-2 text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 leading-snug">
                                        <span className="text-[#f59e0b] text-sm leading-none mt-px">⚠</span>
                                        <span>
                                            A furnidata entry resolved by id but for a <b>different classname</b> ({furnidataMissReason.replace(/_/g, ' ')}) —
                                            name editing is locked to avoid an id collision. Clients fall back to the DB{' '}
                                            <b>{localizeWithFallback('octane.furni_editor.public_name', 'Public Name')}</b> below.
                                        </span>
                                    </div>
                                )}
                            </div>

                            <Section title={localizeWithFallback('octane.furni_editor.basic_info', 'Basic Info')}>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        {/* biome-ignore lint/a11y/noLabelWithoutControl: the caption of a value that is only shown, not of a field */}
                                        <label className={labelClass}>{localizeWithFallback('octane.furni_editor.classname', 'Classname')}</label>
                                        <CopyValue value={item.itemName} />
                                    </div>
                                    <div>
                                        {/* biome-ignore lint/a11y/noLabelWithoutControl: the caption of a value that is only shown, not of a field */}
                                        <label className={labelClass}>Public Name (DB fallback)</label>
                                        <CopyValue value={item.publicName} />
                                        {canSyncPublicName && (
                                            <Button
                                                variant="secondary"
                                                disabled={loading}
                                                className="mt-1 w-full"
                                                onClick={() => onSyncPublicName(item.id, String(furniDataEntry?.name ?? ''))}
                                            >
                                                Sync from furnidata
                                            </Button>
                                        )}
                                    </div>
                                    <div>
                                        {/* biome-ignore lint/a11y/noLabelWithoutControl: the caption of a value that is only shown, not of a field */}
                                        <label className={labelClass}>{localizeWithFallback('octane.furni_editor.sprite_id', 'Sprite ID')}</label>
                                        <CopyValue value={item.spriteId} />
                                    </div>
                                    <div>
                                        {/* biome-ignore lint/a11y/noLabelWithoutControl: the caption of a value that is only shown, not of a field */}
                                        <label className={labelClass}>{localizeWithFallback('octane.furni_editor.type', 'Type')}</label>
                                        <CopyValue
                                            value={
                                                item.type === 's'
                                                    ? localizeWithFallback('octane.furni_editor.floor_s', 'Floor (s)')
                                                    : localizeWithFallback('octane.furni_editor.wall_i', 'Wall (i)')
                                            }
                                        />
                                    </div>
                                </div>
                            </Section>
                        </div>

                        <div className={groupClass('catalogue')}>
                            <Section
                                title={localizeWithFallback(
                                    'octane.furni_editor.catalogue_catalog_items',
                                    'Catalogue (%catalog_items%)',
                                    ['catalog_items'],
                                    [String(catalogItems.length)]
                                )}
                            >
                                <div data-testid="furni-editor-catalog">
                                    {catalogItems.length === 0 ? (
                                        <Text className="text-[11px] text-slate-400">
                                            {localizeWithFallback('octane.furni_editor.not_in_the_catalogue', 'Not in the catalogue')}
                                        </Text>
                                    ) : (
                                        <table className="w-full text-[11px]">
                                            <thead>
                                                <tr className="text-left text-[9px] uppercase tracking-wide text-slate-400">
                                                    <th className="font-semibold pb-1">{localizeWithFallback('octane.furni_editor.page', 'Page')}</th>
                                                    <th className="font-semibold pb-1">{localizeWithFallback('octane.furni_editor.offer', 'Offer')}</th>
                                                    <th className="font-semibold pb-1 text-right">
                                                        {localizeWithFallback('octane.furni_editor.price', 'Price')}
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {catalogItems.map((ref) => (
                                                    <tr key={ref.id} className="border-t border-slate-100">
                                                        <td className="py-1 pr-2 text-slate-700">
                                                            <span>{ref.pageName}</span>
                                                            <span className="ml-1 font-mono text-slate-400">#{ref.pageId}</span>
                                                        </td>
                                                        <td className="py-1 pr-2 font-mono text-slate-600 truncate max-w-45">
                                                            {ref.catalogName}
                                                            <span className="ml-1 text-slate-400">#{ref.id}</span>
                                                        </td>
                                                        <td className="py-1 text-right text-slate-700 whitespace-nowrap">{formatPrice(ref)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </Section>
                        </div>

                        <div className={groupClass('data')}>
                            {furniDataEntry && (
                                <>
                                    <Section title={localizeWithFallback('octane.furni_editor.furnidata_structure', 'Furnidata structure')}>
                                        {structureDiff.length === 0 ? (
                                            <Text className="text-[11px] text-slate-400">
                                                {furnidataEditable
                                                    ? localizeWithFallback(
                                                          'octane.furni_editor.footprint_height_and_walk_sit_lay',
                                                          'Footprint, height and walk, sit, lay flags agree with the DB.'
                                                      )
                                                    : localizeWithFallback('octane.furni_editor.no_matching_entry_to_compare', 'No matching entry to compare.')}
                                            </Text>
                                        ) : (
                                            <>
                                                <Text className="text-[10px] text-slate-400 mb-1 block">
                                                    Where the entry disagrees with items_base. The chips under the fields take the furnidata side; this takes
                                                    the DB side and rewrites the entry for every client.
                                                </Text>
                                                <div data-testid="furni-editor-structure" className="flex flex-col gap-0.5 mb-1.5">
                                                    {structureDiff.map((row) => (
                                                        <div
                                                            key={row.key}
                                                            className="text-[11px] grid grid-cols-[1fr_auto_1fr] items-center gap-1 bg-slate-50 border border-slate-200 rounded-md px-2 py-1"
                                                        >
                                                            <span className="font-mono text-slate-700">{row.label}</span>
                                                            <span className="text-slate-400">→</span>
                                                            <span className="font-mono text-right">
                                                                <span className="text-slate-400 line-through mr-1">{formatValue(row.from)}</span>
                                                                <span className="text-slate-800">{formatValue(row.to)}</span>
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                                <Button variant="secondary" disabled={loading} onClick={() => setConfirmStructure(true)}>
                                                    {localizeWithFallback(
                                                        'octane.furni_editor.write_db_values_into_furnidata',
                                                        'Write DB values into furnidata'
                                                    )}
                                                </Button>
                                            </>
                                        )}
                                    </Section>
                                    <Section title="FurniData.json" defaultOpen={false}>
                                        <Text className="text-[10px] text-slate-400 mb-1 block">
                                            Read-only — how this furni resolves from the furnidata JSON (source of truth for the display name).
                                        </Text>
                                        <pre className="text-[10px] leading-snug text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2 overflow-auto max-h-52 whitespace-pre-wrap break-all font-mono">
                                            {JSON.stringify(furniDataEntry, null, 2)}
                                        </pre>
                                    </Section>
                                </>
                            )}

                            {duplicates.length > 0 && (
                                <Section
                                    title={localizeWithFallback(
                                        'octane.furni_editor.duplicates_duplicates',
                                        'Duplicates (%duplicates%)',
                                        ['duplicates'],
                                        [String(duplicates.length)]
                                    )}
                                >
                                    <Text className="text-[10px] text-amber-700 mb-1 block">
                                        Other items_base rows with this classname or sprite id. Two rows for one furni usually means an import ran twice; keep
                                        the one placed in rooms.
                                    </Text>
                                    <div data-testid="furni-editor-duplicates" className="flex flex-col gap-0.5">
                                        {duplicates.map((row) => (
                                            <BaseButton
                                                key={row.id}
                                                type="button"
                                                onClick={() => openFurni(row.spriteId)}
                                                className="flex items-center justify-between text-[11px] px-2 py-1 rounded-md border border-amber-200 bg-amber-50 hover:bg-amber-100 text-left"
                                            >
                                                <span className="font-mono text-slate-700">{row.itemName}</span>
                                                <span className="font-mono text-slate-500">
                                                    #{row.id} · s{row.spriteId}
                                                </span>
                                            </BaseButton>
                                        ))}
                                    </div>
                                </Section>
                            )}
                            {related.siblings.length > 0 && (
                                <Section
                                    title={localizeWithFallback(
                                        'octane.furni_editor.same_line_siblings',
                                        'Same line (%siblings%)',
                                        ['siblings'],
                                        [String(related.siblings.length)]
                                    )}
                                >
                                    <Text className="text-[10px] text-slate-400 mb-1 block">
                                        {localizeWithFallback(
                                            'octane.furni_editor.furni_sharing_the_classname_prefix_when',
                                            'Furni sharing the classname prefix. When most of them agree on a value, it is offered under the matching field.'
                                        )}
                                    </Text>
                                    <div data-testid="furni-editor-siblings" className="flex flex-col gap-0.5">
                                        {related.siblings.map((row) => (
                                            <BaseButton
                                                key={row.id}
                                                type="button"
                                                onClick={() => openFurni(row.spriteId)}
                                                className="flex items-center gap-2 text-[11px] px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left"
                                            >
                                                <span className="font-mono text-slate-700 truncate flex-1">{row.itemName}</span>
                                                <span className="text-slate-500">
                                                    {row.width}×{row.length}
                                                </span>
                                                <span className="font-mono text-slate-400">{row.interactionType || 'none'}</span>
                                            </BaseButton>
                                        ))}
                                    </div>
                                </Section>
                            )}
                            {furnidataIdMismatch !== null && (
                                <div className="flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2 leading-snug">
                                    <span className="text-[#f59e0b] text-sm leading-none mt-px">⚠</span>
                                    <span>
                                        This entry was matched by classname but carries id <b>{furnidataIdMismatch}</b>, while the DB sprite id is{' '}
                                        <b>{item.spriteId}</b>. Rooms resolve the sprite through the furnidata id, so they draw whichever furni owns{' '}
                                        {furnidataIdMismatch}. Fix by repointing the furnidata id to the sprite id, or the sprite id to the entry.
                                    </span>
                                </div>
                            )}
                            <Section title={localizeWithFallback('octane.furni_editor.furnidata_debug', 'Furnidata Debug')} defaultOpen={false}>
                                <div className="grid grid-cols-2 gap-2 mb-2">
                                    <div>
                                        {/* biome-ignore lint/a11y/noLabelWithoutControl: the caption of a value that is only shown, not of a field */}
                                        <label className={labelClass}>{localizeWithFallback('octane.furni_editor.resolution', 'Resolution')}</label>
                                        <CopyValue value={furnidataMissReason} />
                                    </div>
                                    <div>
                                        {/* biome-ignore lint/a11y/noLabelWithoutControl: the caption of a value that is only shown, not of a field */}
                                        <label className={labelClass}>{localizeWithFallback('octane.furni_editor.source', 'Source')}</label>
                                        <CopyValue value={furnidataSourcePath || 'unresolved'} />
                                    </div>
                                </div>
                                <pre className="text-[10px] leading-snug text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2 overflow-auto max-h-40 whitespace-pre-wrap break-all font-mono">
                                    {JSON.stringify(furniDataDiagnostic ?? {}, null, 2)}
                                </pre>
                            </Section>
                        </div>

                        <div className={groupClass('placement')}>
                            <Section title={localizeWithFallback('octane.furni_editor.dimensions', 'Dimensions')}>
                                <div className="grid grid-cols-3 gap-2">
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-width`}>
                                            Width{revert('width')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-furni-editor-width`}
                                            aria-label={FIELD_LABELS.width}
                                            className={inputClass('width')}
                                            value={form.width}
                                            onChange={(e) => setField('width', Number(e.target.value))}
                                        />
                                        {validation.width && <span className="text-[9px] text-red-500">{validation.width}</span>}
                                        {chipsFor('width')}
                                    </div>
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-length`}>
                                            Length{revert('length')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-furni-editor-length`}
                                            aria-label={FIELD_LABELS.length}
                                            className={inputClass('length')}
                                            value={form.length}
                                            onChange={(e) => setField('length', Number(e.target.value))}
                                        />
                                        {validation.length && <span className="text-[9px] text-red-500">{validation.length}</span>}
                                        {chipsFor('length')}
                                    </div>
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-stackHeight`}>
                                            {localizeWithFallback('octane.furni_editor.stack_height', 'Stack Height')}
                                            <Tip field="stackHeight" />
                                            {revert('stackHeight')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-furni-editor-stackHeight`}
                                            aria-label={FIELD_LABELS.stackHeight}
                                            step="0.01"
                                            className={inputClass('stackHeight')}
                                            value={form.stackHeight}
                                            onChange={(e) => setField('stackHeight', Number(e.target.value))}
                                        />
                                        {validation.stackHeight && <span className="text-[9px] text-red-500">{validation.stackHeight}</span>}
                                        {chipsFor('stackHeight')}
                                    </div>
                                </div>
                            </Section>

                            <Section title={localizeWithFallback('octane.furni_editor.permissions', 'Permissions')}>
                                <div className="flex flex-col gap-2">
                                    {PERM_GROUPS.map((group) => (
                                        <div key={group.label}>
                                            <Text className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1.5 block">{group.label}</Text>
                                            <div className="flex flex-wrap gap-1.5">
                                                {group.keys.map((key) => {
                                                    const on = form[key] === true;
                                                    return (
                                                        <Hint
                                                            key={key}
                                                            content={
                                                                on
                                                                    ? localizeWithFallback(
                                                                          'octane.furni_editor.enabled_click_to_disable',
                                                                          'Enabled — click to disable'
                                                                      )
                                                                    : localizeWithFallback(
                                                                          'octane.furni_editor.disabled_click_to_enable',
                                                                          'Disabled — click to enable'
                                                                      )
                                                            }
                                                        >
                                                            <ToggleButton
                                                                type="button"
                                                                pressed={on}
                                                                onClick={() => setField(key, !on)}
                                                                className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg border font-medium transition ${on ? 'bg-[#418db0] border-[#418db0] text-[#ffffff] shadow-sm' : 'bg-slate-100 border-slate-200 text-slate-400 hover:bg-slate-200 hover:text-slate-600'}${isChanged(key) ? ' ring-2 ring-amber-300' : ''}`}
                                                            >
                                                                <span
                                                                    className={`inline-block w-2 h-2 rounded-full ring-1 ${on ? 'bg-[#22c55e] ring-[#ffffff]/70' : 'bg-[#ef4444] ring-[#00000014]'}`}
                                                                />
                                                                {key.replace('allow', '')}
                                                            </ToggleButton>
                                                        </Hint>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </Section>
                        </div>

                        <div className={groupClass('behaviour')}>
                            <Section title={localizeWithFallback('octane.furni_editor.interaction', 'Interaction')}>
                                <div className="grid grid-cols-3 gap-2">
                                    <div className="col-span-2">
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-interactionType`}>
                                            {localizeWithFallback('octane.furni_editor.type', 'Type')}
                                            <Tip field="interactionType" />
                                            {revert('interactionType')}
                                        </label>
                                        <InteractionTypePicker
                                            id={`${uid}-furni-editor-interactionType`}
                                            value={form.interactionType}
                                            options={interactions}
                                            className={inputClass('interactionType')}
                                            onChange={(value) => setField('interactionType', value)}
                                        />
                                        {suggestedType && (
                                            <Hint content={suggestedType.reason}>
                                                <BaseButton
                                                    type="button"
                                                    onClick={() => setField('interactionType', suggestedType.type)}
                                                    className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-primary bg-primary/10 border border-primary/20 rounded-md px-2 py-0.5 hover:bg-primary/15 transition"
                                                >
                                                    <span aria-hidden="true">✦</span> {localizeWithFallback('octane.furni_editor.suggested', 'Suggested:')}{' '}
                                                    <span className="font-mono">{suggestedType.type}</span>
                                                    <span className="text-primary/70 font-normal">· {suggestedType.reason}</span>
                                                </BaseButton>
                                            </Hint>
                                        )}
                                        {interactionUnregistered && (
                                            <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 bg-amber-100 border border-amber-200 rounded-md px-2 py-0.5">
                                                <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
                                                {localizeWithFallback(
                                                    'octane.furni_editor.no_class_registered_for_this_type',
                                                    'No class registered for this type: the furni behaves as default'
                                                )}
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-interactionModesCount`}>
                                            {localizeWithFallback('octane.furni_editor.modes', 'Modes')}
                                            <Tip field="interactionModesCount" />
                                            {revert('interactionModesCount')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-furni-editor-interactionModesCount`}
                                            aria-label={FIELD_LABELS.interactionModesCount}
                                            className={inputClass('interactionModesCount')}
                                            value={form.interactionModesCount}
                                            onChange={(e) => setField('interactionModesCount', Number(e.target.value))}
                                        />
                                        {fieldError('interactionModesCount')}
                                        {chipsFor('interactionModesCount')}
                                    </div>
                                </div>
                                <div className="mt-1">
                                    <label className={labelClass} htmlFor={`${uid}-furni-editor-customparams`}>
                                        {localizeWithFallback('octane.furni_editor.custom_params', 'Custom Params')}
                                        <Tip field="customparams" />
                                        {revert('customparams')}
                                    </label>
                                    <input
                                        id={`${uid}-furni-editor-customparams`}
                                        aria-label={FIELD_LABELS.customparams}
                                        className={inputClass('customparams')}
                                        value={form.customparams}
                                        onChange={(e) => setField('customparams', e.target.value)}
                                    />
                                    {fieldError('customparams')}
                                </div>
                                <div className="grid grid-cols-2 gap-2 mt-1">
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-vendingIds`}>
                                            {localizeWithFallback('octane.furni_editor.vending_ids', 'Vending IDs')}
                                            <Tip field="vendingIds" />
                                            {revert('vendingIds')}
                                        </label>
                                        <input
                                            id={`${uid}-furni-editor-vendingIds`}
                                            aria-label={FIELD_LABELS.vendingIds}
                                            className={inputClass('vendingIds')}
                                            value={form.vendingIds}
                                            onChange={(e) => setField('vendingIds', e.target.value)}
                                        />
                                        {fieldError('vendingIds')}
                                        {chipsFor('vendingIds')}
                                    </div>
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-multiheight`}>
                                            {localizeWithFallback('octane.furni_editor.multiheight', 'Multiheight')}
                                            <Tip field="multiheight" />
                                            {revert('multiheight')}
                                        </label>
                                        <input
                                            id={`${uid}-furni-editor-multiheight`}
                                            aria-label={FIELD_LABELS.multiheight}
                                            className={inputClass('multiheight')}
                                            value={form.multiheight}
                                            onChange={(e) => setField('multiheight', e.target.value)}
                                        />
                                        {fieldError('multiheight')}
                                        {chipsFor('multiheight')}
                                    </div>
                                </div>
                            </Section>

                            <Section title={localizeWithFallback('octane.furni_editor.effects_clothing', 'Effects & clothing')}>
                                <div className="grid grid-cols-3 gap-2">
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-effectIdMale`}>
                                            Effect ID (male)
                                            <Tip field="effectIdMale" />
                                            {revert('effectIdMale')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-furni-editor-effectIdMale`}
                                            aria-label={FIELD_LABELS.effectIdMale}
                                            min={0}
                                            className={inputClass('effectIdMale')}
                                            value={form.effectIdMale}
                                            onChange={(e) => setField('effectIdMale', Number(e.target.value))}
                                        />
                                        {fieldError('effectIdMale')}
                                    </div>
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-effectIdFemale`}>
                                            Effect ID (female)
                                            <Tip field="effectIdFemale" />
                                            {revert('effectIdFemale')}
                                        </label>
                                        <NumberInput
                                            id={`${uid}-furni-editor-effectIdFemale`}
                                            aria-label={FIELD_LABELS.effectIdFemale}
                                            min={0}
                                            className={inputClass('effectIdFemale')}
                                            value={form.effectIdFemale}
                                            onChange={(e) => setField('effectIdFemale', Number(e.target.value))}
                                        />
                                        {fieldError('effectIdFemale')}
                                    </div>
                                    <div>
                                        <label className={labelClass} htmlFor={`${uid}-furni-editor-clothingOnWalk`}>
                                            {localizeWithFallback('octane.furni_editor.clothing_on_walk', 'Clothing on walk')}
                                            <Tip field="clothingOnWalk" />
                                            {revert('clothingOnWalk')}
                                        </label>
                                        <input
                                            id={`${uid}-furni-editor-clothingOnWalk`}
                                            aria-label={FIELD_LABELS.clothingOnWalk}
                                            className={inputClass('clothingOnWalk')}
                                            value={form.clothingOnWalk}
                                            onChange={(e) => setField('clothingOnWalk', e.target.value)}
                                        />
                                        {fieldError('clothingOnWalk')}
                                    </div>
                                </div>
                            </Section>
                        </div>
                    </div>
                </div>

                {confirmSave && (
                    <ConfirmModal
                        title={localizeWithFallback('octane.furni_editor.confirm_changes', 'Confirm changes')}
                        confirmLabel="Confirm"
                        confirmVariant="success"
                        onConfirm={handleSaveConfirm}
                        onCancel={closeSave}
                    >
                        <Text small className="mb-2 block text-[#666]">
                            {changedFields.length} field{changedFields.length === 1 ? '' : 's'} of <strong>{item.publicName || item.itemName}</strong> (ID:{' '}
                            {item.id}) will change. Rooms pick the new values up on their next reload.
                        </Text>
                        {item.usageCount > 0 && changedFields.some((f) => placementFields.includes(f)) && (
                            <div
                                role="note"
                                className="mb-2 flex items-start gap-1.5 text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 leading-snug"
                            >
                                <span className="text-[#f59e0b] leading-none mt-px">⚠</span>
                                <span>
                                    {item.usageCount} placed furni will take the new footprint or walk rules when their room reloads. Check for overlaps and
                                    blocked paths afterwards.
                                </span>
                            </div>
                        )}
                        <div className="max-h-48 overflow-auto flex flex-col gap-1">
                            {changedFields.map((field) => (
                                <div
                                    key={field}
                                    className="text-xs grid grid-cols-[1fr_auto_1fr] items-center gap-1 bg-slate-50 border border-slate-200 rounded-md px-2 py-1"
                                >
                                    <span className="font-medium text-slate-700 truncate">{FIELD_LABELS[field]}</span>
                                    <span className="text-slate-400">→</span>
                                    <span className="font-mono text-right truncate">
                                        <span className="text-slate-400 line-through mr-1">{formatValue(stored[field])}</span>
                                        <span className="text-slate-800">{formatValue(form[field])}</span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </ConfirmModal>
                )}

                {confirmBack && (
                    <ConfirmModal
                        title={localizeWithFallback('octane.furni_editor.unsaved_changes', 'Unsaved changes')}
                        confirmLabel="Discard"
                        confirmVariant="danger"
                        onConfirm={onBack}
                        onCancel={closeBack}
                    >
                        <Text small className="block text-[#666]">
                            {changedFields.length} unsaved change{changedFields.length === 1 ? '' : 's'} will be lost if you go back now.
                        </Text>
                    </ConfirmModal>
                )}

                {showDeleteDialog && (
                    <ConfirmModal
                        title={localizeWithFallback('octane.furni_editor.delete_item', 'Delete Item?')}
                        confirmLabel="Delete"
                        confirmVariant="danger"
                        onConfirm={handleDeleteConfirm}
                        onCancel={closeDelete}
                    >
                        <Text small className="block text-[#666]">
                            Are you sure you want to delete <strong>{item.publicName || item.itemName}</strong> (ID: {item.id})? This action cannot be undone.
                        </Text>
                    </ConfirmModal>
                )}

                {confirmStructure && (
                    <ConfirmModal
                        title={localizeWithFallback('octane.furni_editor.rewrite_furnidata_structure', 'Rewrite furnidata structure?')}
                        confirmLabel="Write"
                        confirmVariant="success"
                        onConfirm={writeStructure}
                        onCancel={closeStructure}
                    >
                        <Text small className="mb-2 block text-[#666]">
                            {structureDiff.length} field{structureDiff.length === 1 ? '' : 's'} of the furnidata entry for <strong>{item.itemName}</strong> will
                            take the DB values. Every client reloads its furnidata afterwards.
                        </Text>
                        <div className="flex flex-col gap-1">
                            {structureDiff.map((row) => (
                                <div key={row.key} className="text-xs font-mono">
                                    <b>{row.label}:</b> {formatValue(row.from)} → {formatValue(row.to)}
                                </div>
                            ))}
                        </div>
                    </ConfirmModal>
                )}

                {confirmFurnidata && (
                    <ConfirmModal
                        title={localizeWithFallback('octane.furni_editor.apply_furnidata_change_to_all_clients', 'Apply furnidata change to ALL clients?')}
                        confirmLabel="Confirm"
                        confirmVariant="success"
                        onConfirm={() => {
                            onUpdateFurnidata(item.id, furniName, furniDescription);
                            setConfirmFurnidata(false);
                        }}
                        onCancel={closeFurnidata}
                    >
                        <div className="text-xs mb-1">
                            <b>{localizeWithFallback('octane.furni_editor.name', 'Name:')}</b> {String(furniDataEntry?.name ?? '')} → {furniName}
                        </div>
                        <div className="text-xs">
                            <b>{localizeWithFallback('octane.furni_editor.desc', 'Desc:')}</b> {String(furniDataEntry?.description ?? '')} → {furniDescription}
                        </div>
                    </ConfirmModal>
                )}
            </div>
        </NativeTextTree>
    );
};
