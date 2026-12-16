import {
    AddLinkEventTracker,
    ClubGiftInfoEvent,
    CreateLinkEvent,
    GetClubGiftInfo,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    ScrGetKickbackInfoMessageComposer,
    ScrKickbackData,
    ScrSendKickbackInfoMessageEvent
} from '@octane/renderer';
import { FC, useEffect, useState } from 'react';
import { ClubStatus, EscapeHtml, FriendlyTime, GetClubBadge, GetConfigurationRecord, LocalizeText, SanitizeHtml, SendMessageComposer } from '../../api';
import benefitsBg from '../../assets/images/hc-center/benefits.png';
import clockIcon from '../../assets/images/hc-center/clock.png';
import hcLogo from '../../assets/images/hc-center/hc_logo.gif';
import paydayBg from '../../assets/images/hc-center/payday.png';
import {
    Button,
    Column,
    Flex,
    LayoutAvatarImageView,
    LayoutBadgeImageView,
    OctaneCardContentView,
    OctaneCardHeaderView,
    OctaneCardView,
    Text
} from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { Popover, PopoverContent, PopoverTrigger } from '../../common/FloatingPopover';
import { useInventoryBadges, useMessageEvent, usePurse, useSessionInfo } from '../../hooks';
import '../../css/hc-center/HcCenterView.css';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { HandheldHcCenterView } from './HandheldHcCenterView';

export const HcCenterView: FC<{}> = (props) => {
    const [isVisible, setIsVisible] = useState(false);
    const [kickbackData, setKickbackData] = useState<ScrKickbackData>(null);
    const [unclaimedGifts, setUnclaimedGifts] = useState(0);
    const [badgeCode, setBadgeCode] = useState(null);
    const { userFigure = null } = useSessionInfo();
    const { purse = null, clubStatus = null } = usePurse('purse', 'clubStatus');
    const { badgeCodes = [], activate = null, deactivate = null } = useInventoryBadges('badgeCodes', 'activate', 'deactivate');

    const getClubText = () => {
        if (purse.clubDays <= 0) return LocalizeText('purse.clubdays.zero.amount.text');

        if (purse.minutesUntilExpiration > -1 && purse.minutesUntilExpiration < 60 * 24) {
            return FriendlyTime.shortFormat(purse.minutesUntilExpiration * 60);
        }

        return FriendlyTime.shortFormat((purse.clubPeriods * 31 + purse.clubDays) * 86400);
    };

    const getInfoText = () => {
        switch (clubStatus) {
            case ClubStatus.ACTIVE:
                return LocalizeText(
                    `hccenter.status.${clubStatus}.info`,
                    ['timeleft', 'joindate', 'streakduration'],
                    [getClubText(), EscapeHtml(kickbackData?.firstSubscriptionDate), FriendlyTime.shortFormat(kickbackData?.currentHcStreak * 86400)]
                );
            case ClubStatus.EXPIRED:
                return LocalizeText(`hccenter.status.${clubStatus}.info`, ['joindate'], [EscapeHtml(kickbackData?.firstSubscriptionDate)]);
            default:
                return LocalizeText(`hccenter.status.${clubStatus}.info`);
        }
    };

    const getHcPaydayTime = () =>
        !kickbackData || kickbackData.timeUntilPayday < 60
            ? LocalizeText('hccenter.special.time.soon')
            : FriendlyTime.shortFormat(kickbackData.timeUntilPayday * 60);
    const getHcPaydayAmount = () =>
        LocalizeText('hccenter.special.sum', ['credits'], [(kickbackData?.creditRewardForStreakBonus + kickbackData?.creditRewardForMonthlySpent).toString()]);

    useMessageEvent<ClubGiftInfoEvent>(ClubGiftInfoEvent, (event) => {
        const parser = event.getParser();

        setUnclaimedGifts(parser.giftsAvailable);
    });

    useMessageEvent<ScrSendKickbackInfoMessageEvent>(ScrSendKickbackInfoMessageEvent, (event) => {
        const parser = event.getParser();

        setKickbackData(parser.data);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'open':
                        if (parts.length > 2) {
                            switch (parts[2]) {
                                case 'hccenter':
                                    setIsVisible(true);
                                    break;
                            }
                        }
                        return;
                }
            },
            eventUrlPrefix: 'habboUI/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        setBadgeCode(GetClubBadge(badgeCodes));
    }, [badgeCodes]);

    useEffect(() => {
        if (!isVisible) return;

        const id = activate();

        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    // The gift count and the payday figures change while the window is closed, so ask again on every opening.
    useEffect(() => {
        if (!isVisible) return;

        SendMessageComposer(new GetClubGiftInfo());
        SendMessageComposer(new ScrGetKickbackInfoMessageComposer());
    }, [isVisible]);

    const isHandheld = useIsHandheld();

    if (!isVisible) return null;

    const popover = (
        <>
            <h5>{LocalizeText('hccenter.breakdown.title')}</h5>
            <div>{LocalizeText('hccenter.breakdown.creditsspent', ['credits'], [kickbackData?.totalCreditsSpent.toString()])}</div>
            <div>{LocalizeText('hccenter.breakdown.paydayfactor.percent', ['percent'], [(kickbackData?.kickbackPercentage * 100).toString()])}</div>
            <div>{LocalizeText('hccenter.breakdown.streakbonus', ['credits'], [kickbackData?.creditRewardForStreakBonus.toString()])}</div>
            <hr className="w-full text-black my-1" />
            <div>
                {LocalizeText(
                    'hccenter.breakdown.total',
                    ['credits', 'actual'],
                    [
                        getHcPaydayAmount(),
                        (
                            ((kickbackData?.kickbackPercentage * kickbackData?.totalCreditsSpent + kickbackData?.creditRewardForStreakBonus) * 100) /
                            100
                        ).toString()
                    ]
                )}
            </div>
            <BaseButton
                type="button"
                className="btn btn-link text-primary p-0"
                onClick={() => CreateLinkEvent('habbopages/' + GetConfigurationRecord('hc.center')['payday.habbopage'])}
            >
                {LocalizeText('hccenter.special.infolink')}
            </BaseButton>
        </>
    );

    if (isHandheld) {
        const hcCenter = GetConfigurationRecord('hc.center');

        return (
            <HandheldHcCenterView
                badgeCode={badgeCode}
                benefitsInfoHtml={hcCenter['benefits.info'] ? SanitizeHtml(LocalizeText('hccenter.general.info')) : null}
                clubActive={clubStatus === ClubStatus.ACTIVE}
                gifts={
                    hcCenter['gift.info']
                        ? {
                              infoHtml: SanitizeHtml(
                                  unclaimedGifts > 0
                                      ? LocalizeText('hccenter.unclaimedgifts', ['unclaimedgifts'], [unclaimedGifts.toString()])
                                      : LocalizeText('hccenter.gift.info')
                              )
                          }
                        : null
                }
                payday={hcCenter['payday.info'] ? { time: getHcPaydayTime(), amount: clubStatus === ClubStatus.ACTIVE ? getHcPaydayAmount() : null } : null}
                statusInfoHtml={SanitizeHtml(getInfoText())}
                statusTitle={LocalizeText('hccenter.status.' + clubStatus)}
                userFigure={userFigure}
                onBenefitsInfo={() => CreateLinkEvent('habbopages/' + hcCenter['benefits.habbopage'])}
                onBuy={() => CreateLinkEvent('catalog/open/' + GetConfigurationRecord('catalog.links')['hc.buy_hc'])}
                onClose={() => setIsVisible(false)}
                onGifts={() => CreateLinkEvent('catalog/open/' + GetConfigurationRecord('catalog.links')['hc.hc_gifts'])}
                onPaydayInfo={() => CreateLinkEvent('habbopages/' + hcCenter['payday.habbopage'])}
                breakdown={popover}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                uniqueKey="hc-center"
                className="octane-hc-center-window min-w-0 w-[min(430px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)] resize-none"
                theme="primary-slim"
            >
                <OctaneCardHeaderView headerText={LocalizeText('generic.hccenter')} onCloseClick={() => setIsVisible(false)} />
                <Flex className="bg-muted/50 p-3" position="relative">
                    <Column gap={2}>
                        <div className="w-[213px] h-[37px] bg-contain bg-no-repeat" style={{ backgroundImage: `url(${hcLogo})` }} />
                        <Button
                            variant="success"
                            className="octane-hc-center__buy"
                            onClick={(event) => CreateLinkEvent('catalog/open/' + GetConfigurationRecord('catalog.links')['hc.buy_hc'])}
                        >
                            {LocalizeText(clubStatus === ClubStatus.ACTIVE ? 'hccenter.btn.extend' : 'hccenter.btn.buy')}
                        </Button>
                    </Column>
                    <div className="absolute right-0 top-0 p-2 z-[4]">
                        <LayoutAvatarImageView direction={4} figure={userFigure} scale={2} />
                    </div>
                </Flex>
                <OctaneCardContentView>
                    <Flex gap={2} alignItems="center" className="p-2 rounded bg-card-grid-item/30">
                        <LayoutBadgeImageView badgeCode={badgeCode} className="shrink-0" />
                        <Column gap={0} className="min-h-[48px] leading-4">
                            <Text bold className="octane-hc-center__status-title">
                                {LocalizeText('hccenter.status.' + clubStatus)}
                            </Text>
                            <Text className="octane-hc-center__status-info" dangerouslySetInnerHTML={{ __html: SanitizeHtml(getInfoText()) }} />
                        </Column>
                    </Flex>
                    {GetConfigurationRecord('hc.center')['payday.info'] && (
                        <Flex className="rounded overflow-hidden border border-card-grid-item-border">
                            <Column className="bg-primary p-3 flex-1 text-white" gap={1}>
                                <Text bold variant="white" className="octane-hc-center__title">
                                    {LocalizeText('hccenter.special.title')}
                                </Text>
                                <Text variant="white" className="octane-hc-center__info">
                                    {LocalizeText('hccenter.special.info')}
                                </Text>
                                <div className="mt-auto">
                                    <BaseButton
                                        type="button"
                                        className="octane-hc-center__link octane-hc-center__link--white cursor-pointer"
                                        onClick={() => CreateLinkEvent('habbopages/' + GetConfigurationRecord('hc.center')['payday.habbopage'])}
                                    >
                                        {LocalizeText('hccenter.special.infolink')}
                                    </BaseButton>
                                </div>
                            </Column>
                            <Column
                                className="octane-hc-center__postit w-[200px] shrink-0 p-3 bg-contain bg-no-repeat bg-center"
                                gap={1}
                                style={{ backgroundImage: `url(${paydayBg})` }}
                            >
                                <Text bold variant={null} className="octane-hc-center__postit-title">
                                    {LocalizeText('hccenter.special.time.title')}
                                </Text>
                                <Flex gap={1} alignItems="center">
                                    <div className="w-5 h-5 shrink-0 bg-contain bg-no-repeat bg-center" style={{ backgroundImage: `url(${clockIcon})` }} />
                                    <Text variant={null} className="octane-hc-center__postit-content">
                                        {getHcPaydayTime()}
                                    </Text>
                                </Flex>
                                {clubStatus === ClubStatus.ACTIVE && (
                                    <Column gap={0} className="mt-1">
                                        <Text bold variant={null} className="octane-hc-center__postit-title">
                                            {LocalizeText('hccenter.special.amount.title')}
                                        </Text>
                                        <Text variant={null} className="octane-hc-center__postit-content text-center">
                                            {getHcPaydayAmount()}
                                        </Text>
                                        {/* The breakdown of this payday: what was spent, the factor and the streak bonus. */}
                                        <Popover>
                                            <PopoverTrigger
                                                className="octane-hc-center__link octane-hc-center__link--blue cursor-pointer self-end"
                                                data-testid="hc-center-breakdown"
                                                type="button"
                                            >
                                                {LocalizeText('hccenter.breakdown.infolink')}
                                            </PopoverTrigger>
                                            <PopoverContent
                                                className="octane-hc-center__breakdown flex flex-col gap-1 rounded border border-black bg-white p-2 text-black text-[12px]"
                                                positionerClassName="z-[1070]"
                                                side="bottom"
                                                sideOffset={4}
                                            >
                                                {popover}
                                            </PopoverContent>
                                        </Popover>
                                    </Column>
                                )}
                            </Column>
                        </Flex>
                    )}
                    {GetConfigurationRecord('hc.center')['gift.info'] && (
                        <Flex className="rounded bg-success/90 p-3" alignItems="center" gap={2}>
                            <Column gap={0} className="flex-1">
                                <Text bold variant="white" className="octane-hc-center__title">
                                    {LocalizeText('hccenter.gift.title')}
                                </Text>
                                <Text
                                    variant="white"
                                    className="octane-hc-center__info"
                                    dangerouslySetInnerHTML={{
                                        __html: SanitizeHtml(
                                            unclaimedGifts > 0
                                                ? LocalizeText('hccenter.unclaimedgifts', ['unclaimedgifts'], [unclaimedGifts.toString()])
                                                : LocalizeText('hccenter.gift.info')
                                        )
                                    }}
                                />
                            </Column>
                            <Button
                                variant="primary"
                                className="octane-hc-center__gifts shrink-0"
                                onClick={() => CreateLinkEvent('catalog/open/' + GetConfigurationRecord('catalog.links')['hc.hc_gifts'])}
                            >
                                {LocalizeText(clubStatus === ClubStatus.ACTIVE ? 'hccenter.btn.gifts.redeem' : 'hccenter.btn.gifts.view')}
                            </Button>
                        </Flex>
                    )}
                    {GetConfigurationRecord('hc.center')['benefits.info'] && (
                        <Column
                            className="rounded p-3 bg-no-repeat bg-right-top border border-card-grid-item-border"
                            gap={1}
                            style={{ backgroundImage: `url(${benefitsBg})` }}
                        >
                            <Text bold variant={null} className="octane-hc-center__title octane-hc-center__title--blue">
                                {LocalizeText('hccenter.general.title')}
                            </Text>
                            <Text
                                className="octane-hc-center__info"
                                dangerouslySetInnerHTML={{ __html: SanitizeHtml(LocalizeText('hccenter.general.info')) }}
                            />
                            <BaseButton
                                type="button"
                                className="octane-hc-center__link octane-hc-center__link--blue cursor-pointer mt-1"
                                onClick={() => CreateLinkEvent('habbopages/' + GetConfigurationRecord('hc.center')['benefits.habbopage'])}
                            >
                                {LocalizeText('hccenter.general.infolink')}
                            </BaseButton>
                        </Column>
                    )}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
