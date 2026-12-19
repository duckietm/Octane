import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../../../../api/utils/LocalizeText';
import effectPicture from '../../../../../assets/images/avatareditor/air/effects-fx.png';
import trophyPicture from '../../../../../assets/images/mysterytrophy/frank_mystery_trophy.png';
import plantPicture from '../../../../../assets/images/room-widgets/furni-context-menu/monsterplant-preview.png';
import { LayoutAvatarImageView } from '../../../../../common/layout/LayoutAvatarImageView';
import { LayoutCurrencyIcon } from '../../../../../common/layout/LayoutCurrencyIcon';
import { HandheldFurniButton, HandheldFurniCard, HandheldFurniHero } from './HandheldFurniDialogParts';

/*
 * The small furni questions on a phone, each a centred card with its picture, the desktop's texts and 44 px buttons:
 * the main action green and last, cancel plain or red as on the desktop. The desktop views keep their packets and hand
 * the same handlers here.
 */

interface HandheldConfirmProps {
    title: string;
    onCancel: () => void;
    onConfirm: () => void;
}

/** Effect box: "use it?" with cancel (red on the desktop) and OK. */
export const HandheldEffectBoxConfirmView: FC<HandheldConfirmProps & { text: string; cancelLabel: string; confirmLabel: string }> = ({
    title,
    text,
    cancelLabel,
    confirmLabel,
    onCancel,
    onConfirm
}) => (
    <HandheldFurniCard
        actions={
            <>
                <HandheldFurniButton tone="danger" onClick={onCancel}>
                    {cancelLabel}
                </HandheldFurniButton>
                <HandheldFurniButton tone="primary" onClick={onConfirm}>
                    {confirmLabel}
                </HandheldFurniButton>
            </>
        }
        className="octane-handheld-fd-confirm is-effectbox"
        testId="handheld-effectbox"
        title={title}
        onClose={onCancel}
    >
        <HandheldFurniHero className="is-effect">
            <img alt="" draggable={false} src={effectPicture} />
        </HandheldFurniHero>
        <p className="octane-handheld-fd__text is-centred">{text}</p>
    </HandheldFurniCard>
);

/** Clothing furni: the look with the new clothes, the two texts, cancel and "bind". */
export const HandheldPurchasableClothingConfirmView: FC<HandheldConfirmProps & { figure: string }> = ({ title, figure, onCancel, onConfirm }) => (
    <HandheldFurniCard
        actions={
            <>
                <HandheldFurniButton tone="danger" onClick={onCancel}>
                    {LocalizeText('useproduct.widget.cancel')}
                </HandheldFurniButton>
                <HandheldFurniButton tone="primary" onClick={onConfirm}>
                    {LocalizeText('useproduct.widget.bind_clothing')}
                </HandheldFurniButton>
            </>
        }
        className="octane-handheld-fd-confirm is-clothing"
        testId="handheld-clothing"
        title={title}
        onClose={onCancel}
    >
        <div className="octane-handheld-fd-confirm__row">
            <HandheldFurniHero className="is-avatar">{figure && <LayoutAvatarImageView direction={2} figure={figure} />}</HandheldFurniHero>
            <div className="octane-handheld-fd-confirm__texts">
                <p className="octane-handheld-fd__text">{LocalizeText('useproduct.widget.text.bind_clothing')}</p>
                <p className="octane-handheld-fd__hint">{LocalizeText('useproduct.widget.info.bind_clothing')}</p>
            </div>
        </div>
    </HandheldFurniCard>
);

/** Monster plant seed: the plant picture, the two texts, cancel and "plant". */
export const HandheldMonsterPlantSeedConfirmView: FC<HandheldConfirmProps & { name: string }> = ({ title, name, onCancel, onConfirm }) => (
    <HandheldFurniCard
        actions={
            <>
                <HandheldFurniButton onClick={onCancel}>{LocalizeText('useproduct.widget.cancel')}</HandheldFurniButton>
                <HandheldFurniButton tone="primary" onClick={onConfirm}>
                    {LocalizeText('useproduct.widget.plant_seed')}
                </HandheldFurniButton>
            </>
        }
        className="octane-handheld-fd-confirm is-seed"
        testId="handheld-plant-seed"
        title={title}
        onClose={onCancel}
    >
        <div className="octane-handheld-fd-confirm__row">
            <HandheldFurniHero className="is-plant">
                <img alt="" draggable={false} src={plantPicture} />
            </HandheldFurniHero>
            <div className="octane-handheld-fd-confirm__texts">
                <p className="octane-handheld-fd__text">{LocalizeText('useproduct.widget.text.plant_seed', ['productName'], [name])}</p>
                <p className="octane-handheld-fd__hint">{LocalizeText('useproduct.widget.info.plant_seed')}</p>
            </div>
        </div>
    </HandheldFurniCard>
);

/** HC required: the HC mark, title and text, "Get HC" in green and the benefits link (which leaves the card open). */
export const HandheldVipRequiredView: FC<{
    header: string;
    title: string;
    body: string;
    buyLabel: string;
    benefitsLabel: string;
    onBuy: () => void;
    onBenefits: () => void;
    onClose: () => void;
}> = (props) => {
    const { header, title, body, buyLabel, benefitsLabel, onBuy, onBenefits, onClose } = props;

    return (
        <HandheldFurniCard
            actions={
                <HandheldFurniButton tone="primary" onClick={onBuy}>
                    {buyLabel}
                </HandheldFurniButton>
            }
            className="octane-handheld-fd-confirm is-vip"
            testId="handheld-vip-required"
            title={header}
            onClose={onClose}
        >
            <HandheldFurniHero className="is-vip">
                <LayoutCurrencyIcon type="hc" />
            </HandheldFurniHero>
            <p className="octane-handheld-fd__headline is-centred">{title}</p>
            <p className="octane-handheld-fd__text is-centred" data-testid="vip-required-body">
                {body}
            </p>
            <HandheldFurniButton className="is-link" onClick={onBenefits}>
                {benefitsLabel}
            </HandheldFurniButton>
        </HandheldFurniCard>
    );
};

/** Talent show: the respect was not given; its picture, the caption, the reason and OK. */
export const HandheldRespectFailedView: FC<{ title: string; caption: string; body: string; picture: string; buttonLabel: string; onClose: () => void }> = (
    props
) => {
    const { title, caption, body, picture, buttonLabel, onClose } = props;

    return (
        <HandheldFurniCard
            actions={
                <HandheldFurniButton tone="primary" onClick={onClose}>
                    {buttonLabel}
                </HandheldFurniButton>
            }
            className="octane-handheld-fd-confirm is-respect"
            testId="handheld-respect-failed"
            title={title}
            onClose={onClose}
        >
            <HandheldFurniHero className="is-picture">
                <img alt="" draggable={false} src={picture} />
            </HandheldFurniHero>
            <p className="octane-handheld-fd__headline is-centred">{caption}</p>
            <p className="octane-handheld-fd__text is-centred" data-testid="respect-failed-body">
                {body}
            </p>
        </HandheldFurniCard>
    );
};

/** Mystery trophy: the trophy, the texts and the engraving in a 16 px field; cancel and OK. */
export const HandheldMysteryTrophyView: FC<{
    title: string;
    headline: string;
    text: string;
    description: string;
    onDescription: (value: string) => void;
    onCancel: () => void;
    onConfirm: () => void;
}> = (props) => {
    const { title, headline, text, description, onDescription, onCancel, onConfirm } = props;

    return (
        <HandheldFurniCard
            actions={
                <>
                    <HandheldFurniButton onClick={onCancel}>{LocalizeText('cancel')}</HandheldFurniButton>
                    <HandheldFurniButton tone="primary" onClick={onConfirm}>
                        {LocalizeText('generic.ok')}
                    </HandheldFurniButton>
                </>
            }
            className="octane-handheld-fd-confirm is-trophy"
            testId="handheld-mystery-trophy"
            title={title}
            onClose={onCancel}
        >
            <div className="octane-handheld-fd-confirm__band">
                <img alt="" className="octane-handheld-fd-confirm__trophy" draggable={false} src={trophyPicture} />
                <div className="octane-handheld-fd-confirm__texts">
                    <p className="octane-handheld-fd__headline is-on-dark">{headline}</p>
                    <p className="octane-handheld-fd__text is-on-dark">{text}</p>
                </div>
            </div>
            <textarea
                aria-label={headline}
                className="octane-handheld-fd__field is-area"
                maxLength={200}
                value={description}
                onChange={(event) => onDescription(event.target.value)}
            />
        </HandheldFurniCard>
    );
};

/** Football gate: which outfit to change, the two genders as big tiles. */
export const HandheldFootballGateView: FC<{
    title: string;
    info: string;
    options: { id: string; label: string; icon: string }[];
    onPick: (id: string) => void;
    onClose: () => void;
}> = (props) => {
    const { title, info, options, onPick, onClose } = props;

    return (
        <HandheldFurniCard className="octane-handheld-fd-confirm is-gate" testId="handheld-football-gate" title={title} onClose={onClose}>
            <p className="octane-handheld-fd__text is-centred">{info}</p>
            <div className="octane-handheld-fd-gate">
                {options.map((option) => (
                    <HandheldFurniButton key={option.id} className="octane-handheld-fd-gate__option" onClick={() => onPick(option.id)}>
                        <span aria-hidden="true" className="octane-handheld-fd-gate__figure">
                            <img alt="" draggable={false} src={option.icon} />
                        </span>
                        <span className="octane-handheld-fd-gate__label">{option.label}</span>
                    </HandheldFurniButton>
                ))}
            </div>
        </HandheldFurniCard>
    );
};

/** A small card with a text and one button (pet breeding's error and its cancelled note, and the like). */
export const HandheldFurniNoticeView: FC<{
    title: string;
    text: ReactNode;
    buttonLabel: string;
    onClose: () => void;
    onDismiss?: () => void;
    testId?: string;
    className?: string;
}> = (props) => {
    const { title, text, buttonLabel, onClose, onDismiss, testId, className = '' } = props;

    return (
        <HandheldFurniCard
            actions={<HandheldFurniButton onClick={onClose}>{buttonLabel}</HandheldFurniButton>}
            className={`octane-handheld-fd-confirm is-notice ${className}`.trim()}
            testId={testId}
            title={title}
            onClose={onDismiss ?? onClose}
        >
            <p className="octane-handheld-fd__text is-centred">{text}</p>
        </HandheldFurniCard>
    );
};
