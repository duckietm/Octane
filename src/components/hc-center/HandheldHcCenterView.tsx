import { type FC, type ReactNode, useState } from 'react';
import { LocalizeText } from '../../api';
import clockIcon from '../../assets/images/hc-center/clock.png';
import hcLogo from '../../assets/images/hc-center/hc_logo.gif';
import { LayoutAvatarImageView, LayoutBadgeImageView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { DraggableWindow } from '../../common/draggable-window';
import { HtmlContent } from '../../common/HtmlContent';
import { HandheldActionBar, HandheldChevron, HandheldPageButton } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';

export interface HandheldHcCenterPayday {
    /** When the next payday comes ("soon" under a minute). */
    time: string;
    /** What it will pay, or null when it pays nothing. */
    amount: string | null;
}

export interface HandheldHcCenterGifts {
    /** Html as it came, sanitized where it is rendered: the unclaimed gifts, or the general gift text. */
    infoHtml: string;
    /** A member with gifts waiting: the button redeems, otherwise it shows them. */
    canRedeem: boolean;
}

export interface HandheldHcCenterViewProps {
    userFigure: string;
    badgeCode: string;
    /** A member now: the buy button extends. */
    clubActive: boolean;
    statusTitle: string;
    /** Html of the status (time left, member since, streak), sanitized where it is rendered. */
    statusInfoHtml: string;
    /** Null when the hotel hides the payday (`hc.center` `payday.info`). */
    payday: HandheldHcCenterPayday | null;
    /** Null when the hotel hides the gifts (`gift.info`). */
    gifts: HandheldHcCenterGifts | null;
    /** Html of the benefits, sanitized where it is rendered, or null when the hotel hides them (`benefits.info`). */
    benefitsInfoHtml: string | null;
    onBuy: () => void;
    onPaydayInfo: () => void;
    /** The payday breakdown (spent, factor, streak bonus, total), opened by its link. */
    breakdown?: ReactNode;
    onGifts: () => void;
    onBenefitsInfo: () => void;
    onClose: () => void;
}

/** A link of a card (to a help page) as a finger-sized row with a chevron. */
const CardLink: FC<{ label: string; testId: string; onClick: () => void }> = ({ label, testId, onClick }) => (
    <BaseButton className="octane-handheld-club__link" data-testid={testId} type="button" onClick={onClick}>
        <span>{label}</span>
        <HandheldChevron />
    </BaseButton>
);

/**
 * The Habbo Club centre on a phone: a sheet of cards in the Octane handheld look (HandheldClub.css). The player with
 * the club badge and status first, then the payday (when it comes, what it pays, its help page), the monthly gifts and
 * the benefits, with buy / extend as the green button of the bar at the bottom. On its side the cards sit in two
 * columns. HcCenterView keeps the purse, the badges, the packets and the links; this view only lays them out.
 */
export const HandheldHcCenterView: FC<HandheldHcCenterViewProps> = (props) => {
    const {
        userFigure,
        badgeCode,
        breakdown,
        clubActive,
        statusTitle,
        statusInfoHtml,
        payday,
        gifts,
        benefitsInfoHtml,
        onBuy,
        onPaydayInfo,
        onGifts,
        onBenefitsInfo,
        onClose
    } = props;
    const [showBreakdown, setShowBreakdown] = useState(false);

    return (
        <DraggableWindow handheldSheet uniqueKey="hc-center">
            <HandheldSheetFrame
                className="octane-handheld-page octane-handheld-club"
                icon="icon-catalogue-hc_small"
                title={LocalizeText('generic.hccenter')}
                onClose={onClose}
            >
                <div className="octane-handheld-page__detail">
                    <div className="octane-handheld-page__scroll octane-handheld-club__cards">
                        <section aria-label={statusTitle} className="octane-handheld-page__card octane-handheld-club__hero" data-testid="hc-center-status">
                            <div className="octane-handheld-club__hero-top">
                                <img alt="" className="octane-handheld-club__logo" draggable={false} src={hcLogo} />
                                <div aria-hidden="true" className="octane-handheld-club__avatar">
                                    <LayoutAvatarImageView direction={4} figure={userFigure} scale={1} />
                                </div>
                            </div>
                            <div className="octane-handheld-club__status">
                                <span className="octane-handheld-club__badge">
                                    <LayoutBadgeImageView badgeCode={badgeCode} />
                                </span>
                                <div className="octane-handheld-club__status-text">
                                    <h2 className="octane-handheld-club__status-title">{statusTitle}</h2>
                                    <HtmlContent html={statusInfoHtml} policy="text" render={<p className="octane-handheld-club__status-info" />} />
                                </div>
                            </div>
                        </section>
                        {payday && (
                            <section className="octane-handheld-page__card octane-handheld-club__payday" data-testid="hc-center-payday">
                                <h2 className="octane-handheld-club__title">{LocalizeText('hccenter.special.title')}</h2>
                                <p className="octane-handheld-page__text">{LocalizeText('hccenter.special.info')}</p>
                                <dl className="octane-handheld-club__facts">
                                    <div className="octane-handheld-club__fact">
                                        <dt>{LocalizeText('hccenter.special.time.title')}</dt>
                                        <dd>
                                            <img alt="" className="octane-handheld-club__clock" draggable={false} src={clockIcon} />
                                            <span>{payday.time}</span>
                                        </dd>
                                    </div>
                                    {payday.amount !== null && (
                                        <div className="octane-handheld-club__fact">
                                            <dt>{LocalizeText('hccenter.special.amount.title')}</dt>
                                            <dd>{payday.amount}</dd>
                                        </div>
                                    )}
                                </dl>
                                <CardLink label={LocalizeText('hccenter.special.infolink')} testId="hc-center-payday-info" onClick={onPaydayInfo} />
                                {payday.amount !== null && (
                                    <CardLink
                                        label={LocalizeText('hccenter.breakdown.infolink')}
                                        testId="hc-center-payday-breakdown"
                                        onClick={() => (breakdown ? setShowBreakdown((value) => !value) : onPaydayInfo())}
                                    />
                                )}
                                {payday.amount !== null && showBreakdown && !!breakdown && (
                                    <div className="octane-handheld-club__breakdown" data-testid="hc-center-breakdown-card">
                                        {breakdown}
                                    </div>
                                )}
                            </section>
                        )}
                        {gifts && (
                            <section className="octane-handheld-page__card octane-handheld-club__gifts" data-testid="hc-center-gifts">
                                <h2 className="octane-handheld-club__title">{LocalizeText('hccenter.gift.title')}</h2>
                                <HtmlContent html={gifts.infoHtml} policy="text" render={<p className="octane-handheld-page__text" />} />
                                <HandheldPageButton className="octane-handheld-club__gifts-button" testId="hc-center-gifts-button" onClick={onGifts}>
                                    {LocalizeText(gifts.canRedeem ? 'hccenter.btn.gifts.redeem' : 'hccenter.btn.gifts.view')}
                                </HandheldPageButton>
                            </section>
                        )}
                        {benefitsInfoHtml !== null && (
                            <section className="octane-handheld-page__card octane-handheld-club__benefits" data-testid="hc-center-benefits">
                                <h2 className="octane-handheld-club__title">{LocalizeText('hccenter.general.title')}</h2>
                                <HtmlContent html={benefitsInfoHtml} policy="text" render={<p className="octane-handheld-page__text" />} />
                                <CardLink label={LocalizeText('hccenter.general.infolink')} testId="hc-center-benefits-info" onClick={onBenefitsInfo} />
                            </section>
                        )}
                    </div>
                    <HandheldActionBar>
                        <HandheldPageButton testId="hc-center-buy" tone="primary" onClick={onBuy}>
                            {LocalizeText(clubActive ? 'hccenter.btn.extend' : 'hccenter.btn.buy')}
                        </HandheldPageButton>
                    </HandheldActionBar>
                </div>
            </HandheldSheetFrame>
        </DraggableWindow>
    );
};
