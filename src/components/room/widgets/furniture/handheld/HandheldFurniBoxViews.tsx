import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../../../../api/utils/LocalizeText';
import { localizeWithFallback } from '../../../../../api/utils/localizeWithFallback';
import { BaseButton } from '../../../../../common/BaseButton';
import { LayoutAvatarImageView } from '../../../../../common/layout/LayoutAvatarImageView';
import { ToggleButton } from '../../../../../common/ToggleButton';
import { HandheldFurniButton, HandheldFurniCard, HandheldFurniHero } from './HandheldFurniDialogParts';

/*
 * The furni that show something on a phone, as centred cards: the surprise (Ecotron / Furnimatic) box, the love lock
 * and its confirmation, the recolour of Builders Club furni and the wired reward. The desktop views keep their hooks
 * and packets and hand data and the same handlers here.
 */

export const HandheldEcotronBoxView: FC<{
    title: string;
    date: string;
    prizeName: string | null;
    prizeImageUrl: string | null;
    prizeChatStyleId: number;
    canOpen: boolean;
    openLabel: string;
    onOpen: () => void;
    onClose: () => void;
}> = (props) => {
    const { title, date, prizeName, prizeImageUrl, prizeChatStyleId, canOpen, openLabel, onOpen, onClose } = props;

    return (
        <HandheldFurniCard
            actions={
                <>
                    <HandheldFurniButton onClick={onClose}>{LocalizeText('generic.close')}</HandheldFurniButton>
                    {canOpen && (
                        <HandheldFurniButton tone="primary" onClick={onOpen}>
                            {openLabel}
                        </HandheldFurniButton>
                    )}
                </>
            }
            className="octane-handheld-fd-ecotron"
            testId="handheld-ecotronbox"
            title={title}
            onClose={onClose}
        >
            <HandheldFurniHero reveal={!!prizeName}>
                {prizeImageUrl && <img alt="" className="octane-handheld-fd__hero-image" draggable={false} src={prizeImageUrl} />}
                {prizeChatStyleId > 0 && (
                    <span className="swf-chat-style-preview bubble-container">
                        <span className={`chat-bubble bubble-${prizeChatStyleId}`} />
                    </span>
                )}
                {!prizeImageUrl && prizeChatStyleId <= 0 && <span aria-hidden="true" className="octane-handheld-fd-ecotron__box" />}
            </HandheldFurniHero>
            <p className="octane-handheld-fd__headline is-centred">{prizeName ?? title}</p>
            {date && <p className="octane-handheld-fd__hint is-centred">{date}</p>}
        </HandheldFurniCard>
    );
};

/** The love lock's confirmation: the lock, who has locked, cancel and confirm. */
export const HandheldFriendFurniConfirmView: FC<{ lockStage: number; otherLocked: boolean; onCancel: () => void; onConfirm: () => void }> = ({
    lockStage,
    otherLocked,
    onCancel,
    onConfirm
}) => (
    <HandheldFurniCard
        actions={
            <>
                <HandheldFurniButton onClick={onCancel}>{LocalizeText('friend.furniture.confirm.lock.button.cancel')}</HandheldFurniButton>
                <HandheldFurniButton tone="primary" onClick={onConfirm}>
                    {LocalizeText('friend.furniture.confirm.lock.button.confirm')}
                </HandheldFurniButton>
            </>
        }
        className="octane-handheld-fd-lock is-confirm"
        testId="handheld-friend-furni-confirm"
        title={LocalizeText('friend.furniture.confirm.lock.caption')}
        onClose={onCancel}
    >
        <p className="octane-handheld-fd__headline is-centred">{LocalizeText('friend.furniture.confirm.lock.subtitle')}</p>
        <HandheldFurniHero className="octane-engraving-lock octane-handheld-fd-lock__stage">
            <div className={`engraving-lock-stage-${lockStage}`} />
        </HandheldFurniHero>
        {otherLocked && <p className="octane-handheld-fd__text is-centred">{LocalizeText('friend.furniture.confirm.lock.other.locked')}</p>}
    </HandheldFurniCard>
);

/** The engraving of a love lock (or its wild west / habboween look): both faces with their names, the caption and the date. */
export const HandheldFriendFurniEngravingView: FC<{
    type: number;
    caption: string;
    date: string;
    usernames: string[];
    figures: string[];
    onClose: () => void;
}> = (props) => {
    const { type, caption, date, usernames, figures, onClose } = props;

    return (
        <HandheldFurniCard className={`octane-handheld-fd-lock is-engraving is-type-${type}`} testId="handheld-friend-furni" title={caption} onClose={onClose}>
            <div className="octane-handheld-fd-lock__pair">
                {[0, 1].map((side) => (
                    <div key={side} className="octane-handheld-fd-lock__person">
                        <div className="octane-handheld-fd-lock__avatar">
                            {figures[side] && <LayoutAvatarImageView direction={side === 0 ? 2 : 4} figure={figures[side]} />}
                        </div>
                        <span className="octane-handheld-fd-lock__name">{usernames[side]}</span>
                    </div>
                ))}
            </div>
            {date && <p className="octane-handheld-fd__hint is-centred">{date}</p>}
        </HandheldFurniCard>
    );
};

export interface HandheldRecolorSwatch {
    color: number;
    /** #rrggbb */
    css: string;
    label: string;
}

/** The recolour of Builders Club furni: before and after, the palette and the room's colours as 44 px swatches, the scope and Apply. */
export const HandheldRecolorView: FC<{
    title: string;
    before: ReactNode;
    after: ReactNode;
    palette: HandheldRecolorSwatch[];
    roomColors: HandheldRecolorSwatch[];
    target: number;
    onPick: (color: number) => void;
    scopeLabel: string;
    scope: ReactNode;
    applyDisabled: boolean;
    onApply: () => void;
    onClose: () => void;
}> = (props) => {
    const { title, before, after, palette, roomColors, target, onPick, scopeLabel, scope, applyDisabled, onApply, onClose } = props;
    const swatches = (colors: HandheldRecolorSwatch[]) =>
        colors.map((swatch) => (
            <ToggleButton
                key={swatch.color}
                aria-label={swatch.label}
                className="octane-handheld-fd-recolor__swatch"
                pressed={swatch.color === target}
                style={{ backgroundColor: swatch.css }}
                onClick={() => onPick(swatch.color)}
            />
        ));

    return (
        <HandheldFurniCard
            actions={
                <HandheldFurniButton disabled={applyDisabled} tone="primary" onClick={onApply}>
                    {localizeWithFallback('furniture.recolor.apply', 'Apply')}
                </HandheldFurniButton>
            }
            className="octane-handheld-fd-recolor"
            testId="handheld-recolor"
            title={title}
            onClose={onClose}
        >
            <div className="octane-handheld-fd-recolor__preview">
                <div className="octane-handheld-fd-recolor__box">{before}</div>
                <svg aria-hidden="true" className="octane-handheld-fd-recolor__arrow" viewBox="0 0 16 16">
                    <path d="M3 8 H12 M8 4 L12 8 L8 12" />
                </svg>
                <div className="octane-handheld-fd-recolor__box is-after">{after}</div>
            </div>
            <span className="octane-handheld-fd__caption">{localizeWithFallback('furniture.recolor.palette', 'Palette')}</span>
            <div className="octane-handheld-fd-recolor__swatches">{swatches(palette)}</div>
            {roomColors.length > 0 && (
                <>
                    <span className="octane-handheld-fd__caption">{localizeWithFallback('furniture.recolor.room_colors', 'Colors in this room')}</span>
                    <div className="octane-handheld-fd-recolor__swatches">{swatches(roomColors)}</div>
                </>
            )}
            <span className="octane-handheld-fd__caption">{scopeLabel}</span>
            <div className="octane-handheld-fd-recolor__scope">{scope}</div>
        </HandheldFurniCard>
    );
};

export interface HandheldWiredRewardNode {
    key: string;
    amount: number;
    picture: ReactNode;
    label: string;
    onClick: () => void;
}

/** A wired reward: the text, the prizes as tiles (a tap opens the purse or the inventory, as on the desktop), the earnings note and OK. */
export const HandheldWiredChestRewardView: FC<{
    title: string;
    text: string;
    nodes: HandheldWiredRewardNode[];
    earnings: ReactNode;
    okLabel: string;
    more: number;
    onClose: () => void;
}> = (props) => {
    const { title, text, nodes, earnings, okLabel, more, onClose } = props;

    return (
        <HandheldFurniCard
            actions={
                <HandheldFurniButton tone="primary" onClick={onClose}>
                    {okLabel}
                </HandheldFurniButton>
            }
            className="octane-handheld-fd-reward"
            testId="handheld-wired-reward"
            title={title}
            onClose={onClose}
        >
            <p className="octane-handheld-fd__text is-centred">{text}</p>
            <div className="octane-handheld-fd-reward__nodes">
                {nodes.map((node) => (
                    <BaseButton key={node.key} aria-label={node.label} className="octane-handheld-fd-reward__node" onClick={node.onClick}>
                        <span className="octane-handheld-fd-reward__picture">{node.picture}</span>
                        <span className="octane-handheld-fd-reward__amount">{node.amount}</span>
                    </BaseButton>
                ))}
            </div>
            {earnings}
            {more > 0 && (
                <p className="octane-handheld-fd__hint is-centred">
                    {localizeWithFallback('octane.handheld.furni_dialogs.reward.more', '%count% more rewards after this one', ['count'], [String(more)])}
                </p>
            )}
        </HandheldFurniCard>
    );
};
