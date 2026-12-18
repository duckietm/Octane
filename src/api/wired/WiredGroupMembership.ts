/**
 * The official group boxes: wf_act_invite_group / wf_act_remove_group (65 / 66, AIR GroupMembershipAction) and the
 * trigger wf_trg_group_membership (31, AIR `?_-Ev?`).
 */

export interface IWiredGroupOption {
    groupId: number;
    name: string;
}

/** One dropdown row; `nameKey` rows are texts (none / select), the others group names. */
export interface IWiredGroupDropdownRow {
    value: number;
    label: string;
    nameKey?: string;
}

export const WIRED_GROUP_NONE_KEY = 'wiredfurni.params.group.none';
export const WIRED_GROUP_SELECT_KEY = 'wiredfurni.params.group.select';

/**
 * AIR GroupMembershipAction.onEditStart: the owned groups (wired context 9); none owned is a single 0 row "you own no
 * group"; a stored id that is not among them puts a 0 row "select a group" first and selects it.
 */
export const buildOwnedGroupRows = (
    groups: readonly IWiredGroupOption[] | null | undefined,
    storedId: number
): { rows: IWiredGroupDropdownRow[]; selected: number } => {
    const rows: IWiredGroupDropdownRow[] = (groups ?? []).map((group) => ({ value: group.groupId, label: group.name }));
    const found = rows.some((row) => row.value === storedId);

    if (!rows.length) return { rows: [{ value: 0, label: '', nameKey: WIRED_GROUP_NONE_KEY }], selected: 0 };
    if (!found) rows.unshift({ value: 0, label: '', nameKey: WIRED_GROUP_SELECT_KEY });

    return { rows, selected: found ? storedId : 0 };
};

/** AIR readIntParamsFromForm: invite `[groupId]`, remove `[groupId, cancelInvitation]`. */
export const writeGroupMembershipAction = (groupId: number, isRemove: boolean, cancelInvitation: boolean): number[] =>
    isRemove ? [Math.max(0, groupId || 0), cancelInvitation ? 1 : 0] : [Math.max(0, groupId || 0)];

export const GROUP_MEMBERSHIP_ROOM_GROUP = 0;
export const GROUP_MEMBERSHIP_PICKED_GROUP = 1;
export const GROUP_MEMBERSHIP_JOINED = 0;
export const GROUP_MEMBERSHIP_LEFT = 1;

/** AIR `?_-Ev?.onEditStart`: an empty string is the room's group, anything else the picked group's id. */
export const readGroupMembershipTrigger = (
    intData: readonly number[] | null | undefined,
    stringData: string | null | undefined
): { mode: number; groupId: number; change: number } => {
    const text = (stringData ?? '').trim();
    const groupId = parseInt(text, 10);

    return {
        mode: text ? GROUP_MEMBERSHIP_PICKED_GROUP : GROUP_MEMBERSHIP_ROOM_GROUP,
        groupId: Number.isFinite(groupId) && groupId > 0 ? groupId : 0,
        change: intData?.[0] === GROUP_MEMBERSHIP_LEFT ? GROUP_MEMBERSHIP_LEFT : GROUP_MEMBERSHIP_JOINED
    };
};

/** AIR readStringParamFromForm: the picked id, "" for the room's group or when nothing is picked. */
export const writeGroupMembershipTriggerString = (mode: number, groupId: number): string =>
    mode === GROUP_MEMBERSHIP_PICKED_GROUP && groupId > 0 ? String(groupId) : '';
