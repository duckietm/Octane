import { type FC, type ReactNode, useEffect, useMemo, useState } from 'react';
import {
    groupWiredFxIcons,
    type IWiredVariableFxParams,
    type IWiredVariableFxTokens,
    localizeWithFallback,
    readWiredVariableFxParams,
    readWiredVariableFxTokens,
    resolveWiredVariableFxRenderer,
    sanitizeWiredVariableFxAppearance,
    WIRED_FX_CATEGORY,
    WIRED_FX_COLOR_NOT_APPLICABLE,
    WIRED_FX_ICON_GROUP_NAMES,
    WIRED_FX_ICONS,
    WIRED_FX_LEVEL_BARS,
    WIRED_FX_NUMBER_ALIGNMENTS,
    WIRED_FX_OVERRIDE_TARGET,
    WIRED_FX_RENDERER,
    WIRED_FX_SEGMENTS_MAX,
    WIRED_FX_SHOW_DURATION_MAX_MS,
    WIRED_FX_SHOW_DURATION_MIN_MS,
    WIRED_FX_SHOW_MODE,
    WIRED_FX_SOURCE,
    WIRED_FX_UPDATE,
    WIRED_FX_VISIBILITY,
    WIRED_FX_WIDTH,
    WIRED_FX_WIDTH_NAMES,
    WiredFurniType,
    wiredFxIconFallbackName,
    wiredVariableFxAppearance,
    wiredVariableFxColorLabel,
    wiredVariableFxRendererOptions,
    wiredVariableFxRendererSupportsSegments,
    wiredVariableFxSegmentRenderer,
    wiredVariableFxStyles,
    wiredVariableFxUsesRange,
    writeWiredVariableFxParams,
    writeWiredVariableFxTokens
} from '../../../../api';
import furniSourceIcon from '../../../../assets/images/wired/var/icon_source_furni.png';
import userSourceIcon from '../../../../assets/images/wired/var/icon_source_user.png';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { CollapsibleSection } from '../../../../common/CollapsibleSection';
import { HierarchicalDropdown, type IHierarchicalDropdownOption } from '../../../../common/HierarchicalDropdown';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';
import { useWired, useWiredTools } from '../../../../hooks';
import { OctaneInput } from '../../../../layout';
import { WiredIcon } from '../WiredIcon';
import { WiredVariablePicker } from '../WiredVariablePicker';
import {
    buildWiredVariablePickerEntries,
    type IWiredVariablePickerEntry,
    type WiredVariablePickerTarget,
    withoutExecutionContextVariables
} from '../WiredVariablePickerData';
import { WiredExtraBaseView } from './WiredExtraBaseView';
import { WiredVariableFxPreview } from './WiredVariableFxPreview';

export interface WiredExtraVariableFxViewProps {
    category: number;
}

const SOURCE_OPTIONS = [
    { value: WIRED_FX_SOURCE.USER, icon: userSourceIcon, key: 'wiredfurni.params.sourcetype.users', fallback: 'User' },
    { value: WIRED_FX_SOURCE.FURNI, icon: furniSourceIcon, key: 'wiredfurni.params.sourcetype.furni', fallback: 'Furni' }
];

const VISIBILITY_OPTIONS = [
    { value: WIRED_FX_VISIBILITY.EVERYONE, key: 'wiredfurni.params.variablefx.visibility.everyone', fallback: 'Everyone' },
    { value: WIRED_FX_VISIBILITY.ONLY_USER, key: 'wiredfurni.params.variablefx.visibility.only_user', fallback: 'Only the user it belongs to' },
    { value: WIRED_FX_VISIBILITY.GAME_TEAM, key: 'wiredfurni.params.variablefx.visibility.game_team', fallback: 'The user and their game team' },
    { value: WIRED_FX_VISIBILITY.HAS_VARIABLE, key: 'wiredfurni.params.variablefx.visibility.has_variable', fallback: 'Users who have a variable' },
    {
        value: WIRED_FX_VISIBILITY.HAS_VARIABLE_WITH_VALUE,
        key: 'wiredfurni.params.variablefx.visibility.has_variable_with_value',
        fallback: 'Users whose variable has a value'
    }
];

const SHOW_MODE_OPTIONS = [
    { value: WIRED_FX_SHOW_MODE.ALWAYS, key: 'wiredfurni.params.variablefx.show_mode.always', fallback: 'Always visible' },
    {
        value: WIRED_FX_SHOW_MODE.WHEN_CHANGES,
        key: 'wiredfurni.params.variablefx.show_mode.when_variable_changes',
        fallback: 'Visible when the variable updates'
    },
    { value: WIRED_FX_SHOW_MODE.NEVER, key: 'wiredfurni.params.variablefx.show_mode.never', fallback: 'Visible on cursor hover' }
];

/** AIR's update mask checkboxes, in its order. */
const UPDATE_MASK_OPTIONS = [
    { bit: WIRED_FX_UPDATE.CREATED, key: 'wiredfurni.params.variablefx.update_mask.1', fallback: 'Variable created' },
    { bit: WIRED_FX_UPDATE.INCREASED, key: 'wiredfurni.params.variablefx.update_mask.2', fallback: 'Variable increased' },
    { bit: WIRED_FX_UPDATE.DECREASED, key: 'wiredfurni.params.variablefx.update_mask.3', fallback: 'Variable decreased' },
    { bit: WIRED_FX_UPDATE.UNCHANGED, key: 'wiredfurni.params.variablefx.update_mask.4', fallback: 'Variable not changed' }
];

const TARGET_OPTIONS = [
    { value: WIRED_FX_OVERRIDE_TARGET.HOLDER, key: 'wiredfurni.params.variablefx.override.holder', fallback: "The holder's own variable" },
    { value: WIRED_FX_OVERRIDE_TARGET.GLOBAL, key: 'wiredfurni.params.variablefx.override.global', fallback: 'A room variable' }
];

const LEVEL_BAR_OPTIONS = [
    { value: WIRED_FX_LEVEL_BARS[0], key: 'wiredfurni.params.variablefx.renderer.2', fallback: 'Blocks' },
    { value: WIRED_FX_LEVEL_BARS[1], key: 'wiredfurni.params.variablefx.renderer.3', fallback: 'Striped' },
    { value: WIRED_FX_LEVEL_BARS[2], key: 'wiredfurni.params.variablefx.renderer.4', fallback: 'Arrows' }
];

/** Only user-made variables carry an item id the server can look up; internal ones are left out. */
const customOnly = (entries: IWiredVariablePickerEntry[]): IWiredVariablePickerEntry[] =>
    entries
        .map((entry) => (entry.children?.length ? { ...entry, children: customOnly(entry.children) } : entry))
        .filter((entry) => (entry.children ? entry.children.length > 0 : entry.kind === 'custom'));

const toInt = (raw: string, fallback: number) => {
    const parsed = parseInt(raw, 10);

    return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * The one editor of the six variable fx boxes. What differs per category is which fields make
 * sense: levels and plain numbers have no range, a level badge picks the bar it draws, a number
 * display places its icon, segments only apply to segmented bars.
 */
export const WiredExtraVariableFxView: FC<WiredExtraVariableFxViewProps> = (props) => {
    const { category } = props;
    const { trigger = null, setIntParams = null, setStringParam = null } = useWired('trigger', 'setIntParams', 'setStringParam');
    const tools = useWiredTools('userVariableDefinitions', 'furniVariableDefinitions', 'roomVariableDefinitions');
    // AIR's override and audience pickers leave pointers out: an fx is drawn without a running stack.
    const userVariableDefinitions = useMemo(() => withoutExecutionContextVariables(tools.userVariableDefinitions), [tools.userVariableDefinitions]);
    const furniVariableDefinitions = useMemo(() => withoutExecutionContextVariables(tools.furniVariableDefinitions), [tools.furniVariableDefinitions]);
    const roomVariableDefinitions = useMemo(() => withoutExecutionContextVariables(tools.roomVariableDefinitions), [tools.roomVariableDefinitions]);
    const [params, setParams] = useState<IWiredVariableFxParams>(() => readWiredVariableFxParams([], category));
    const [tokens, setTokens] = useState<IWiredVariableFxTokens>(() => readWiredVariableFxTokens(''));
    const [rangeError, setRangeError] = useState(false);

    const usesRange = wiredVariableFxUsesRange(category);
    const styles = wiredVariableFxStyles(category);
    const appearance = wiredVariableFxAppearance(category, params.styleId);
    const rendererOptions = wiredVariableFxRendererOptions(category, params.styleId);
    const rendererId = resolveWiredVariableFxRenderer(category, params.styleId, params.rendererId ?? -1);
    const segmentRenderer = wiredVariableFxSegmentRenderer(category, params.styleId, params.categoryExtra, rendererId);
    const updateMask = params.updateMask ?? 0;
    const supportsSegments = wiredVariableFxRendererSupportsSegments(segmentRenderer);
    const holderTarget: WiredVariablePickerTarget = params.source === WIRED_FX_SOURCE.FURNI ? 'furni' : 'user';
    const needsAudience = params.visibility === WIRED_FX_VISIBILITY.HAS_VARIABLE || params.visibility === WIRED_FX_VISIBILITY.HAS_VARIABLE_WITH_VALUE;
    const showsIcon = category === WIRED_FX_CATEGORY.NUMBER_DISPLAY || category === WIRED_FX_CATEGORY.BOSS_BAR;

    const holderEntries = useMemo(
        () =>
            customOnly(
                buildWiredVariablePickerEntries(holderTarget, 'change-reference', holderTarget === 'furni' ? furniVariableDefinitions : userVariableDefinitions)
            ),
        [holderTarget, userVariableDefinitions, furniVariableDefinitions]
    );
    const roomEntries = useMemo(
        () => customOnly(buildWiredVariablePickerEntries('global', 'change-reference', roomVariableDefinitions)),
        [roomVariableDefinitions]
    );
    const audienceEntries = useMemo(
        () => customOnly(buildWiredVariablePickerEntries('user', 'change-reference', userVariableDefinitions)),
        [userVariableDefinitions]
    );

    useEffect(() => {
        const read = readWiredVariableFxParams(trigger?.intData ?? [], category);

        // AIR's editor only offers the style's colours and widths; anything else becomes its default.
        setParams({ ...read, ...sanitizeWiredVariableFxAppearance(category, read.styleId, read.colorId, read.widthId) });
        setTokens(readWiredVariableFxTokens(trigger?.stringData ?? ''));
        setRangeError(false);
    }, [trigger, category]);

    const patch = (changes: Partial<IWiredVariableFxParams>) => setParams((previous) => ({ ...previous, ...changes }));
    const patchTokens = (changes: Partial<IWiredVariableFxTokens>) => setTokens((previous) => ({ ...previous, ...changes }));

    const validate = () => {
        const invalid = usesRange && params.defaultMax <= params.defaultMin;

        setRangeError(invalid);

        return !invalid;
    };

    const save = () => {
        setIntParams(writeWiredVariableFxParams({ ...params, rendererId }));
        setStringParam(writeWiredVariableFxTokens(tokens));
    };

    // AIR 1.0.31: the style and icon menus are hierarchical. A campaign's entries sit in a column of their own,
    // opened from the row that names the campaign, in the place of its first entry.
    const groupLabel = (group: string) => localizeWithFallback(`wiredfurni.params.variablefx.icon.${group}`, WIRED_FX_ICON_GROUP_NAMES[group] ?? group);

    const grouped = (entries: { label: string; value: string; group?: string }[]): IHierarchicalDropdownOption[] => {
        const result: IHierarchicalDropdownOption[] = [];
        const branches = new Map<string, IHierarchicalDropdownOption>();

        for (const entry of entries) {
            const leaf = { label: entry.label, value: entry.value };

            if (!entry.group) {
                result.push(leaf);
                continue;
            }

            let branch = branches.get(entry.group);

            if (!branch) {
                branch = { label: groupLabel(entry.group), children: [] };
                branches.set(entry.group, branch);
                result.push(branch);
            }

            branch.children.push(leaf);
        }

        return result;
    };

    const styleOptions = grouped(
        styles.map((entry) => ({ label: localizeWithFallback(entry.key, entry.fallback), value: String(entry.styleId), group: entry.group }))
    );

    const iconOptions = grouped([
        { label: localizeWithFallback('wiredfurni.params.variablefx.icon.none', 'None'), value: '' },
        ...groupWiredFxIcons(WIRED_FX_ICONS).flatMap((option) =>
            (option.children ?? [option.id]).map((icon) => ({
                label: localizeWithFallback(`wiredfurni.params.variablefx.icon.${icon}`, wiredFxIconFallbackName(icon)),
                value: icon,
                group: option.children ? option.id : undefined
            }))
        )
    ]);

    const overrideRow = (
        label: string,
        enabled: boolean,
        target: number,
        token: string,
        onChange: (enabled: boolean, target: number, token: string) => void,
        scope: string
    ) => (
        <div className="flex flex-col gap-1 octane-wired-fx-editor__override">
            <label className="flex items-center gap-1 cursor-pointer">
                <Checkbox checked={enabled} onCheckedChange={(nextChecked) => onChange(nextChecked, target, token)} />
                <Text>{label}</Text>
            </label>
            {enabled && (
                <div className="flex flex-col gap-1 pl-4">
                    <Select className="form-select form-select-sm" value={target} onChange={(event) => onChange(enabled, Number(event.target.value), '')}>
                        {TARGET_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {localizeWithFallback(option.key, option.fallback)}
                            </option>
                        ))}
                    </Select>
                    <WiredVariablePicker
                        entries={target === WIRED_FX_OVERRIDE_TARGET.GLOBAL ? roomEntries : holderEntries}
                        recentScope={scope}
                        selectedToken={token}
                        onSelect={(entry) => onChange(enabled, target, entry.token)}
                    />
                </div>
            )}
        </div>
    );

    const notApplicable = localizeWithFallback('wiredfurni.params.variablefx.not_applicable', 'Not applicable');

    // AIR's VariableFxEditorMetadata.categoryUses*Selector: a row shows when any style of the category uses it,
    // and is greyed out ("Not applicable") for a style that does not.
    const categoryAppearances = styles.map((entry) => wiredVariableFxAppearance(category, entry.styleId));
    const usesColor = categoryAppearances.some((entry) => entry.colors.some((colorId) => colorId !== WIRED_FX_COLOR_NOT_APPLICABLE));
    const usesWidth = categoryAppearances.some((entry) => entry.widths.some((widthId) => widthId !== WIRED_FX_WIDTH.NOT_APPLICABLE));
    const usesRenderer = styles.some((entry) => wiredVariableFxRendererOptions(category, entry.styleId).length > 1);
    const usesSubRenderer = category === WIRED_FX_CATEGORY.LEVELLING_PROGRESS;
    const usesSegments =
        usesSubRenderer ||
        styles.some((entry) => wiredVariableFxRendererOptions(category, entry.styleId).some((id) => wiredVariableFxRendererSupportsSegments(id)));
    const subRendererApplies = usesSubRenderer && rendererId === WIRED_FX_RENDERER.LEVEL_WITH_PROGRESS;
    const colorApplies = appearance.colors.some((colorId) => colorId !== WIRED_FX_COLOR_NOT_APPLICABLE);
    const widthApplies = appearance.widths.some((widthId) => widthId !== WIRED_FX_WIDTH.NOT_APPLICABLE) && !(supportsSegments && params.segments > 0);
    const segmentOptions = Array.from({ length: WIRED_FX_SEGMENTS_MAX + 1 }, (_, index) => index);

    // The audience: only the holder or their team make sense for a user fx (AIR leaves them out for furni).
    const audienceOptions = VISIBILITY_OPTIONS.filter(
        (option) => params.source === WIRED_FX_SOURCE.USER || (option.value !== WIRED_FX_VISIBILITY.ONLY_USER && option.value !== WIRED_FX_VISIBILITY.GAME_TEAM)
    );

    const namedRow = (label: string, control: ReactNode) => (
        <div className="octane-wired-fx-editor__named-row">
            <Text className="octane-wired-fx-editor__name">{label}</Text>
            {control}
        </div>
    );

    const namedSelect = (
        label: string,
        value: number,
        options: { value: number; label: string }[],
        onChange: (value: number) => void,
        disabled = false,
        testId?: string
    ) =>
        namedRow(
            label,
            <Select
                className="form-select form-select-sm"
                data-testid={testId}
                disabled={disabled || options.length < 2}
                value={disabled ? WIRED_FX_COLOR_NOT_APPLICABLE : value}
                onChange={(event) => onChange(Number(event.target.value))}
            >
                {disabled ? (
                    <option value={WIRED_FX_COLOR_NOT_APPLICABLE}>{notApplicable}</option>
                ) : (
                    options.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))
                )}
            </Select>
        );

    // AIR keeps the source type in the header: whose variable the fx draws.
    const sourceSwitch = (
        <fieldset className="octane-wired__give-var-targets min-w-auto">
            {SOURCE_OPTIONS.map((option) => (
                <BaseButton
                    key={option.value}
                    aria-label={localizeWithFallback(option.key, option.fallback)}
                    aria-pressed={params.source === option.value}
                    className={`octane-wired__give-var-target octane-wired__give-var-target--${option.value === WIRED_FX_SOURCE.USER ? 'user' : 'furni'} ${params.source === option.value ? 'is-active' : ''}`}
                    data-testid={`fx-source-${option.value}`}
                    onClick={() => {
                        if (params.source === option.value) return;

                        patch({
                            source: option.value,
                            ...(option.value === WIRED_FX_SOURCE.FURNI &&
                            (params.visibility === WIRED_FX_VISIBILITY.ONLY_USER || params.visibility === WIRED_FX_VISIBILITY.GAME_TEAM)
                                ? { visibility: WIRED_FX_VISIBILITY.EVERYONE }
                                : {})
                        });
                        patchTokens({ overrideMinToken: '', overrideMaxToken: '' });
                    }}
                >
                    <WiredIcon alt="" src={option.icon} />
                </BaseButton>
            ))}
        </fieldset>
    );

    const sectionTitle = (key: string, fallback: string) => <Text bold>{localizeWithFallback(key, fallback)}</Text>;

    return (
        <NativeTextTree>
            <WiredExtraBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                validate={validate}
                widthModifier={1.45}
                allowScrolling
                headerOption={sourceSwitch}
            >
                <div className="octane-wired-fx-editor">
                    {category === WIRED_FX_CATEGORY.LEVELLING_PROGRESS && (
                        <Text className="octane-wired-fx-editor__info" data-native-wrap="">
                            {localizeWithFallback(
                                'wiredfurni.params.variablefx.levelling_progress.info',
                                'Levels come from the level-up system addon on the same tile; without one the badge shows level 1.'
                            )}
                        </Text>
                    )}
                    {category === WIRED_FX_CATEGORY.LEVELLING_PROGRESS && <div className="octane-wired-fx-editor__divider" />}

                    {/* AIR's VisualizationSettingsPreset: the style beside its title, then the preview and its settings in one frame. */}
                    <div className="octane-wired-fx-editor__section">
                        <div className="octane-wired-fx-editor__style-row">
                            {sectionTitle('wiredfurni.params.variablefx.visualization.style', 'Style:')}
                            <HierarchicalDropdown
                                aria-label={localizeWithFallback('wiredfurni.params.variablefx.visualization.style', 'Style:')}
                                className="octane-wired-fx-editor__style"
                                data-testid="fx-style"
                                options={styleOptions}
                                value={String(params.styleId)}
                                onChange={(next) => {
                                    const styleId = Number(next);

                                    patch({ styleId, ...sanitizeWiredVariableFxAppearance(category, styleId, params.colorId, params.widthId) });
                                }}
                            />
                        </div>
                        <div className="octane-wired-fx-editor__frame">
                            <WiredVariableFxPreview category={category} params={params} tokens={tokens} />
                            <div className="octane-wired-fx-editor__settings">
                                <Text bold className="octane-wired-fx-editor__settings-title">
                                    {localizeWithFallback('wiredfurni.params.variablefx.visualization', 'Configurations:')}
                                </Text>
                                <div className="octane-wired-fx-editor__named-list">
                                    {usesColor &&
                                        namedSelect(
                                            localizeWithFallback('wiredfurni.params.variablefx.visualization.color', 'Colour'),
                                            params.colorId,
                                            appearance.colors.map((colorId) => ({
                                                value: colorId,
                                                label: wiredVariableFxColorLabel(colorId, (key, fallback) => localizeWithFallback(key, fallback), category)
                                            })),
                                            (colorId) => patch({ colorId }),
                                            !colorApplies,
                                            'fx-color'
                                        )}
                                    {usesWidth &&
                                        namedSelect(
                                            localizeWithFallback('wiredfurni.params.variablefx.visualization.width', 'Width'),
                                            params.widthId,
                                            appearance.widths.map((widthId) => ({
                                                value: widthId,
                                                label: localizeWithFallback(
                                                    `wiredfurni.params.variablefx.width.${widthId}`,
                                                    WIRED_FX_WIDTH_NAMES[widthId] ?? String(widthId)
                                                )
                                            })),
                                            (widthId) => patch({ widthId }),
                                            !widthApplies,
                                            'fx-width'
                                        )}
                                    {usesRenderer &&
                                        namedSelect(
                                            localizeWithFallback('wiredfurni.params.variablefx.visualization.renderer', 'Renderer'),
                                            rendererId,
                                            rendererOptions.map((value) => ({
                                                value,
                                                label: localizeWithFallback(`wiredfurni.params.variablefx.renderer.${value}`, String(value))
                                            })),
                                            (picked) => patch({ rendererId: picked }),
                                            rendererOptions.length < 2
                                        )}
                                    {usesSubRenderer &&
                                        namedSelect(
                                            localizeWithFallback('wiredfurni.params.variablefx.visualization.sub_renderer', 'Bar beside the badge'),
                                            params.categoryExtra,
                                            LEVEL_BAR_OPTIONS.map((option) => ({
                                                value: option.value,
                                                label: localizeWithFallback(option.key, option.fallback)
                                            })),
                                            (categoryExtra) => patch({ categoryExtra }),
                                            !subRendererApplies
                                        )}
                                    {usesSegments &&
                                        namedSelect(
                                            localizeWithFallback('wiredfurni.params.variablefx.visualization.segments', 'Segments'),
                                            params.segments,
                                            segmentOptions.map((value) => ({
                                                value,
                                                label:
                                                    value === 0
                                                        ? localizeWithFallback(
                                                              'wiredfurni.params.variablefx.visualization.segments.not_specified',
                                                              'Not specified'
                                                          )
                                                        : String(value)
                                            })),
                                            (segments) => patch({ segments }),
                                            !supportsSegments,
                                            'fx-segments'
                                        )}
                                    {showsIcon &&
                                        namedRow(
                                            localizeWithFallback('wiredfurni.params.variablefx.visualization.icon', 'Icon'),
                                            <HierarchicalDropdown
                                                aria-label={localizeWithFallback('wiredfurni.params.variablefx.visualization.icon', 'Icon')}
                                                data-testid="fx-icon"
                                                options={iconOptions}
                                                value={tokens.icon ?? ''}
                                                onChange={(icon) => patchTokens({ icon })}
                                            />
                                        )}
                                    {category === WIRED_FX_CATEGORY.NUMBER_DISPLAY &&
                                        namedSelect(
                                            localizeWithFallback('wiredfurni.params.variablefx.visualization.icon_alignment', 'Icon alignment'),
                                            params.categoryExtra,
                                            WIRED_FX_NUMBER_ALIGNMENTS.map((alignment, index) => ({
                                                value: index,
                                                label: localizeWithFallback(`wiredfurni.params.variablefx.icon_alignment.${alignment}`, alignment)
                                            })),
                                            (categoryExtra) => patch({ categoryExtra }),
                                            !tokens.icon
                                        )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {usesRange && (
                        <>
                            <div className="octane-wired-fx-editor__divider" />
                            {/* AIR's ValueRangePreset. */}
                            <div className="octane-wired-fx-editor__section">
                                {sectionTitle('wiredfurni.params.variablefx.value_range', 'Value range')}
                                <Text className="octane-wired-fx-editor__info" data-native-wrap="">
                                    {localizeWithFallback(
                                        'wiredfurni.params.variablefx.value_range.info',
                                        'The values drawn as empty and full, unless a variable overrides them.'
                                    )}
                                </Text>
                                <div className="octane-wired-fx-editor__range-row">
                                    <Text>{localizeWithFallback('wiredfurni.params.variablefx.min', 'Min:')}</Text>
                                    <OctaneInput
                                        type="number"
                                        inputSize="sm"
                                        data-testid="fx-min"
                                        value={params.defaultMin}
                                        onChange={(event) => patch({ defaultMin: toInt(event.target.value, 0) })}
                                    />
                                    <Text>-</Text>
                                    <Text>{localizeWithFallback('wiredfurni.params.variablefx.max', 'Max:')}</Text>
                                    <OctaneInput
                                        type="number"
                                        inputSize="sm"
                                        data-testid="fx-max"
                                        value={params.defaultMax}
                                        onChange={(event) => patch({ defaultMax: toInt(event.target.value, 100) })}
                                    />
                                </div>
                                {rangeError && (
                                    <Text small={true} className="text-red-500">
                                        {localizeWithFallback('wiredfurni.params.variablefx.validation.range', 'The maximum has to be above the minimum.')}
                                    </Text>
                                )}
                            </div>
                        </>
                    )}

                    <div className="octane-wired-fx-editor__divider" />

                    {/* AIR's VisibilitySettingsPreset, collapsed. */}
                    <CollapsibleSection
                        className="octane-wired-fx-editor__collapsible"
                        triggerClassName="octane-wired-fx-editor__collapsible-trigger"
                        title={sectionTitle('wiredfurni.params.variablefx.visibility', 'Visibility settings')}
                    >
                        <div className="octane-wired-fx-editor__collapsible-body">
                            {SHOW_MODE_OPTIONS.map((option) => (
                                <div key={option.value} className="flex flex-col gap-1">
                                    <label className="flex items-center gap-1 cursor-pointer">
                                        <Radio
                                            checked={params.showMode === option.value}
                                            name="octane-wired-fx-show-mode"
                                            value={String(option.value)}
                                            onCheckedChange={() => patch({ showMode: option.value })}
                                        />
                                        <Text>{localizeWithFallback(option.key, option.fallback)}</Text>
                                    </label>
                                    {option.value === WIRED_FX_SHOW_MODE.WHEN_CHANGES && (
                                        <div
                                            className={`octane-wired-fx-editor__changes ${params.showMode === WIRED_FX_SHOW_MODE.WHEN_CHANGES ? '' : 'is-disabled'}`}
                                            data-testid="fx-when-changes"
                                        >
                                            <div className="grid grid-cols-2 gap-1">
                                                {UPDATE_MASK_OPTIONS.map((mask) => (
                                                    <label key={mask.bit} className="flex items-center gap-1 cursor-pointer">
                                                        <Checkbox
                                                            checked={(updateMask & mask.bit) !== 0}
                                                            disabled={params.showMode !== WIRED_FX_SHOW_MODE.WHEN_CHANGES}
                                                            onCheckedChange={(nextChecked) =>
                                                                patch({ updateMask: nextChecked ? updateMask | mask.bit : updateMask & ~mask.bit })
                                                            }
                                                        />
                                                        <Text>{localizeWithFallback(mask.key, mask.fallback)}</Text>
                                                    </label>
                                                ))}
                                            </div>
                                            <div className="octane-wired-fx-editor__divider" />
                                            <div className="flex items-center gap-1">
                                                <Text>{localizeWithFallback('wiredfurni.params.variablefx.show_duration', 'Duration (milliseconds):')}</Text>
                                                <OctaneInput
                                                    type="number"
                                                    inputSize="sm"
                                                    data-testid="fx-show-duration"
                                                    disabled={params.showMode !== WIRED_FX_SHOW_MODE.WHEN_CHANGES}
                                                    min={WIRED_FX_SHOW_DURATION_MIN_MS}
                                                    max={WIRED_FX_SHOW_DURATION_MAX_MS}
                                                    step={100}
                                                    value={params.showDurationMs}
                                                    onChange={(event) =>
                                                        patch({
                                                            showDurationMs: Math.max(
                                                                WIRED_FX_SHOW_DURATION_MIN_MS,
                                                                Math.min(
                                                                    WIRED_FX_SHOW_DURATION_MAX_MS,
                                                                    toInt(event.target.value, WIRED_FX_SHOW_DURATION_MIN_MS)
                                                                )
                                                            )
                                                        })
                                                    }
                                                />
                                            </div>
                                            <div className="octane-wired-fx-editor__divider" />
                                            <label className="flex items-center gap-1 cursor-pointer">
                                                <Checkbox
                                                    checked={!!params.showOnHover}
                                                    data-testid="fx-mouse-hover"
                                                    disabled={params.showMode !== WIRED_FX_SHOW_MODE.WHEN_CHANGES}
                                                    onCheckedChange={(nextChecked) => patch({ showOnHover: nextChecked })}
                                                />
                                                <Text>{localizeWithFallback('wiredfurni.params.variablefx.mouse_hover', 'Show on cursor hover')}</Text>
                                            </label>
                                        </div>
                                    )}
                                </div>
                            ))}

                            <div className="octane-wired-fx-editor__named-list">
                                {namedSelect(
                                    localizeWithFallback('wiredfurni.params.variablefx.visibility.audience', 'Who sees it'),
                                    params.visibility,
                                    audienceOptions.map((option) => ({ value: option.value, label: localizeWithFallback(option.key, option.fallback) })),
                                    (visibility) => patch({ visibility })
                                )}
                            </div>

                            {needsAudience && (
                                <div className="flex flex-col gap-1 pl-4">
                                    <WiredVariablePicker
                                        entries={audienceEntries}
                                        recentScope="variable-fx-audience"
                                        selectedToken={tokens.audienceToken}
                                        onSelect={(entry) => patchTokens({ audienceToken: entry.token })}
                                    />
                                    {params.visibility === WIRED_FX_VISIBILITY.HAS_VARIABLE_WITH_VALUE && (
                                        <div className="flex items-center gap-1">
                                            <Text>{localizeWithFallback('wiredfurni.params.variablefx.audience_popup.value', 'Value:')}</Text>
                                            <OctaneInput
                                                type="number"
                                                inputSize="sm"
                                                data-testid="fx-audience-value"
                                                value={params.audienceValue}
                                                onChange={(event) => patch({ audienceValue: toInt(event.target.value, 0) })}
                                            />
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </CollapsibleSection>

                    {usesRange && (
                        <>
                            <div className="octane-wired-fx-editor__divider" />
                            {/* AIR's AdvancedRangePreset, collapsed. */}
                            <CollapsibleSection
                                className="octane-wired-fx-editor__collapsible"
                                triggerClassName="octane-wired-fx-editor__collapsible-trigger"
                                title={sectionTitle('wiredfurni.params.variablefx.advanced.range', 'Advanced value range')}
                            >
                                <div className="octane-wired-fx-editor__collapsible-body">
                                    {overrideRow(
                                        localizeWithFallback('wiredfurni.params.variablefx.advanced.override_min', 'Take the minimum from a variable'),
                                        params.overrideMinEnabled,
                                        params.overrideMinTarget,
                                        tokens.overrideMinToken,
                                        (enabled, target, token) => {
                                            patch({ overrideMinEnabled: enabled, overrideMinTarget: target });
                                            patchTokens({ overrideMinToken: token });
                                        },
                                        'variable-fx-override-min'
                                    )}
                                    {overrideRow(
                                        localizeWithFallback('wiredfurni.params.variablefx.advanced.override_max', 'Take the maximum from a variable'),
                                        params.overrideMaxEnabled,
                                        params.overrideMaxTarget,
                                        tokens.overrideMaxToken,
                                        (enabled, target, token) => {
                                            patch({ overrideMaxEnabled: enabled, overrideMaxTarget: target });
                                            patchTokens({ overrideMaxToken: token });
                                        },
                                        'variable-fx-override-max'
                                    )}
                                </div>
                            </CollapsibleSection>
                        </>
                    )}

                    <div className="octane-wired-fx-editor__divider" />

                    <CollapsibleSection
                        className="octane-wired-fx-editor__collapsible"
                        triggerClassName="octane-wired-fx-editor__collapsible-trigger"
                        title={sectionTitle('wiredfurni.params.variablefx.stack_order', 'Order in the fx stack')}
                    >
                        <div className="octane-wired-fx-editor__collapsible-body">
                            <Text className="octane-wired-fx-editor__info" data-native-wrap="">
                                {localizeWithFallback(
                                    'wiredfurni.params.variablefx.stack_order.info',
                                    "Higher values place this fx lower in the object's fx stack."
                                )}
                            </Text>
                            <OctaneInput
                                type="number"
                                inputSize="sm"
                                data-testid="fx-stack-order"
                                value={params.stackOrder ?? 0}
                                onChange={(event) => patch({ stackOrder: Math.max(-2147483648, Math.min(2147483647, toInt(event.target.value, 0))) })}
                            />
                        </div>
                    </CollapsibleSection>
                </div>
            </WiredExtraBaseView>
        </NativeTextTree>
    );
};
