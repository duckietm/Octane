import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { WiredActionLayoutCode } from '../../../../api/wired/WiredActionLayoutCode';
import { buildOwnedGroupRows, type IWiredGroupDropdownRow, WIRED_GROUP_NONE_KEY, writeGroupMembershipAction } from '../../../../api/wired/WiredGroupMembership';
import { Text } from '../../../../common';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredSourcesSelector } from '../WiredSourcesSelector';
import { WiredActionBaseView } from './WiredActionBaseView';

const ROW_FALLBACKS: Record<string, string> = {
    [WIRED_GROUP_NONE_KEY]: 'You do not own any groups',
    'wiredfurni.params.group.select': 'Select a group'
};

/**
 * Official wf_act_invite_group (65) and wf_act_remove_group (66), AIR GroupMembershipAction: one of the groups the editor
 * owns (wired context 9). intParams invite `[groupId]`, remove `[groupId, cancelInvitation]`; 0 is no group.
 */
export const WiredActionGroupMembershipView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const isRemove = trigger?.code === WiredActionLayoutCode.REMOVE_FROM_GROUP;
    const [groupId, setGroupId] = useState(0);
    const [cancelInvitation, setCancelInvitation] = useState(false);
    const [userSource, setUserSource] = useState(0);
    // AIR builds the list once when the editor opens, around the stored id, so picking a group keeps the rows as they are.
    const [rows, setRows] = useState<IWiredGroupDropdownRow[]>([]);

    useEffect(() => {
        if (!trigger) return;

        const built = buildOwnedGroupRows(trigger.ownedGroups, trigger.intData?.[0] ?? 0);

        setRows(built.rows);
        setGroupId(built.selected);
        setCancelInvitation(trigger.intData?.[1] === 1);
        setUserSource(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams(writeGroupMembershipAction(groupId, isRemove, cancelInvitation));
        setStringParam('');
        setSourceTypes({ furni: [], users: [userSource] });
    };

    const title = localizeWithFallback('wiredfurni.params.group.owned', 'Groups you own');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={<WiredSourcesSelector showUsers={true} userSource={userSource} onChangeUsers={setUserSource} />}
            >
                <div className="flex flex-col gap-1">
                    <Text bold>{title}</Text>
                    <Select
                        aria-label={title}
                        className="form-select form-select-sm"
                        data-testid="wired-group-owned"
                        value={groupId}
                        onChange={(event) => setGroupId(parseInt(event.target.value, 10) || 0)}
                    >
                        {rows.map((row) => (
                            <option key={row.value} value={row.value}>
                                {row.nameKey ? localizeWithFallback(row.nameKey, ROW_FALLBACKS[row.nameKey] ?? '') : row.label}
                            </option>
                        ))}
                    </Select>
                </div>
                {isRemove && (
                    <label className="flex items-center gap-1 cursor-pointer">
                        <Checkbox checked={cancelInvitation} onCheckedChange={(checked) => setCancelInvitation(!!checked)} />
                        <Text>{localizeWithFallback('wiredfurni.params.group.cancel_invitation', 'Cancel group invitation if it exists')}</Text>
                    </label>
                )}
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
