import { CreateLinkEvent, GroupSaveInformationComposer } from '@octane/renderer';
import { type Dispatch, type FC, type SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import { GetGroupMembers, type IGroupData, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../api';
import {
    GROUP_DESCRIPTION_MAX_LENGTH,
    GROUP_NAME_MAX_LENGTH,
    isBlankGroupName,
    isGroupDescriptionTooLong,
    isGroupNameTooLong
} from '../../../../api/groups/GroupIdentityLimits';
import { LayoutBadgeImageView } from '../../../../common';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useGroupAlert } from '../GroupNativeAlertView';
import { flatText, GroupBox, GroupDropMenu, GroupInput, GroupText } from '../GroupNativeLayout';
import { HandheldGroupIdentityView } from '../handheld/HandheldGroupTabViews';

/** A room a new group can live in; `hasRights` when someone was given rights there, which the group takes away. */
export interface GroupHomeRoom {
    id: number;
    name: string;
    hasRights?: boolean;
}

/** One list for every render: a new one each time would renew the save action, and with it the window, without end. */
const NO_ROOMS: GroupHomeRoom[] = [];

interface GroupTabIdentityViewProps {
    groupData: IGroupData;
    setGroupData: Dispatch<SetStateAction<IGroupData>>;
    setCloseAction: Dispatch<SetStateAction<{ action: () => boolean }>>;
    isCreator?: boolean;
    availableRooms?: GroupHomeRoom[];
    /** The last room made while the creator is open; a new one clears the chosen home room. */
    createdRoomId?: number;
}

// step_cont_1 sits at client y=128; every rectangle below is the layout rectangle inside it.
const STEP_Y = 128;

export const GroupTabIdentityView: FC<GroupTabIdentityViewProps> = (props) => {
    const { groupData = null, setGroupData = null, setCloseAction = null, isCreator = false, availableRooms = NO_ROOMS, createdRoomId = 0 } = props;
    const [groupName, setGroupName] = useState<string>('');
    const [groupDescription, setGroupDescription] = useState<string>('');
    const [groupHomeroomId, setGroupHomeroomId] = useState<number>(-1);
    const [seenCreatedRoomId, setSeenCreatedRoomId] = useState<number>(createdRoomId);
    /** The room whose lost rights were warned about: going on again accepts them. */
    const warnedRoomIdRef = useRef<number>(0);
    const showAlert = useGroupAlert();
    const isHandheld = useIsHandheld();

    if (seenCreatedRoomId !== createdRoomId) {
        setSeenCreatedRoomId(createdRoomId);
        setGroupHomeroomId(-1);
    }

    const saveIdentity = useCallback(() => {
        if (!groupData) return false;
        // The emulator refuses a blank name (also one of spaces) and names over 29 characters; editing used to send both.
        if ((isCreator && groupHomeroomId <= 0) || isBlankGroupName(groupName)) {
            showAlert({ title: LocalizeText('group.edit.error.title'), message: LocalizeText('group.edit.error.no.name.or.room.selected') });
            return false;
        }
        if (isGroupNameTooLong(groupName) || isGroupDescriptionTooLong(groupDescription)) {
            const message = isGroupNameTooLong(groupName)
                ? localizeWithFallback('group.edit.error.name.length', 'Group names can contain up to 29 characters.')
                : localizeWithFallback('group.edit.error.desc.length', 'Group descriptions can contain up to 254 characters.');
            showAlert({ title: LocalizeText('group.edit.error.title'), message: message });
            return false;
        }

        // A new group also carries the chosen home room, so a room-only change still has to be stored.
        const isRoomChanged = groupData.groupId <= 0 && groupHomeroomId !== groupData.groupHomeroomId;

        if (isRoomChanged && warnedRoomIdRef.current !== groupHomeroomId && availableRooms?.some((room) => room.id === groupHomeroomId && room.hasRights)) {
            warnedRoomIdRef.current = groupHomeroomId;
            showAlert({
                title: localizeWithFallback('group.edit.error.warning', 'Warning'),
                message: localizeWithFallback(
                    'group.edit.error.controllers',
                    'Someone has rights in this room. If you choose it as the home room, those rights are removed and replaced by the rights of the group. This is final. Are you sure you want to go on?'
                )
            });

            return false;
        }

        if (!isRoomChanged && groupName === groupData.groupName && groupDescription === groupData.groupDescription) return true;

        if (groupData.groupId <= 0) {
            if (groupHomeroomId <= 0) return false;

            setGroupData((prevValue) => {
                const newValue = { ...prevValue };

                newValue.groupName = groupName;
                newValue.groupDescription = groupDescription;
                newValue.groupHomeroomId = groupHomeroomId;

                return newValue;
            });

            return true;
        }

        SendMessageComposer(new GroupSaveInformationComposer(groupData.groupId, groupName, groupDescription || ''));
        setGroupData((prevValue) => ({ ...prevValue, groupName, groupDescription }));

        return true;
    }, [groupData, groupName, groupDescription, groupHomeroomId, setGroupData, showAlert, isCreator, availableRooms]);

    useEffect(() => {
        setGroupName(groupData.groupName || '');
        setGroupDescription(groupData.groupDescription || '');
        setGroupHomeroomId(groupData.groupHomeroomId);
    }, [groupData.groupId, groupData.groupName, groupData.groupDescription, groupData.groupHomeroomId]);

    useEffect(() => {
        setCloseAction({ action: saveIdentity });

        return () => setCloseAction(null);
    }, [setCloseAction, saveIdentity]);

    if (!groupData) return null;

    if (isHandheld)
        return (
            <HandheldGroupIdentityView
                badgeCode={groupData.groupBadgeParts.map((part) => part.previewCode || '').join('')}
                description={groupDescription}
                homeroomId={groupHomeroomId}
                isCreator={isCreator}
                membersCount={groupData.groupMembersCount ?? 0}
                name={groupName}
                rooms={availableRooms ?? []}
                onCreateRoom={() => CreateLinkEvent('navigator/create')}
                onDescription={setGroupDescription}
                onHomeroom={setGroupHomeroomId}
                onMembers={() => {
                    if (saveIdentity()) GetGroupMembers(groupData.groupId);
                }}
                onName={setGroupName}
            />
        );

    return (
        <div className="octane-group-native__step-body" style={{ top: STEP_Y }}>
            {!isCreator && (
                <>
                    <GroupBox height={94} kind="white" width={94} x={17} y={11}>
                        <GroupBox height={86} kind="tan" width={86} x={4} y={4} />
                        <div className="octane-group-native__badge" style={{ left: 27, top: 27 }}>
                            <LayoutBadgeImageView
                                badgeCode={groupData.groupBadgeParts.map((part) => part.previewCode || '').join('')}
                                isGroup={true}
                                isPreview={true}
                            />
                        </div>
                    </GroupBox>
                    <GroupText
                        align="center"
                        className="is-link"
                        overrides={{ underline: true }}
                        textStyle="u_bold"
                        text={LocalizeText('group.membercount', ['totalMembers'], [String(groupData.groupMembersCount ?? 0)])}
                        width={94}
                        x={17}
                        y={110}
                        onClick={() => {
                            if (saveIdentity()) GetGroupMembers(groupData.groupId);
                        }}
                    />
                </>
            )}
            <GroupText overrides={flatText(13, { bold: true })} text={LocalizeText('group.edit.name')} width={107} x={126} y={-8} />
            <GroupInput
                height={26}
                label={LocalizeText('group.edit.name')}
                maxLength={GROUP_NAME_MAX_LENGTH}
                value={groupName}
                width={247}
                x={126}
                y={14}
                onChange={setGroupName}
            />
            <GroupText overrides={flatText(13, { bold: true })} text={LocalizeText('group.edit.desc')} width={100} x={126} y={52} />
            <GroupInput
                height={80}
                label={LocalizeText('group.edit.desc')}
                maxLength={GROUP_DESCRIPTION_MAX_LENGTH}
                multiline
                value={groupDescription}
                width={247}
                x={126}
                y={74}
                onChange={setGroupDescription}
            />
            {isCreator && (
                <>
                    <GroupText overrides={flatText(13, { bold: true })} text={LocalizeText('group.edit.base')} width={101} x={126} y={166} />
                    <GroupDropMenu
                        height={26}
                        label={LocalizeText('group.edit.base')}
                        options={[
                            { value: -1, label: LocalizeText('group.edit.base.select.room') },
                            ...(availableRooms ?? []).map((room) => ({ value: room.id, label: room.name }))
                        ]}
                        value={groupHomeroomId > 0 ? groupHomeroomId : -1}
                        width={247}
                        x={126}
                        y={188}
                        onSelect={(value) => setGroupHomeroomId(value)}
                    />
                    <GroupText
                        height={38}
                        overrides={{ size: 13, italic: true }}
                        wrap
                        text={LocalizeText('group.edit.base.warning')}
                        width={247}
                        x={126}
                        y={214}
                    />
                    <GroupText
                        className="is-link"
                        height={38}
                        wrap
                        overrides={{ size: 13, underline: true }}
                        text={LocalizeText('group.createroom')}
                        width={247}
                        x={126}
                        y={252}
                        onClick={() => CreateLinkEvent('navigator/create')}
                    />
                </>
            )}
        </div>
    );
};
