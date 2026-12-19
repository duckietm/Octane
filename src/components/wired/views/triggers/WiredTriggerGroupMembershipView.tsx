import { GetWiredGroupsComposer, WiredGroupsEvent } from '@octane/renderer';
import { type FC, useEffect, useMemo, useState } from 'react';
import { localizeWithFallback, SendMessageComposer, WiredFurniType } from '../../../../api';
import {
    GROUP_MEMBERSHIP_JOINED,
    GROUP_MEMBERSHIP_LEFT,
    GROUP_MEMBERSHIP_PICKED_GROUP,
    GROUP_MEMBERSHIP_ROOM_GROUP,
    type IWiredGroupOption,
    readGroupMembershipTrigger,
    writeGroupMembershipTriggerString
} from '../../../../api/wired/WiredGroupMembership';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';
import { useMessageEvent, useUserGroups, useWired } from '../../../../hooks';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

const MODE_FALLBACKS = ['Current group', 'Select from list'];
const CHANGE_FALLBACKS = ['Joins the group', 'Leaves the group'];

/**
 * Official wf_trg_group_membership (31, AIR `?_-Ev?`): fires when a user joins (0) or leaves (1) the room's group or a
 * picked one. intParams `[change]`, stringParam the picked group's id or "" for the room's group. The list is the
 * editor's groups from the wired groups packet (AIR 1942 / 973); until it answers, the groups the client already knows.
 */
export const WiredTriggerGroupMembershipView: FC<{}> = () => {
    const { trigger = null, setIntParams = null, setStringParam = null } = useWired('trigger', 'setIntParams', 'setStringParam');
    const { data: knownGroups = [] } = useUserGroups();
    const [wiredGroups, setWiredGroups] = useState<IWiredGroupOption[] | null>(null);
    const [mode, setMode] = useState(GROUP_MEMBERSHIP_ROOM_GROUP);
    const [groupId, setGroupId] = useState(0);
    // The id the box was opened with: the list is built around it, not around what is picked since.
    const [storedGroupId, setStoredGroupId] = useState(0);
    const [change, setChange] = useState(GROUP_MEMBERSHIP_JOINED);

    useMessageEvent<WiredGroupsEvent>(WiredGroupsEvent, (event) => {
        const groups = event.getParser()?.groups ?? [];

        setWiredGroups(groups.map((group) => ({ groupId: group.groupId, name: group.name })));
    });

    useEffect(() => {
        SendMessageComposer(new GetWiredGroupsComposer());
    }, []);

    useEffect(() => {
        if (!trigger) return;

        const stored = readGroupMembershipTrigger(trigger.intData, trigger.stringData);

        setMode(stored.mode);
        setGroupId(stored.groupId);
        setStoredGroupId(stored.groupId);
        setChange(stored.change);
    }, [trigger]);

    const groups = useMemo<IWiredGroupOption[]>(() => {
        const list = wiredGroups ?? knownGroups.map((group) => ({ groupId: group.groupId, name: group.groupName }));

        // A stored group the list does not hold (left since, or the list has not arrived) stays shown by its id.
        if (storedGroupId > 0 && !list.some((group) => group.groupId === storedGroupId))
            return [{ groupId: storedGroupId, name: `#${storedGroupId}` }, ...list];

        return list;
    }, [wiredGroups, knownGroups, storedGroupId]);

    const save = () => {
        setIntParams([change]);
        setStringParam(writeGroupMembershipTriggerString(mode, groupId));
    };

    const groupLabel = localizeWithFallback('wiredfurni.tooltip.group', 'Choose a group');

    return (
        <NativeTextTree>
            <WiredTriggerBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE} save={save}>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.groupselection', 'Choose group:')}</Text>
                    {[GROUP_MEMBERSHIP_ROOM_GROUP, GROUP_MEMBERSHIP_PICKED_GROUP].map((value) => (
                        <label key={value} className="flex items-center gap-1 cursor-pointer">
                            <Radio checked={mode === value} name="wiredGroupMembershipMode" onCheckedChange={() => setMode(value)} />
                            <Text>{localizeWithFallback(`wiredfurni.params.grouptype.${value}`, MODE_FALLBACKS[value])}</Text>
                        </label>
                    ))}
                    {mode === GROUP_MEMBERSHIP_PICKED_GROUP && (
                        <Select
                            aria-label={groupLabel}
                            className="form-select form-select-sm"
                            data-testid="wired-group-membership-group"
                            value={groupId}
                            onChange={(event) => setGroupId(parseInt(event.target.value, 10) || 0)}
                        >
                            {!storedGroupId && <option value={0}>{groupLabel}</option>}
                            {groups.map((group) => (
                                <option key={group.groupId} value={group.groupId}>
                                    {group.name}
                                </option>
                            ))}
                        </Select>
                    )}
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.group_membership_change', 'Trigger when a user:')}</Text>
                    {[GROUP_MEMBERSHIP_JOINED, GROUP_MEMBERSHIP_LEFT].map((value) => (
                        <label key={value} className="flex items-center gap-1 cursor-pointer">
                            <Radio checked={change === value} name="wiredGroupMembershipChange" onCheckedChange={() => setChange(value)} />
                            <Text>
                                {localizeWithFallback(
                                    `wiredfurni.params.group_membership_change.${value === GROUP_MEMBERSHIP_LEFT ? 'leave' : 'join'}`,
                                    CHANGE_FALLBACKS[value]
                                )}
                            </Text>
                        </label>
                    ))}
                </div>
            </WiredTriggerBaseView>
        </NativeTextTree>
    );
};
