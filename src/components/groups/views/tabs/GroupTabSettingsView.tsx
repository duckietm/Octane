import { GroupSavePreferencesComposer } from '@octane/renderer';
import { type Dispatch, type FC, type SetStateAction, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GroupSettingsText, type IGroupData, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../api';
import groupTypeIcon0 from '../../../../assets/images/groups/native/grouptype_icon_0.png';
import groupTypeIcon1 from '../../../../assets/images/groups/native/grouptype_icon_1.png';
import groupTypeIcon2 from '../../../../assets/images/groups/native/grouptype_icon_2.png';
import { BaseButton } from '../../../../common/BaseButton';
import { useNotificationActions } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { GroupBox, GroupText } from '../GroupNativeLayout';
import { GroupRichText } from '../GroupRichText';
import { HandheldGroupSettingsView } from '../handheld/HandheldGroupTabViews';

const STATES: string[] = ['regular', 'exclusive', 'private'];
const TYPE_ICONS: string[] = [groupTypeIcon0, groupTypeIcon1, groupTypeIcon2];

interface GroupTabSettingsViewProps {
    groupData: IGroupData;
    setGroupData: Dispatch<SetStateAction<IGroupData>>;
    setCloseAction: Dispatch<SetStateAction<{ action: () => boolean }>>;
}

// step_cont_5 sits at client y=111.
const STEP_Y = 111;

const PRIVATE_STATE = 2;

interface CheckProps {
    checked: boolean;
    kind: 'radio' | 'checkbox';
    x: number;
    y: number;
    label?: string;
    disabled?: boolean;
    onSelect: () => void;
}

const Check: FC<CheckProps> = ({ checked, kind, x, y, label, disabled = false, onSelect }) => (
    <BaseButton
        aria-checked={checked}
        aria-label={label}
        className={`octane-group-native__check is-${kind}${checked ? ' is-checked' : ''}`}
        disabled={disabled}
        role={kind}
        style={{ left: x, top: y }}
        type="button"
        onClick={onSelect}
    />
);

/** Where the forum's help starts under a title of one line. */
const FORUM_HELP_Y = 25;

/** The forum choice: a title too long for one line wraps, and the help and the box move down with it. */
const ForumBox: FC<{ enabled: boolean; onToggle: () => void }> = ({ enabled, onToggle }) => {
    const titleRef = useRef<HTMLDivElement>(null);
    const [helpY, setHelpY] = useState(FORUM_HELP_Y);
    const extra = helpY - FORUM_HELP_Y;

    useLayoutEffect(() => {
        const title = titleRef.current?.firstElementChild;

        if (!(title instanceof HTMLElement)) return;

        const measure = () => setHelpY(Math.max(FORUM_HELP_Y, title.offsetTop + title.offsetHeight + 2));
        const observer = new ResizeObserver(measure);

        measure();
        observer.observe(title);

        return () => observer.disconnect();
    }, []);

    return (
        <GroupBox height={86 + extra} kind="white" width={170} x={207} y={179}>
            <GroupBox height={78 + extra} kind="tan" width={162} x={4} y={4}>
                <Check checked={enabled} kind="checkbox" x={5} y={5} onSelect={onToggle} />
                <div ref={titleRef}>
                    <GroupText
                        text={localizeWithFallback('group.forum.enable.caption', 'Enable / Disable group forum')}
                        textStyle="u_bold"
                        width={134}
                        wrap
                        x={25}
                        y={5}
                    />
                </div>
                <GroupRichText
                    html={localizeWithFallback('group.forum.enable.help', 'Members can open the group forum while this option is enabled.')}
                    width={152}
                    x={5}
                    y={helpY}
                />
            </GroupBox>
        </GroupBox>
    );
};

export const GroupTabSettingsView: FC<GroupTabSettingsViewProps> = (props) => {
    const { groupData = null, setGroupData = null, setCloseAction = null } = props;
    const [groupState, setGroupState] = useState<number>(groupData.groupState);
    const [groupDecorate, setGroupDecorate] = useState<boolean>(groupData.groupCanMembersDecorate);
    const [groupForum, setGroupForum] = useState<boolean>(groupData.groupHasForum ?? false);
    const [groupInvitations, setGroupInvitations] = useState<boolean>(groupData.groupAllowPrivateInvitations ?? false);
    const { showConfirm = null } = useNotificationActions();
    const isHandheld = useIsHandheld();

    const handleForumToggle = useCallback(() => {
        if (groupForum) {
            // Disabling forum - show confirmation
            showConfirm(
                localizeWithFallback('group.forum.disable.confirm', "Disable this group's forum?"),
                () => {
                    setGroupForum(false);
                },
                null
            );
        } else {
            setGroupForum(true);
        }
    }, [groupForum, showConfirm]);

    const saveSettings = useCallback(() => {
        if (!groupData) return false;

        if (
            groupState === groupData.groupState &&
            groupDecorate === groupData.groupCanMembersDecorate &&
            groupForum === (groupData.groupHasForum ?? false) &&
            groupInvitations === (groupData.groupAllowPrivateInvitations ?? false)
        )
            return true;

        if (groupData.groupId <= 0) {
            setGroupData((prevValue) => {
                const newValue = { ...prevValue };

                newValue.groupState = groupState;
                newValue.groupCanMembersDecorate = groupDecorate;
                newValue.groupHasForum = groupForum;
                newValue.groupAllowPrivateInvitations = groupInvitations;

                return newValue;
            });

            return true;
        }

        SendMessageComposer(new GroupSavePreferencesComposer(groupData.groupId, groupState, groupDecorate ? 0 : 1, groupForum, groupInvitations));
        setGroupData((prevValue) => ({
            ...prevValue,
            groupState,
            groupCanMembersDecorate: groupDecorate,
            groupHasForum: groupForum,
            groupAllowPrivateInvitations: groupInvitations
        }));

        return true;
    }, [groupData, groupState, groupDecorate, groupForum, groupInvitations, setGroupData]);

    useEffect(() => {
        setGroupState(groupData.groupState);
        setGroupDecorate(groupData.groupCanMembersDecorate);
        setGroupForum(groupData.groupHasForum ?? false);
        setGroupInvitations(groupData.groupAllowPrivateInvitations ?? false);
    }, [groupData.groupId, groupData.groupState, groupData.groupCanMembersDecorate, groupData.groupHasForum, groupData.groupAllowPrivateInvitations]);

    useEffect(() => {
        setCloseAction({ action: saveSettings });

        return () => setCloseAction(null);
    }, [setCloseAction, saveSettings]);

    if (isHandheld)
        return (
            <HandheldGroupSettingsView
                decorate={groupDecorate}
                forum={groupForum}
                invitations={groupInvitations}
                state={groupState}
                onDecorate={() => setGroupDecorate((value) => !value)}
                onForum={handleForumToggle}
                onInvitations={() => setGroupInvitations((value) => !value)}
                onState={setGroupState}
            />
        );

    return (
        <div className="octane-group-native__step-body" style={{ top: STEP_Y }}>
            <GroupText align="center" text={LocalizeText('group.edit.settings.type.caption')} textStyle="u_headline_small" width={170} x={16} y={6} />
            <GroupBox height={199} kind="white" width={170} x={16} y={29}>
                <GroupBox height={191} kind="tan" width={162} x={4} y={4}>
                    {STATES.map((state, index) => (
                        <div key={state}>
                            <Check checked={groupState === index} kind="radio" x={5} y={7 + index * 60} onSelect={() => setGroupState(index)} />
                            <GroupText text={LocalizeText(`group.edit.settings.type.${state}.label`)} textStyle="u_bold" x={25} y={5 + index * 60} />
                            <img
                                alt=""
                                className="octane-group-native__type-icon"
                                draggable={false}
                                src={TYPE_ICONS[index]}
                                style={{ left: 5, top: 27 + index * 60 }}
                            />
                            <GroupRichText html={LocalizeText(`group.edit.settings.type.${state}.help`)} width={132} x={25} y={20 + index * 60} />
                        </div>
                    ))}
                </GroupBox>
            </GroupBox>
            <GroupText align="center" text={GroupSettingsText.invitations()} textStyle="u_headline_small" width={170} x={16} y={234} />
            <GroupBox height={74} kind="white" width={170} x={16} y={257}>
                <GroupBox className={groupState === PRIVATE_STATE ? '' : 'is-disabled'} height={66} kind="tan" width={162} x={4} y={4}>
                    <Check
                        checked={groupInvitations}
                        disabled={groupState !== PRIVATE_STATE}
                        kind="checkbox"
                        label={GroupSettingsText.allowPrivateInvitations()}
                        x={5}
                        y={5}
                        onSelect={() => setGroupInvitations((value) => !value)}
                    />
                    <GroupText text={GroupSettingsText.allowPrivateInvitations()} width={134} wrap x={25} y={3} />
                </GroupBox>
            </GroupBox>
            <GroupText align="center" text={LocalizeText('group.edit.settings.rights.caption')} textStyle="u_headline_small" width={170} x={207} y={6} />
            <GroupBox height={144} kind="white" width={170} x={207} y={29}>
                <GroupBox height={135} kind="tan" width={162} x={4} y={4}>
                    <Check checked={groupDecorate} kind="checkbox" x={5} y={5} onSelect={() => setGroupDecorate((value) => !value)} />
                    <GroupText text={LocalizeText('group.edit.settings.rights.members.label')} textStyle="u_bold" x={25} y={5} />
                    <GroupRichText html={LocalizeText('group.edit.settings.rights.members.help')} width={152} x={5} y={25} />
                </GroupBox>
            </GroupBox>
            <ForumBox enabled={groupForum} onToggle={handleForumToggle} />
        </div>
    );
};
