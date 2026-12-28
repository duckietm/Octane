import { type FC, useEffect, useMemo, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import {
    activeWiredContextMenuPredicates,
    createWiredContextMenuItemConfig,
    createWiredContextMenuPredicate,
    type IWiredContextMenuItemConfig,
    type IWiredContextMenuPredicate,
    normalizeWiredContextMenuButtonId,
    readWiredContextMenuItem,
    retargetWiredContextMenuItem,
    validateWiredContextMenuItem,
    WIRED_CONTEXT_MENU_BUTTON_ID_MAX,
    WIRED_CONTEXT_MENU_ERRORS,
    WIRED_CONTEXT_MENU_MAX_PREDICATES,
    WIRED_CONTEXT_MENU_PET_SCOPES,
    WIRED_CONTEXT_MENU_PLAYER_SCOPES,
    WIRED_CONTEXT_MENU_TEXT_MAX,
    WIRED_CONTEXT_MENU_TYPE_FURNI,
    WIRED_CONTEXT_MENU_TYPE_USER,
    WIRED_PREDICATE_MODE_MATCHES,
    WIRED_PREDICATE_REFERENCE_CONSTANT,
    WIRED_PREDICATE_TARGET_FURNI,
    WIRED_PREDICATE_TARGET_GLOBAL,
    type WiredContextMenuBlock,
    wiredContextMenuTargets,
    wiredContextMenuUserSources,
    writeWiredContextMenuItem
} from '../../../../api/wired/WiredContextMenu';
import furniSourceIcon from '../../../../assets/images/wired/var/icon_source_furni.png';
import userSourceIcon from '../../../../assets/images/wired/var/icon_source_user.png';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { Hint } from '../../../../common/Tooltip';
import { useWired, useWiredTools } from '../../../../hooks';
import { WiredIcon } from '../WiredIcon';
import { fromWiredVariableId } from '../WiredVariableIds';
import {
    buildWiredVariablePickerEntries,
    flattenWiredVariablePickerEntries,
    type IWiredVariablePickerEntry,
    withoutExecutionContextVariables
} from '../WiredVariablePickerData';
import { WiredContextMenuPredicateFrame, wiredContextMenuComparatorLabel, wiredContextMenuModeLabel } from './WiredContextMenuPredicateFrame';
import { WiredExtraBaseView } from './WiredExtraBaseView';

const MENU_TYPES = [
    { value: WIRED_CONTEXT_MENU_TYPE_FURNI, icon: furniSourceIcon, key: 'wiredfurni.params.sourcetype.furni', fallback: 'Furni' },
    { value: WIRED_CONTEXT_MENU_TYPE_USER, icon: userSourceIcon, key: 'wiredfurni.params.sourcetype.users', fallback: 'User' }
];

const BLOCKS: Array<{ block: WiredContextMenuBlock; title: [string, string]; empty: [string, string] }> = [
    {
        block: 'visibility',
        title: ['wiredfurni.context_menu.visibility', 'Visibility condition'],
        empty: ['wiredfurni.context_menu.conditions.always_visible', 'Always shown within the selected restrictions']
    },
    {
        block: 'enabled',
        title: ['wiredfurni.context_menu.enabled', 'Activation condition'],
        empty: ['wiredfurni.context_menu.conditions.always_enabled', 'Always enabled when visible']
    }
];

const pickerTarget = (target: number) => (target === WIRED_PREDICATE_TARGET_GLOBAL ? 'global' : target === WIRED_PREDICATE_TARGET_FURNI ? 'furni' : 'user');

const blockOf = (config: IWiredContextMenuItemConfig, block: WiredContextMenuBlock) => (block === 'visibility' ? config.visibility : config.enabled);

/**
 * Official wf_xtra_context_menu_item (add-on 2004): a button of the WIRED menu a unit (user menu) or furni (furni menu)
 * shows. The button id is what the click context menu trigger listens to (lower case, spaces become underscores);
 * the text may use placeholders. Restrictions pick who gets the button, three visibility and three enable conditions
 * on variables decide whether it shows and whether it may be clicked. AIR's 50 ints / 12 variable ids.
 */
export const WiredExtraContextMenuItemView: FC = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setVariableIds = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setVariableIds', 'setSourceTypes');
    const tools = useWiredTools('userVariableDefinitions', 'furniVariableDefinitions', 'roomVariableDefinitions');
    const [config, setConfig] = useState<IWiredContextMenuItemConfig>(createWiredContextMenuItemConfig);
    const [editing, setEditing] = useState<{ block: WiredContextMenuBlock; index: number } | null>(null);

    useEffect(() => {
        setEditing(null);
        setConfig(readWiredContextMenuItem(trigger?.intData, trigger?.variableIds, trigger?.stringData, trigger?.userSourceTypes));
    }, [trigger]);

    // PredicatePreset.variableFilter: a variable that only exists while a stack runs cannot decide a menu.
    const entriesByTarget = useMemo(() => {
        const entries = (target: 'user' | 'furni' | 'global', definitions: typeof tools.userVariableDefinitions) =>
            buildWiredVariablePickerEntries(target, 'condition', withoutExecutionContextVariables(definitions ?? []));

        return {
            user: entries('user', tools.userVariableDefinitions),
            furni: entries('furni', tools.furniVariableDefinitions),
            global: entries('global', tools.roomVariableDefinitions)
        };
    }, [tools.furniVariableDefinitions, tools.roomVariableDefinitions, tools.userVariableDefinitions]);

    const entriesFor = (target: number): IWiredVariablePickerEntry[] => entriesByTarget[pickerTarget(target)];

    const findEntry = (target: number, variableId: string) => {
        const token = fromWiredVariableId(variableId);

        return token ? (flattenWiredVariablePickerEntries(entriesFor(target)).find((entry) => entry.token === token) ?? null) : null;
    };

    const lookup = (target: number, variableId: string) => {
        const entry = findEntry(target, variableId);

        return entry ? { available: entry.selectable !== false, hasValue: !!entry.hasValue } : null;
    };

    const targets = wiredContextMenuTargets(config.menuType);
    const userSources = wiredContextMenuUserSources(config.menuType);
    const isUserMenu = config.menuType === WIRED_CONTEXT_MENU_TYPE_USER;

    const update = (changes: Partial<IWiredContextMenuItemConfig>) => setConfig((current) => ({ ...current, ...changes }));

    const setPredicate = (block: WiredContextMenuBlock, index: number, predicate: IWiredContextMenuPredicate) =>
        setConfig((current) => {
            const list = [...blockOf(current, block)];

            list[index] = predicate;

            return block === 'visibility' ? { ...current, visibility: list } : { ...current, enabled: list };
        });

    // ContextMenuConditionsPreset.addCondition: the first unused slot, reset, active, and its frame opens.
    const addPredicate = (block: WiredContextMenuBlock) => {
        const index = blockOf(config, block).findIndex((predicate) => !predicate.active);

        if (index < 0) return;

        setPredicate(block, index, { ...createWiredContextMenuPredicate(config.menuType), active: true });
        setEditing({ block, index });
    };

    const removePredicate = (block: WiredContextMenuBlock, index: number) => {
        setPredicate(block, index, createWiredContextMenuPredicate(config.menuType));

        if (editing?.block === block && editing.index === index) setEditing(null);
    };

    const setMenuType = (menuType: number) => {
        if (menuType === config.menuType) return;

        setConfig((current) => retargetWiredContextMenuItem(current, menuType));
    };

    const summary = (predicate: IWiredContextMenuPredicate) => {
        const entry = findEntry(predicate.target, predicate.variableId);

        if (!entry) return localizeWithFallback('wiredfurni.predicate.edit', 'Edit condition');

        if (predicate.mode !== WIRED_PREDICATE_MODE_MATCHES) return `${entry.displayLabel || entry.label} ${wiredContextMenuModeLabel(predicate.mode)}`;

        const reference =
            predicate.referenceKind === WIRED_PREDICATE_REFERENCE_CONSTANT
                ? String(predicate.constant)
                : (findEntry(predicate.referenceTarget, predicate.referenceVariableId)?.label ?? '');

        return `${entry.displayLabel || entry.label} ${wiredContextMenuComparatorLabel(predicate.comparator)} ${reference}`.trim();
    };

    const save = () => {
        const result = writeWiredContextMenuItem(config);

        setIntParams(result.intParams);
        setStringParam(result.stringParam);
        setVariableIds(result.variableIds);
        setSourceTypes({ furni: result.furniSources, users: result.userSources });
    };

    const validate = () => {
        const error = validateWiredContextMenuItem(config, lookup);

        if (!error) return true;

        return localizeWithFallback(WIRED_CONTEXT_MENU_ERRORS[error].key, WIRED_CONTEXT_MENU_ERRORS[error].fallback);
    };

    const editingPredicate = editing ? blockOf(config, editing.block)[editing.index] : null;
    const editingTitle = editing ? BLOCKS.find((entry) => entry.block === editing.block).title : null;

    return (
        <NativeTextTree>
            <WiredExtraBaseView
                allowScrolling={true}
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                validate={validate}
                widthModifier={1.2}
            >
                <div className="flex flex-col gap-2 octane-wired-context-menu-editor" data-testid="wired-context-menu-item">
                    <div className="octane-wired__give-var-heading">
                        <Text>{localizeWithFallback('wiredfurni.context_menu.item', 'Context menu item')}</Text>
                        <fieldset className="octane-wired__give-var-targets min-w-auto">
                            {MENU_TYPES.map((type) => (
                                <BaseButton
                                    key={type.value}
                                    aria-label={localizeWithFallback(type.key, type.fallback)}
                                    aria-pressed={config.menuType === type.value}
                                    className={`octane-wired__give-var-target ${config.menuType === type.value ? 'is-active' : ''}`}
                                    data-testid={`wired-context-menu-type-${type.value}`}
                                    onClick={() => setMenuType(type.value)}
                                >
                                    <WiredIcon alt="" src={type.icon} />
                                </BaseButton>
                            ))}
                        </fieldset>
                    </div>

                    <div className="flex flex-col gap-1">
                        <Text bold>{localizeWithFallback('wiredfurni.context_menu.id', 'Button ID')}</Text>
                        <input
                            aria-label={localizeWithFallback('wiredfurni.context_menu.id', 'Button ID')}
                            className="form-control form-control-sm"
                            data-testid="wired-context-menu-button-id"
                            maxLength={WIRED_CONTEXT_MENU_BUTTON_ID_MAX}
                            type="text"
                            value={config.buttonId}
                            onChange={(event) => update({ buttonId: normalizeWiredContextMenuButtonId(event.target.value) })}
                        />
                    </div>

                    <div className="flex flex-col gap-1">
                        <Text bold>{localizeWithFallback('wiredfurni.context_menu.text', 'Button text')}</Text>
                        <Hint
                            content={localizeWithFallback(
                                'wiredfurni.context_menu.text.tooltip',
                                'Supports $(placeholder) from placeholder add-ons on this stack and global placeholders. Up to 100 characters.'
                            )}
                        >
                            <input
                                aria-label={localizeWithFallback('wiredfurni.context_menu.text', 'Button text')}
                                className="form-control form-control-sm"
                                data-testid="wired-context-menu-button-text"
                                maxLength={WIRED_CONTEXT_MENU_TEXT_MAX}
                                type="text"
                                value={config.buttonText}
                                onChange={(event) => update({ buttonText: event.target.value })}
                            />
                        </Hint>
                    </div>

                    {!isUserMenu && (
                        <div className="flex flex-col gap-1" data-testid="wired-context-menu-furni-restrictions">
                            <Text bold>{localizeWithFallback('wiredfurni.context_menu.restrictions.furni', 'Furni restrictions')}</Text>
                            <label className="flex items-center gap-1">
                                <Checkbox checked={config.floor} onCheckedChange={(checked) => update({ floor: checked })} />
                                <Text>{localizeWithFallback('wiredfurni.context_menu.restrictions.floor', 'Floor furni')}</Text>
                            </label>
                            <label className="flex items-center gap-1">
                                <Checkbox checked={config.wall} onCheckedChange={(checked) => update({ wall: checked })} />
                                <Text>{localizeWithFallback('wiredfurni.context_menu.restrictions.wall', 'Wall furni')}</Text>
                            </label>
                        </div>
                    )}

                    {isUserMenu && (
                        <div className="flex flex-col gap-1" data-testid="wired-context-menu-user-restrictions">
                            <Text bold>{localizeWithFallback('wiredfurni.context_menu.restrictions.users', 'User restrictions')}</Text>
                            <div className="flex items-center gap-1">
                                <label className="flex items-center gap-1 flex-1">
                                    <Checkbox checked={config.players} onCheckedChange={(checked) => update({ players: checked })} />
                                    <Text>{localizeWithFallback('wiredfurni.context_menu.restrictions.user', 'Player')}</Text>
                                </label>
                                <Select
                                    aria-label={localizeWithFallback('wiredfurni.context_menu.restrictions.user', 'Player')}
                                    data-testid="wired-context-menu-player-scope"
                                    disabled={!config.players}
                                    value={config.playerScope}
                                    onChange={(event) => update({ playerScope: parseInt(event.target.value, 10) })}
                                >
                                    {WIRED_CONTEXT_MENU_PLAYER_SCOPES.map((scope) => (
                                        <option key={scope.value} value={scope.value}>
                                            {localizeWithFallback(scope.key, scope.fallback)}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                            <div className="flex items-center gap-1">
                                <label className="flex items-center gap-1 flex-1">
                                    <Checkbox checked={config.pets} onCheckedChange={(checked) => update({ pets: checked })} />
                                    <Text>{localizeWithFallback('wiredfurni.context_menu.restrictions.pet', 'Pet')}</Text>
                                </label>
                                <Select
                                    aria-label={localizeWithFallback('wiredfurni.context_menu.restrictions.pet', 'Pet')}
                                    data-testid="wired-context-menu-pet-scope"
                                    disabled={!config.pets}
                                    value={config.petScope}
                                    onChange={(event) => update({ petScope: parseInt(event.target.value, 10) })}
                                >
                                    {WIRED_CONTEXT_MENU_PET_SCOPES.map((scope) => (
                                        <option key={scope.value} value={scope.value}>
                                            {localizeWithFallback(scope.key, scope.fallback)}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                            <label className="flex items-center gap-1">
                                <Checkbox checked={config.bots} onCheckedChange={(checked) => update({ bots: checked })} />
                                <Text>{localizeWithFallback('wiredfurni.context_menu.restrictions.bot', 'Bot')}</Text>
                            </label>
                        </div>
                    )}

                    {BLOCKS.map(({ block, title, empty }) => {
                        const active = activeWiredContextMenuPredicates(blockOf(config, block));

                        return (
                            <div key={block} className="flex flex-col gap-1" data-testid={`wired-context-menu-${block}`}>
                                <div className="octane-wired-context-menu-editor__block-head">
                                    <Text bold>{localizeWithFallback(...title)}</Text>
                                    <Text className="octane-wired-context-menu-editor__count">
                                        {localizeWithFallback(
                                            'wiredfurni.context_menu.conditions.count',
                                            '%count% / %max%',
                                            ['count', 'max'],
                                            [String(active.length), String(WIRED_CONTEXT_MENU_MAX_PREDICATES)]
                                        )}
                                    </Text>
                                </div>
                                <Text className="octane-wired-context-menu-editor__note">
                                    {active.length
                                        ? localizeWithFallback('wiredfurni.context_menu.conditions.all', 'All conditions must be met')
                                        : localizeWithFallback(...empty)}
                                </Text>
                                {active.map((index) => {
                                    const removeLabel = localizeWithFallback('wiredfurni.context_menu.conditions.remove', 'Remove condition');

                                    return (
                                        <div key={index} className="octane-wired-context-menu-editor__row">
                                            <BaseButton
                                                className="octane-wired-context-menu-editor__summary"
                                                data-testid={`wired-context-menu-${block}-edit-${index}`}
                                                onClick={() => setEditing({ block, index })}
                                            >
                                                {summary(blockOf(config, block)[index])}
                                            </BaseButton>
                                            <Hint content={removeLabel}>
                                                <BaseButton
                                                    aria-label={removeLabel}
                                                    className="octane-wired__button octane-wired-context-menu-editor__remove"
                                                    data-testid={`wired-context-menu-${block}-remove-${index}`}
                                                    onClick={() => removePredicate(block, index)}
                                                >
                                                    &times;
                                                </BaseButton>
                                            </Hint>
                                        </div>
                                    );
                                })}
                                {active.length < WIRED_CONTEXT_MENU_MAX_PREDICATES && (
                                    <BaseButton
                                        className="octane-wired__button octane-wired-context-menu-editor__add"
                                        data-testid={`wired-context-menu-${block}-add`}
                                        onClick={() => addPredicate(block)}
                                    >
                                        {localizeWithFallback('wiredfurni.context_menu.conditions.add', 'Add condition')}
                                    </BaseButton>
                                )}
                            </div>
                        );
                    })}

                    {editing && editingPredicate && (
                        <WiredContextMenuPredicateFrame
                            entriesFor={entriesFor}
                            predicate={editingPredicate}
                            targets={targets}
                            title={localizeWithFallback(...editingTitle)}
                            userSources={userSources}
                            onChange={(predicate) => setPredicate(editing.block, editing.index, predicate)}
                            onClose={() => setEditing(null)}
                        />
                    )}
                </div>
            </WiredExtraBaseView>
        </NativeTextTree>
    );
};
