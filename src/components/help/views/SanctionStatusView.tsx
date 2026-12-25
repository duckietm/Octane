import type { FC } from 'react';
import { FaArrowCircleRight } from 'react-icons/fa';
import { CreateLinkEvent, LocalizeText, localizeWithFallback } from '../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../api/handheld/handheldWindowFit';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useHelp } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { type HandheldSanctionLine, HandheldSanctionStatusView } from './HandheldHelpStatusViews';

const SERVER_DATE = /^\w{3} (\w{3}) (\d{1,2}) (\d{2}:\d{2}:\d{2}) [A-Z]{2,5} (\d{4})$/;

/** The server sends a date as its own text ("Fri Oct 09 21:30:58 CEST 2026"); a text of another shape is left as it came. */
export const formatServerDate = (text: string): string => {
    const match = SERVER_DATE.exec((text ?? '').trim());

    if (!match) return text;

    const date = new Date(`${match[1]} ${match[2]} ${match[4]} ${match[3]}`);

    return Number.isNaN(date.getTime()) ? text : date.toLocaleString();
};

export const SanctionSatusView: FC = () => {
    const { sanctionInfo = null, setSanctionInfo = null } = useHelp('sanctionInfo', 'setSanctionInfo');
    const isHandheld = useIsHandheld();

    const sanctionLocalization = (param: string, sanctionName: string, length?: number) => {
        let localizationName = `help.sanction.${param}`;

        switch (sanctionName) {
            case 'ALERT':
                localizationName = `${localizationName}.alert`;
                break;
            case 'MUTE':
                localizationName = `${localizationName}.mute`;
                break;
            case 'BAN_PERMANENT':
                localizationName = `${localizationName}.permban`;
                break;
            default:
                localizationName = `${localizationName}.ban`;
                if (length > 24) {
                    localizationName = `${localizationName}.days`;
                    return LocalizeText(localizationName, ['days'], [(length / 24).toString()]);
                }
        }

        return LocalizeText(localizationName, ['hours'], [length.toString()]);
    };

    if (!sanctionInfo) return null;

    if (isHandheld) {
        // The same lines as the desktop window below, in the same order and under the same conditions.
        const empty = sanctionInfo.sanctionReason === 'cfh.reason.EMPTY';
        const lines: HandheldSanctionLine[] = [];

        if (empty) lines.push({ text: LocalizeText('help.sanction.current.none'), look: 'strong' });
        else {
            if (sanctionInfo.probationHoursLeft > 0 || sanctionInfo.isSanctionActive)
                lines.push({ text: LocalizeText('help.sanction.probation.reminder'), look: 'strong' });
            lines.push({
                text: `${LocalizeText('help.sanction.last.sanction')} ${sanctionLocalization('current', sanctionInfo.sanctionName, sanctionInfo.sanctionLengthHours)}`,
                look: sanctionInfo.isSanctionNew ? 'alert' : 'strong'
            });
            lines.push({ text: `${LocalizeText('generic.start.time')} ${formatServerDate(sanctionInfo.sanctionCreationTime)}` });
            lines.push({ text: `${LocalizeText('generic.reason')} ${sanctionInfo.sanctionReason}` });
            if (sanctionInfo.probationHoursLeft > 0)
                lines.push({ text: `${LocalizeText('help.sanction.probation.days.left')} ${Math.ceil(sanctionInfo.probationHoursLeft / 24)}` });
        }
        if (sanctionInfo.hasCustomMute && !sanctionInfo.isSanctionActive) lines.push({ text: LocalizeText('help.sanction.custom.mute'), look: 'strong' });
        if (sanctionInfo.tradeLockExpiryTime && sanctionInfo.tradeLockExpiryTime.length > 0)
            lines.push({ text: `${LocalizeText('trade.locked.until')} ${formatServerDate(sanctionInfo.tradeLockExpiryTime)}`, look: 'strong' });
        if (!empty) lines.push({ text: sanctionLocalization('next', sanctionInfo.nextSanctionName, sanctionInfo.nextSanctionLengthHours) });

        return (
            <HandheldSanctionStatusView
                faqLabel={LocalizeText('help.main.faq.link.text')}
                lines={lines}
                okLabel={localizeWithFallback('generic.got.it', 'Got it')}
                title={LocalizeText('help.sanction.info.title')}
                onClose={() => setSanctionInfo(null)}
                onFaq={() => CreateLinkEvent('habbopages/help')}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                className="octane-help octane-sanction-info min-w-0 w-[min(450px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)]"
                theme="primary-slim"
            >
                <OctaneCardHeaderView headerText={LocalizeText('help.sanction.info.title')} onCloseClick={() => setSanctionInfo(null)} />
                <OctaneCardContentView className="text-black">
                    <div className="flex min-h-42.5 flex-col">
                        <div className="octane-sanction-info__body flex flex-col gap-1">
                            {sanctionInfo.sanctionReason === 'cfh.reason.EMPTY' ? (
                                <div className="font-bold">{LocalizeText('help.sanction.current.none')}</div>
                            ) : (
                                <>
                                    {(sanctionInfo.probationHoursLeft > 0 || sanctionInfo.isSanctionActive) && (
                                        <div className="font-bold">{LocalizeText('help.sanction.probation.reminder')}</div>
                                    )}
                                    <div className={`font-bold ${sanctionInfo.isSanctionNew ? 'text-danger' : ''}`}>
                                        {LocalizeText('help.sanction.last.sanction')}{' '}
                                        {sanctionLocalization('current', sanctionInfo.sanctionName, sanctionInfo.sanctionLengthHours)}
                                    </div>
                                    <div>
                                        {LocalizeText('generic.start.time')} {formatServerDate(sanctionInfo.sanctionCreationTime)}
                                    </div>
                                    <div>
                                        {LocalizeText('generic.reason')} {sanctionInfo.sanctionReason}
                                    </div>
                                    {sanctionInfo.probationHoursLeft > 0 && (
                                        <div>
                                            {LocalizeText('help.sanction.probation.days.left')} {Math.ceil(sanctionInfo.probationHoursLeft / 24)}
                                        </div>
                                    )}
                                </>
                            )}
                            {sanctionInfo.hasCustomMute && !sanctionInfo.isSanctionActive && (
                                <div className="font-bold">{LocalizeText('help.sanction.custom.mute')}</div>
                            )}
                            {sanctionInfo.tradeLockExpiryTime && sanctionInfo.tradeLockExpiryTime.length > 0 && (
                                <div className="font-bold">
                                    {LocalizeText('trade.locked.until')} {formatServerDate(sanctionInfo.tradeLockExpiryTime)}
                                </div>
                            )}
                            {sanctionInfo.sanctionReason !== 'cfh.reason.EMPTY' && (
                                <div>{sanctionLocalization('next', sanctionInfo.nextSanctionName, sanctionInfo.nextSanctionLengthHours)}</div>
                            )}
                        </div>
                        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                            <BaseButton type="button" className="help-link" onClick={() => CreateLinkEvent('habbopages/help')}>
                                <FaArrowCircleRight className="help-link__icon" />
                                {LocalizeText('help.main.faq.link.text')}
                            </BaseButton>
                            <BaseButton type="button" className="habbo-btn-green habbo-btn-green--auto" onClick={() => setSanctionInfo(null)}>
                                {localizeWithFallback('generic.got.it', 'Got it')}
                            </BaseButton>
                        </div>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
