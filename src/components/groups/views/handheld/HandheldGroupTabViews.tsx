import { type CSSProperties, type FC, type ReactNode, useId, useState } from 'react';
import { GroupBadgePart, GroupSettingsText, type IGroupCustomize, LocalizeText, localizeWithFallback } from '../../../../api';
import { GROUP_DESCRIPTION_MAX_LENGTH, GROUP_NAME_MAX_LENGTH } from '../../../../api/groups/GroupIdentityLimits';
import badgePartEmpty from '../../../../assets/images/groups/native/badge_part_empty.png';
import creditIcon from '../../../../assets/images/groups/native/gcreate_icon_credit.png';
import groupTypeIcon0 from '../../../../assets/images/groups/native/grouptype_icon_0.png';
import groupTypeIcon1 from '../../../../assets/images/groups/native/grouptype_icon_1.png';
import groupTypeIcon2 from '../../../../assets/images/groups/native/grouptype_icon_2.png';
import { LayoutBadgeImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';
import { ToggleButton } from '../../../../common/ToggleButton';
import { GroupIcon, HandheldGroupBadge, HandheldGroupHtml } from './HandheldGroupParts';

/* The pages of the phone group creator and manager. Each desktop tab view keeps its state, checks and packets and hands them here. */

const STATES: string[] = ['regular', 'exclusive', 'private'];
const TYPE_ICONS: string[] = [groupTypeIcon0, groupTypeIcon1, groupTypeIcon2];

const Card: FC<{ title?: ReactNode; className?: string; children?: ReactNode }> = ({ title = null, className = '', children = null }) => (
    <section className={`octane-handheld-groups__section ${className}`.trim()}>
        {title && <h3 className="octane-handheld-groups__section-title">{title}</h3>}
        <div className="octane-handheld-groups__card">{children}</div>
    </section>
);

/** One colour to pick: a finger-sized swatch, ticked when chosen. */
const Swatch: FC<{ color: string; selected: boolean; label: string; onSelect: () => void }> = ({ color, selected, label, onSelect }) => (
    <ToggleButton
        aria-label={label}
        className="octane-handheld-groups__swatch"
        pressed={selected}
        style={{ '--group-color': `#${color}` } as CSSProperties}
        onPressedChange={() => onSelect()}
    >
        {selected && <GroupIcon name="check" />}
    </ToggleButton>
);

// ---------------------------------------------------------------- identity

interface HandheldGroupIdentityViewProps {
    isCreator: boolean;
    name: string;
    description: string;
    onName: (value: string) => void;
    onDescription: (value: string) => void;
    /** Manage: the badge and the members link (which saves first, as on the desktop). */
    badgeCode?: string;
    membersCount?: number;
    onMembers?: () => void;
    /** Create: the rooms the group can live in. */
    rooms?: { id: number; name: string }[];
    homeroomId?: number;
    onHomeroom?: (roomId: number) => void;
    onCreateRoom?: () => void;
}

export const HandheldGroupIdentityView: FC<HandheldGroupIdentityViewProps> = (props) => {
    const {
        isCreator,
        name,
        description,
        onName,
        onDescription,
        badgeCode = '',
        membersCount = 0,
        onMembers,
        rooms = [],
        homeroomId = -1,
        onHomeroom,
        onCreateRoom
    } = props;
    const id = useId();

    return (
        <div className="octane-handheld-groups__stack" data-testid="group-identity">
            {!isCreator && (
                <div className="octane-handheld-groups__summary">
                    <HandheldGroupBadge badgeCode={badgeCode} isPreview size="l" />
                    <BaseButton className="octane-handheld-groups__chip" data-testid="group-members-link" onClick={onMembers}>
                        <GroupIcon name="groups" />
                        <span>{LocalizeText('group.membercount', ['totalMembers'], [String(membersCount)])}</span>
                    </BaseButton>
                </div>
            )}
            <Card>
                <div className="octane-handheld-groups__field">
                    <label className="octane-handheld-groups__label" htmlFor={`${id}-name`}>
                        {LocalizeText('group.edit.name')}
                    </label>
                    <input
                        className="octane-handheld-groups__input"
                        id={`${id}-name`}
                        maxLength={GROUP_NAME_MAX_LENGTH}
                        type="text"
                        value={name}
                        onChange={(event) => onName(event.target.value)}
                    />
                    <span className="octane-handheld-groups__counter">{`${name.length} / 29`}</span>
                </div>
                <div className="octane-handheld-groups__field">
                    <label className="octane-handheld-groups__label" htmlFor={`${id}-desc`}>
                        {LocalizeText('group.edit.desc')}
                    </label>
                    <textarea
                        className="octane-handheld-groups__input is-area"
                        id={`${id}-desc`}
                        maxLength={GROUP_DESCRIPTION_MAX_LENGTH}
                        value={description}
                        onChange={(event) => onDescription(event.target.value)}
                    />
                    <span className="octane-handheld-groups__counter">{`${description.length} / 254`}</span>
                </div>
            </Card>
            {isCreator && (
                <Card>
                    <div className="octane-handheld-groups__field">
                        <span className="octane-handheld-groups__label" id={`${id}-room`}>
                            {LocalizeText('group.edit.base')}
                        </span>
                        <Select
                            aria-labelledby={`${id}-room`}
                            className="octane-handheld-groups__select"
                            value={homeroomId > 0 ? homeroomId : -1}
                            onChange={(event) => onHomeroom?.(Number(event.target.value))}
                        >
                            <option value={-1}>{LocalizeText('group.edit.base.select.room')}</option>
                            {rooms.map((room) => (
                                <option key={room.id} value={room.id}>
                                    {room.name}
                                </option>
                            ))}
                        </Select>
                        <p className="octane-handheld-groups__note">{LocalizeText('group.edit.base.warning')}</p>
                    </div>
                    <BaseButton className="octane-handheld-groups__row-button" onClick={onCreateRoom}>
                        <GroupIcon name="plus" />
                        <span>{LocalizeText('group.createroom')}</span>
                    </BaseButton>
                </Card>
            )}
        </div>
    );
};

// ---------------------------------------------------------------- badge

interface HandheldGroupBadgeViewProps {
    badgeCode: string;
    /** Manage: back to the saved badge. */
    onReset?: () => void;
    /** The layer editor (GroupBadgeCreatorView's phone branch). */
    editor: ReactNode;
}

export const HandheldGroupBadgeView: FC<HandheldGroupBadgeViewProps> = ({ badgeCode, onReset, editor }) => (
    <div className="octane-handheld-groups__badge-page" data-testid="group-badge">
        <div className="octane-handheld-groups__preview">
            <HandheldGroupBadge badgeCode={badgeCode} isPreview size="xl" />
            {onReset && (
                <BaseButton className="octane-handheld-groups__chip" onClick={onReset}>
                    <GroupIcon name="undo" />
                    <span>{LocalizeText('group.edit.reset.badge')}</span>
                </BaseButton>
            )}
        </div>
        <div className="octane-handheld-groups__editor">{editor}</div>
    </div>
);

interface HandheldGroupBadgeEditorProps {
    badgeParts: GroupBadgePart[];
    customize: IGroupCustomize;
    /** Changes one property of a layer (key, color or position), as the desktop editor does. */
    onPart: (partIndex: number, property: 'key' | 'color' | 'position', value: number) => void;
}

/**
 * The badge layers on a phone: the base and the four symbols as a row of chips, and for the chosen one its shapes
 * (finger-sized tiles, "none" first for a symbol), its colours and, for a symbol, the 3x3 place on the badge.
 */
export const HandheldGroupBadgeEditor: FC<HandheldGroupBadgeEditorProps> = ({ badgeParts, customize, onPart }) => {
    const [layer, setLayer] = useState(0);
    const index = Math.min(layer, badgeParts.length - 1);
    const part = badgeParts[index];
    const isBase = part.type === GroupBadgePart.BASE;
    const shapes = isBase ? customize.badgeBases : customize.badgeSymbols;
    const layerName = (partIndex: number) =>
        partIndex === 0 ? LocalizeText('group.edit.badge.base') : `${LocalizeText('group.edit.badge.symbol')} ${partIndex}`;

    return (
        <>
            <fieldset aria-label={localizeWithFallback('octane.handheld.groups.layers', 'Badge layers')} className="octane-handheld-groups__layers min-w-auto">
                {badgeParts.map((item, partIndex) => (
                    <ToggleButton
                        // biome-ignore lint/suspicious/noArrayIndexKey: the layers are the fixed slots of a badge, base first, and are addressed by position.
                        key={partIndex}
                        aria-label={layerName(partIndex)}
                        className="octane-handheld-groups__layer"
                        pressed={partIndex === index}
                        onPressedChange={() => setLayer(partIndex)}
                    >
                        <span className="octane-handheld-groups__layer-picture">
                            {item.previewCode ? (
                                <LayoutBadgeImageView badgeCode={item.previewCode} isGroup={true} isPreview={true} />
                            ) : (
                                <GroupIcon name="plus" />
                            )}
                        </span>
                        <span className="octane-handheld-groups__layer-name">{partIndex === 0 ? LocalizeText('group.edit.badge.base') : partIndex}</span>
                    </ToggleButton>
                ))}
            </fieldset>
            <div className="octane-handheld-groups__layer-options">
                <section className="octane-handheld-groups__section is-colors">
                    <h3 className="octane-handheld-groups__section-title">{LocalizeText('group.edit.badge.colors')}</h3>
                    <div className="octane-handheld-groups__swatches">
                        {customize.badgePartColors.map((item) => (
                            <Swatch
                                key={item.id}
                                color={item.color}
                                label={`${LocalizeText('group.edit.badge.colors')} #${item.color}`}
                                selected={part.color === item.id}
                                onSelect={() => onPart(index, 'color', item.id)}
                            />
                        ))}
                    </div>
                </section>
                {!isBase && (
                    <section className="octane-handheld-groups__section is-position">
                        <h3 className="octane-handheld-groups__section-title">{LocalizeText('group.edit.badge.position')}</h3>
                        <fieldset aria-label={LocalizeText('group.edit.badge.position')} className="octane-handheld-groups__positions min-w-auto">
                            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((position) => (
                                <ToggleButton
                                    key={position}
                                    aria-label={`${LocalizeText('group.edit.badge.position')} ${position + 1}`}
                                    className="octane-handheld-groups__position"
                                    pressed={part.position === position}
                                    onPressedChange={() => onPart(index, 'position', position)}
                                >
                                    <span className="octane-handheld-groups__position-dot" />
                                </ToggleButton>
                            ))}
                        </fieldset>
                    </section>
                )}
            </div>
            <section className="octane-handheld-groups__section is-shapes">
                <h3 className="octane-handheld-groups__section-title">{`${layerName(index)}: ${LocalizeText('group.edit.badge.pick.symbol')}`}</h3>
                <div className="octane-handheld-groups__shapes" data-testid="group-shapes">
                    {!isBase && (
                        <ToggleButton
                            aria-label={localizeWithFallback('octane.handheld.groups.no_symbol', 'No symbol')}
                            className="octane-handheld-groups__shape"
                            pressed={part.key === 0}
                            onPressedChange={() => onPart(index, 'key', 0)}
                        >
                            <img alt="" draggable={false} src={badgePartEmpty} />
                        </ToggleButton>
                    )}
                    {shapes.map((item) => (
                        <ToggleButton
                            key={item.id}
                            aria-label={`${layerName(index)} ${item.id}`}
                            className="octane-handheld-groups__shape"
                            pressed={part.key === item.id}
                            onPressedChange={() => onPart(index, 'key', item.id)}
                        >
                            <LayoutBadgeImageView
                                badgeCode={GroupBadgePart.getCode(part.type, item.id, part.color, part.position)}
                                isGroup={true}
                                isPreview={true}
                            />
                        </ToggleButton>
                    ))}
                </div>
            </section>
        </>
    );
};

// ---------------------------------------------------------------- colours

interface HandheldGroupColorsViewProps {
    colors: number[];
    customize: IGroupCustomize;
    /** The hex of the chosen primary (0) and secondary (1) colour. */
    colorHex: (colorIndex: number) => string;
    onSelect: (colorIndex: number, colorId: number) => void;
    onReset?: () => void;
}

export const HandheldGroupColorsView: FC<HandheldGroupColorsViewProps> = ({ colors, customize, colorHex, onSelect, onReset }) => {
    const lists: [number, string, { id: number; color: string }[]][] = [
        [0, 'group.edit.color.primary.color', customize?.groupColorsA ?? []],
        [1, 'group.edit.color.secondary.color', customize?.groupColorsB ?? []]
    ];

    return (
        <div className="octane-handheld-groups__stack" data-testid="group-colors">
            <div className="octane-handheld-groups__summary">
                <span
                    aria-label={LocalizeText('group.edit.color.guild.color')}
                    className="octane-handheld-groups__pair"
                    role="img"
                    style={{ '--group-color-a': `#${colorHex(0)}`, '--group-color-b': `#${colorHex(1)}` } as CSSProperties}
                />
                <span className="octane-handheld-groups__summary-label">{LocalizeText('group.edit.color.guild.color')}</span>
                {onReset && (
                    <BaseButton className="octane-handheld-groups__chip" onClick={onReset}>
                        <GroupIcon name="undo" />
                        <span>{LocalizeText('group.edit.reset.color')}</span>
                    </BaseButton>
                )}
            </div>
            <div className="octane-handheld-groups__columns">
                {lists.map(([colorIndex, title, list]) => (
                    <section key={colorIndex} className="octane-handheld-groups__section is-colors">
                        <h3 className="octane-handheld-groups__section-title">{LocalizeText(title)}</h3>
                        <div className="octane-handheld-groups__swatches is-large">
                            {list.map((item) => (
                                <Swatch
                                    key={item.id}
                                    color={item.color}
                                    label={`${LocalizeText(title)} #${item.color}`}
                                    selected={colors[colorIndex] === item.id}
                                    onSelect={() => onSelect(colorIndex, item.id)}
                                />
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
};

// ---------------------------------------------------------------- confirm (create, last step)

interface HandheldGroupConfirmViewProps {
    name: string;
    badgeCode: string;
    colorHex: (colorIndex: number) => string;
    purchaseCost: number;
}

export const HandheldGroupConfirmView: FC<HandheldGroupConfirmViewProps> = ({ name, badgeCode, colorHex, purchaseCost }) => (
    <div className="octane-handheld-groups__stack" data-testid="group-confirm">
        <div className="octane-handheld-groups__ticket">
            <HandheldGroupBadge badgeCode={badgeCode} isPreview size="l" />
            <div className="octane-handheld-groups__ticket-text">
                <strong className="octane-handheld-groups__ticket-name">{name}</strong>
                <span className="octane-handheld-groups__ticket-colors">
                    <span
                        aria-label={LocalizeText('group.create.confirm.guildcolors')}
                        className="octane-handheld-groups__pair is-small"
                        role="img"
                        style={{ '--group-color-a': `#${colorHex(0)}`, '--group-color-b': `#${colorHex(1)}` } as CSSProperties}
                    />
                    {LocalizeText('group.create.confirm.guildcolors')}
                </span>
            </div>
        </div>
        <Card>
            <HandheldGroupHtml html={LocalizeText('group.create.confirm.info')} />
        </Card>
        <p className="octane-handheld-groups__cost">
            <img alt="" draggable={false} src={creditIcon} />
            <span>{LocalizeText('group.create.confirm.buyinfo', ['amount'], [String(purchaseCost)])}</span>
        </p>
    </div>
);

// ---------------------------------------------------------------- settings (manage)

interface HandheldGroupSettingsViewProps {
    state: number;
    onState: (state: number) => void;
    decorate: boolean;
    onDecorate: () => void;
    forum: boolean;
    /** Switching the forum off asks first, as on the desktop. */
    onForum: () => void;
    /** Admins may invite too; only a private group has the choice. */
    invitations: boolean;
    onInvitations: () => void;
}

export const HandheldGroupSettingsView: FC<HandheldGroupSettingsViewProps> = ({
    state,
    onState,
    decorate,
    onDecorate,
    forum,
    onForum,
    invitations,
    onInvitations
}) => {
    const id = useId();

    return (
        <div className="octane-handheld-groups__stack is-settings" data-testid="group-settings">
            <Card title={LocalizeText('group.edit.settings.type.caption')}>
                {STATES.map((name, index) => (
                    <div key={name} className="octane-handheld-groups__choice" data-checked={state === index}>
                        <label className="octane-handheld-groups__choice-label" htmlFor={`${id}-${name}`}>
                            <Radio
                                aria-labelledby={`${id}-${name}-text`}
                                checked={state === index}
                                id={`${id}-${name}`}
                                name={`${id}-state`}
                                onCheckedChange={() => onState(index)}
                            />
                            <img alt="" className="octane-handheld-groups__choice-icon" draggable={false} src={TYPE_ICONS[index]} />
                            <span className="octane-handheld-groups__choice-text" id={`${id}-${name}-text`}>
                                {LocalizeText(`group.edit.settings.type.${name}.label`)}
                            </span>
                        </label>
                        <HandheldGroupHtml className="is-help" html={LocalizeText(`group.edit.settings.type.${name}.help`)} />
                    </div>
                ))}
            </Card>
            <Card title={GroupSettingsText.invitations()}>
                <div className="octane-handheld-groups__choice" data-checked={invitations} data-disabled={state !== 2 || undefined}>
                    <label className="octane-handheld-groups__choice-label" htmlFor={`${id}-invitations`}>
                        <Checkbox
                            aria-labelledby={`${id}-invitations-text`}
                            checked={invitations}
                            disabled={state !== 2}
                            id={`${id}-invitations`}
                            onCheckedChange={() => onInvitations()}
                        />
                        <span className="octane-handheld-groups__choice-text" id={`${id}-invitations-text`}>
                            {GroupSettingsText.allowPrivateInvitations()}
                        </span>
                    </label>
                </div>
            </Card>
            <Card title={LocalizeText('group.edit.settings.rights.caption')}>
                <div className="octane-handheld-groups__choice" data-checked={decorate}>
                    <label className="octane-handheld-groups__choice-label" htmlFor={`${id}-decorate`}>
                        <Checkbox aria-labelledby={`${id}-decorate-text`} checked={decorate} id={`${id}-decorate`} onCheckedChange={() => onDecorate()} />
                        <span className="octane-handheld-groups__choice-text" id={`${id}-decorate-text`}>
                            {LocalizeText('group.edit.settings.rights.members.label')}
                        </span>
                    </label>
                    <HandheldGroupHtml className="is-help" html={LocalizeText('group.edit.settings.rights.members.help')} />
                </div>
                <div className="octane-handheld-groups__choice" data-checked={forum}>
                    <label className="octane-handheld-groups__choice-label" htmlFor={`${id}-forum`}>
                        <Checkbox aria-labelledby={`${id}-forum-text`} checked={forum} id={`${id}-forum`} onCheckedChange={() => onForum()} />
                        <span className="octane-handheld-groups__choice-text" id={`${id}-forum-text`}>
                            {localizeWithFallback('group.forum.enable.caption', 'Enable / Disable group forum')}
                        </span>
                    </label>
                    <HandheldGroupHtml
                        className="is-help"
                        html={localizeWithFallback('group.forum.enable.help', 'Members can open the group forum while this option is enabled.')}
                    />
                </div>
            </Card>
        </div>
    );
};
