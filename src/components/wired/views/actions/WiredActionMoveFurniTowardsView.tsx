import { type FC, useEffect, useState } from 'react';
import { LocalizeText, localizeWithFallback, WiredFurniType } from '../../../../api';
import sourceFurniIcon from '../../../../assets/images/wired/source_furni.png';
import sourceUserIcon from '../../../../assets/images/wired/source_user.png';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { CollapsibleSection } from '../../../../common/CollapsibleSection';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { useWired } from '../../../../hooks';
import { WiredFurniSelectionSourceRow } from '../WiredFurniSelectionSourceRow';
import { WiredIcon } from '../WiredIcon';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { sortWiredSourceOptions, useAvailableUserSources, WiredSourcesSelector } from '../WiredSourcesSelector';
import { WiredActionBaseView } from './WiredActionBaseView';

export const MOVE_TOWARDS_MIN_TILES = 1;
export const MOVE_TOWARDS_MAX_TILES = 100;

export const clampMoveTowardsTiles = (value: number): number =>
    Number.isFinite(value) ? Math.min(MOVE_TOWARDS_MAX_TILES, Math.max(MOVE_TOWARDS_MIN_TILES, Math.trunc(value))) : MOVE_TOWARDS_MIN_TILES;

// The picks are the moving furni's list, so the target furni come from the trigger, a selector or a signal.
const TARGET_FURNI_SOURCES = sortWiredSourceOptions(
    [
        { value: 0, label: 'wiredfurni.params.sources.furni.0' },
        { value: 200, label: 'wiredfurni.params.sources.furni.200' },
        { value: 201, label: 'wiredfurni.params.sources.furni.201' }
    ],
    'furni'
);

const TARGET_USER_SOURCES = sortWiredSourceOptions(
    [
        { value: 0, label: 'wiredfurni.params.sources.users.0' },
        { value: 11, label: 'wiredfurni.params.sources.users.11' },
        { value: 200, label: 'wiredfurni.params.sources.users.200' },
        { value: 201, label: 'wiredfurni.params.sources.users.201' }
    ],
    'users'
);

/**
 * Official wf_act_move_furni_towards (81, AIR `?_-B2L?`): the furni walk up to N tiles (1-100) towards a target along
 * Habbo's pathfinding. intParams `[targetIsUser, tiles]`; furni slot 0 the moving furni, the target the merged
 * selection [[1, 0]] (furni slot 1 or user slot 0).
 */
export const WiredActionMoveFurniTowardsView: FC = () => {
    const { trigger = null, setIntParams = null, setSourceTypes = null } = useWired('trigger', 'setIntParams', 'setSourceTypes');
    const [targetIsUser, setTargetIsUser] = useState(false);
    const [tiles, setTiles] = useState(String(MOVE_TOWARDS_MIN_TILES));
    const [moveSource, setMoveSource] = useState(100);
    const [targetFurniSource, setTargetFurniSource] = useState(0);
    const [targetUserSource, setTargetUserSource] = useState(0);
    const availableUserSources = useAvailableUserSources(trigger, TARGET_USER_SOURCES);

    useEffect(() => {
        if (!trigger) return;

        setTargetIsUser(trigger.intData?.[0] === 1);
        setTiles(String(clampMoveTowardsTiles(trigger.intData?.[1] ?? MOVE_TOWARDS_MIN_TILES)));
        setMoveSource(slotFurniSource(trigger));
        setTargetFurniSource(trigger.furniSourceTypes?.[1] ?? 0);
        setTargetUserSource(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams([targetIsUser ? 1 : 0, clampMoveTowardsTiles(parseInt(tiles, 10))]);
        setSourceTypes({ furni: [moveSource, targetFurniSource], users: [targetUserSource] });
    };

    const tilesLabel = localizeWithFallback('wiredfurni.params.move_towards.tiles', 'Number of tiles to move:');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={moveSource === 100 ? WiredFurniType.STUFF_SELECTION_OPTION_BY_ID : WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={
                    <div className="flex flex-col gap-2">
                        <WiredSourcesSelector
                            furniSource={moveSource}
                            furniTitle="wiredfurni.params.sources.furni.title.mv.0"
                            showFurni={true}
                            onChangeFurni={setMoveSource}
                        />
                        <hr className="m-0 bg-dark" />
                        <WiredFurniSelectionSourceRow
                            headerContent={
                                <div className="octane-wired__give-var-targets">
                                    {[
                                        { key: 'furni', icon: sourceFurniIcon, isUser: false },
                                        { key: 'user', icon: sourceUserIcon, isUser: true }
                                    ].map((button) => (
                                        <Hint key={button.key} content={LocalizeText(`wiredfurni.params.sources.${button.isUser ? 'users' : 'furni'}.title`)}>
                                            <BaseButton
                                                aria-label={LocalizeText(`wiredfurni.params.sources.${button.isUser ? 'users' : 'furni'}.title`)}
                                                className={`octane-wired__give-var-target octane-wired__give-var-target--${button.key} ${targetIsUser === button.isUser ? 'is-active' : ''}`}
                                                data-testid={`wired-move-towards-target-${button.key}`}
                                                type="button"
                                                onClick={() => setTargetIsUser(button.isUser)}
                                            >
                                                <WiredIcon alt={button.key} src={button.icon} />
                                            </BaseButton>
                                        </Hint>
                                    ))}
                                </div>
                            }
                            options={targetIsUser ? availableUserSources : TARGET_FURNI_SOURCES}
                            selectionActive={false}
                            selectionCount={0}
                            selectionEnabledValues={[]}
                            selectionKind={targetIsUser ? 'primary' : 'secondary'}
                            selectionLimit={0}
                            showSelectionToggle={false}
                            title="wiredfurni.params.sources.merged.title.target_location"
                            value={targetIsUser ? targetUserSource : targetFurniSource}
                            onChange={(value) => (targetIsUser ? setTargetUserSource(value) : setTargetFurniSource(value))}
                        />
                    </div>
                }
            >
                <Text small>
                    {localizeWithFallback('wiredfurni.params.move_towards.usage_info', "Makes furni move towards a location with Habbo's standard pathfinding")}
                </Text>
                <CollapsibleSection
                    className="flex flex-col gap-1"
                    defaultOpen={false}
                    title={<Text bold>{localizeWithFallback('wiredfurni.params.move_towards.distance', 'Override movement distance')}</Text>}
                >
                    <div className="flex items-center gap-1">
                        <Text>{tilesLabel}</Text>
                        <NumberInput
                            aria-label={tilesLabel}
                            className="form-control form-control-sm"
                            max={MOVE_TOWARDS_MAX_TILES}
                            min={MOVE_TOWARDS_MIN_TILES}
                            style={{ width: 64 }}
                            value={tiles}
                            onChange={(event) => setTiles(event.target.value)}
                        />
                    </div>
                </CollapsibleSection>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
