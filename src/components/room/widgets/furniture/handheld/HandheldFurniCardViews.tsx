import type { FC, ReactNode } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../../../api';
import { MANNEQUIN_NAME_MAX_LENGTH } from '../../../../../api/room/mannequinName';
import exchangeImage from '../../../../../assets/images/room-widgets/exchange-credit/exchange-credit-image.png';
import coinImage from '../../../../../assets/images/room-widgets/rentablespace-widget/coin.png';
import habboClubImage from '../../../../../assets/images/room-widgets/rentablespace-widget/habboclub.png';
import { LayoutAvatarImageView, LayoutCurrencyIcon } from '../../../../../common';
import { HandheldCenterCard } from '../../../../../common/handheld/HandheldCenterCard';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { HandheldFurniButton } from './HandheldFurniWidgetParts';

/* ---------------------------------------------------------------- credit furni */

export interface HandheldExchangeCreditViewProps {
    title: string;
    /** The bold line: what the furni is worth. */
    description: string;
    prompt: string;
    onRedeem: () => void;
    onClose: () => void;
}

/** A credit (or emerald) furni on a phone: a centred card with its picture, its worth and the question, Exchange last. */
export const HandheldExchangeCreditView: FC<HandheldExchangeCreditViewProps> = ({ title, description, prompt, onRedeem, onClose }) => (
    <NativeTextTree>
        <HandheldCenterCard
            actions={
                <>
                    <HandheldFurniButton onClick={onClose}>{LocalizeText('generic.close')}</HandheldFurniButton>
                    <HandheldFurniButton tone="primary" onClick={onRedeem}>
                        {LocalizeText('catalog.redeem.dialog.button.exchange')}
                    </HandheldFurniButton>
                </>
            }
            className="octane-handheld-fw-card octane-handheld-fw-card--exchange"
            title={title}
            onClose={onClose}
        >
            <div className="octane-handheld-fw-card__hero">
                <img alt="" className="octane-handheld-fw-card__picture" draggable={false} src={exchangeImage} />
                <div className="octane-handheld-fw-card__lines">
                    <p className="octane-handheld-fw-card__strong">{description}</p>
                    <p className="octane-handheld-fw-card__text">{prompt}</p>
                </div>
            </div>
        </HandheldCenterCard>
    </NativeTextTree>
);

/* ---------------------------------------------------------------- rentable space */

export interface HandheldRentableSpaceViewProps {
    title: string;
    /** Set: the space could not be opened, only this text and Close. */
    errorText: string;
    rented: boolean;
    price: number;
    renterName: string;
    timeRemaining: string;
    rentEnabled: boolean;
    /** Why this player cannot rent (club, already renting...). */
    rentErrorText: string;
    canCancelRent: boolean;
    onRent: () => void;
    onCancelRent: () => void;
    onClose: () => void;
}

/** A rentable space on a phone: a centred card with the rent offer, who rents it and for how long, or why it cannot open. */
export const HandheldRentableSpaceView: FC<HandheldRentableSpaceViewProps> = ({
    title,
    errorText,
    rented,
    price,
    renterName,
    timeRemaining,
    rentEnabled,
    rentErrorText,
    canCancelRent,
    onRent,
    onCancelRent,
    onClose
}) => {
    let body: ReactNode;
    let actions: ReactNode;

    if (errorText) {
        body = <p className="octane-handheld-fw-card__text is-error">{errorText}</p>;
        actions = <HandheldFurniButton onClick={onClose}>{localizeWithFallback('rentablespace.widget.close', 'Close')}</HandheldFurniButton>;
    } else if (!rented) {
        body = (
            <>
                <p className="octane-handheld-fw-card__text">
                    {localizeWithFallback(
                        'rentablespace.widget.instructions',
                        'Use this space and decorate it as you like. When the rent ends, all your furni goes safely back to your inventory.'
                    )}
                </p>
                <div className="octane-handheld-fw-card__price">
                    <img alt="" draggable={false} src={coinImage} />
                    <span>{`${price} x`}</span>
                    <img alt="" className="octane-handheld-fw-card__club" draggable={false} src={habboClubImage} />
                </div>
                {rentErrorText && <p className="octane-handheld-fw-card__text is-error">{rentErrorText}</p>}
            </>
        );
        actions = (
            <>
                <HandheldFurniButton onClick={onClose}>{localizeWithFallback('rentablespace.widget.close', 'Close')}</HandheldFurniButton>
                <HandheldFurniButton disabled={!rentEnabled} tone="primary" onClick={onRent}>
                    {localizeWithFallback('rentablespace.widget.rent', 'Rent')}
                </HandheldFurniButton>
            </>
        );
    } else {
        body = (
            <dl className="octane-handheld-fw-card__facts">
                <dt>{localizeWithFallback('rentablespace.widget.rented_to_label', 'This space is rented to:')}</dt>
                <dd>{renterName}</dd>
                <dt>{localizeWithFallback('rentablespace.widget.expires_label', 'Rent expires in:')}</dt>
                <dd>{timeRemaining}</dd>
            </dl>
        );
        actions = canCancelRent ? (
            <HandheldFurniButton tone="danger" onClick={onCancelRent}>
                {localizeWithFallback('rentablespace.widget.cancel_rent', 'Cancel rental space (no refund)')}
            </HandheldFurniButton>
        ) : (
            <HandheldFurniButton onClick={onClose}>{localizeWithFallback('rentablespace.widget.close', 'Close')}</HandheldFurniButton>
        );
    }

    return (
        <NativeTextTree>
            <HandheldCenterCard actions={actions} className="octane-handheld-fw-card octane-handheld-fw-card--rent" title={title} onClose={onClose}>
                {body}
            </HandheldCenterCard>
        </NativeTextTree>
    );
};

/* ---------------------------------------------------------------- mannequin */

export type HandheldMannequinMode = 'controller' | 'update' | 'peer' | 'no-club' | 'wrong-gender' | 'none';

export interface HandheldMannequinViewProps {
    title: string;
    mode: HandheldMannequinMode;
    figure: string;
    name: string;
    clubOnly: boolean;
    onName: (value: string) => void;
    onSaveName: () => void;
    /** Shows the player's own outfit on the mannequin, to save it (the desktop's "Style"). */
    onStyle: () => void;
    onBack: () => void;
    onSave: () => void;
    onWear: () => void;
    /** Opens the HC centre for an outfit that needs a membership. */
    onClub: () => void;
    onClose: () => void;
}

/**
 * A mannequin on a phone: a centred card with the outfit large and, by the desktop's mode, its name to type (16 px)
 * with Style and Wear, the save question with Back and Save, the wear question, or why this outfit is not for you.
 */
export const HandheldMannequinView: FC<HandheldMannequinViewProps> = ({
    title,
    mode,
    figure,
    name,
    clubOnly,
    onName,
    onSaveName,
    onStyle,
    onBack,
    onSave,
    onWear,
    onClub,
    onClose
}) => {
    let body: ReactNode = null;
    let actions: ReactNode = null;

    switch (mode) {
        case 'controller':
            body = (
                <label className="octane-handheld-fw-card__field">
                    <span className="octane-handheld-fw-card__label">{localizeWithFallback('octane.handheld.furni_widgets.mannequin_name', 'Name')}</span>
                    <input
                        className="octane-handheld-fw-card__input"
                        maxLength={MANNEQUIN_NAME_MAX_LENGTH}
                        type="text"
                        value={name ?? ''}
                        onBlur={onSaveName}
                        onChange={(event) => onName(event.target.value)}
                        onKeyDown={(event) => event.key === 'Enter' && onSaveName()}
                        placeholder={LocalizeText('mannequin.widget.set_name_hint')}
                    />
                </label>
            );
            actions = (
                <>
                    <HandheldFurniButton onClick={onStyle}>{LocalizeText('mannequin.widget.style')}</HandheldFurniButton>
                    <HandheldFurniButton tone="primary" onClick={onWear}>
                        {LocalizeText('mannequin.widget.wear')}
                    </HandheldFurniButton>
                </>
            );
            break;
        case 'update':
            body = (
                <>
                    <p className="octane-handheld-fw-card__strong">{name}</p>
                    <p className="octane-handheld-fw-card__text">{LocalizeText('mannequin.widget.savetext')}</p>
                </>
            );
            actions = (
                <>
                    <HandheldFurniButton onClick={onBack}>{LocalizeText('mannequin.widget.back')}</HandheldFurniButton>
                    <HandheldFurniButton tone="primary" onClick={onSave}>
                        {LocalizeText('mannequin.widget.save')}
                    </HandheldFurniButton>
                </>
            );
            break;
        case 'peer':
            body = (
                <>
                    <p className="octane-handheld-fw-card__strong is-italic">{name}</p>
                    <p className="octane-handheld-fw-card__text">{LocalizeText('mannequin.widget.weartext')}</p>
                </>
            );
            actions = (
                <HandheldFurniButton tone="primary" onClick={onWear}>
                    {LocalizeText('mannequin.widget.wear')}
                </HandheldFurniButton>
            );
            break;
        case 'no-club':
            body = <p className="octane-handheld-fw-card__text">{LocalizeText('mannequin.widget.clubnotification')}</p>;
            actions = (
                <HandheldFurniButton tone="primary" onClick={onClub}>
                    {LocalizeText('mannequin.widget.getclub')}
                </HandheldFurniButton>
            );
            break;
        case 'wrong-gender':
            body = <p className="octane-handheld-fw-card__text">{LocalizeText('mannequin.widget.wronggender')}</p>;
            break;
    }

    return (
        <NativeTextTree>
            <HandheldCenterCard actions={actions} className="octane-handheld-fw-card octane-handheld-fw-card--mannequin" title={title} onClose={onClose}>
                <div className="octane-handheld-fw-card__hero">
                    <div className="octane-handheld-fw-card__avatar">
                        <LayoutAvatarImageView direction={2} figure={figure} position="absolute" />
                        {clubOnly && <LayoutCurrencyIcon className="octane-handheld-fw-card__hc" type="hc" />}
                    </div>
                    <div className="octane-handheld-fw-card__lines">{body}</div>
                </div>
            </HandheldCenterCard>
        </NativeTextTree>
    );
};
