import type { FC } from 'react';
import { localizeWithFallback } from '../../../api';
import doveOn from '../../../assets/images/help/habboway/help_habboway_dove_on.png';
import bullyImage from '../../../assets/images/help/help-bully.png';
import needHelpImage from '../../../assets/images/help/help-need-help.png';
import { BaseButton } from '../../../common/BaseButton';
import { Checkbox } from '../../../common/Checkbox';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { HandheldHelpChevron, HandheldHelpPage } from '../HandheldHelpParts';

export interface HandheldHelpIndexViewProps {
    guidesEnabled: boolean;
    leaveRoom: boolean;
    onLeaveRoom: (leaveRoom: boolean) => void;
    onAskGuide: () => void;
    onBully: () => void;
    onEmergency: () => void;
    onFaq: () => void;
    onHabboWay: () => void;
    onSafetyBooklet: () => void;
    onSanctionStatus: () => void;
    onMyReports: () => void;
}

type Glyph = 'faq' | 'safety' | 'sanction' | 'reports';

const GLYPHS: Record<Glyph, string> = {
    faq: 'M8 2.5 A5.5 5.5 0 1 0 8 13.5 A5.5 5.5 0 1 0 8 2.5 M6.2 6.6 A1.8 1.8 0 1 1 8 8.4 V9.4 M8 11.4 V11.5',
    safety: 'M8 2 L13 4 V8 C13 11 10.8 13.2 8 14 C5.2 13.2 3 11 3 8 V4 Z M5.8 8.2 L7.4 9.8 L10.4 6.6',
    sanction: 'M8 2.5 V13.5 M4 13.5 H12 M3 5 H13 M3 5 L1.5 9 H4.5 Z M13 5 L11.5 9 H14.5 Z',
    reports: 'M4 2.5 H10 L12.5 5 V13.5 H4 Z M6 7 H10.5 M6 9.5 H10.5 M6 12 H9'
};

/** The round picture at the start of a row: a drawing of the hotel or a small glyph on blue. */
const RowPicture: FC<{ image?: string; glyph?: Glyph }> = ({ image, glyph }) => (
    <span className="octane-handheld-help__row-picture" data-kind={image ? 'image' : 'glyph'}>
        {image ? (
            <img alt="" draggable={false} src={image} />
        ) : (
            <svg aria-hidden="true" viewBox="0 0 16 16">
                <path d={GLYPHS[glyph]} />
            </svg>
        )}
    </span>
);

/** A row of the help centre: picture, title, a line of text and a chevron; the whole row is the button. */
const HelpRow: FC<{ title: string; text?: string; image?: string; glyph?: Glyph; disabled?: boolean; testId?: string; onClick: () => void }> = ({
    title,
    text,
    image,
    glyph,
    disabled = false,
    testId,
    onClick
}) => (
    <BaseButton className="octane-handheld-help__row" data-testid={testId} disabled={disabled} onClick={onClick}>
        <RowPicture glyph={glyph} image={image} />
        <span className="octane-handheld-help__row-text">
            <span className="octane-handheld-help__row-title">{title}</span>
            {text && <span className="octane-handheld-help__row-sub">{text}</span>}
        </span>
        <HandheldHelpChevron />
    </BaseButton>
);

/**
 * The help centre on a phone: the desktop's sections as cards of big rows (help of the guides, a bully report, the
 * self-help pages, the emergency with its way out of the room, and the player's own sanction and reports). HelpIndexView
 * keeps every handler; on its side the cards stand in two columns.
 */
export const HandheldHelpIndexView: FC<HandheldHelpIndexViewProps> = (props) => {
    const { guidesEnabled, leaveRoom, onLeaveRoom, onAskGuide, onBully, onEmergency, onFaq, onHabboWay, onSafetyBooklet, onSanctionStatus, onMyReports } =
        props;

    return (
        <NativeTextTree>
            <HandheldHelpPage className="is-index" testId="help-index">
                <div className="octane-handheld-help__index">
                    <section className="octane-handheld-help__section">
                        <h3 className="octane-handheld-help__caption">{localizeWithFallback('help.main.help.section.title', 'DO YOU NEED HELP?')}</h3>
                        <div className="octane-handheld-help__card">
                            <HelpRow
                                disabled={!guidesEnabled}
                                image={needHelpImage}
                                testId="help-ask-guide"
                                text={localizeWithFallback('help.main.help.content', 'The Habbo helpers are here to give you assistance.')}
                                title={localizeWithFallback('help.main.help.button', 'Ask for instructions')}
                                onClick={onAskGuide}
                            />
                            <HelpRow
                                image={bullyImage}
                                testId="help-bully"
                                text={localizeWithFallback('help.main2.bully.description', 'If you see others behaving badly, report it.')}
                                title={localizeWithFallback('help.main2.bully.button', 'Report a case of bullying')}
                                onClick={onBully}
                            />
                        </div>
                    </section>
                    <section className="octane-handheld-help__emergency" data-testid="help-emergency">
                        <div className="octane-handheld-help__emergency-head">
                            <span className="octane-handheld-help__emergency-title">
                                {localizeWithFallback('help.main2.emergency.title', 'This is an emergency!')}
                            </span>
                            <span className="octane-handheld-help__emergency-sub">
                                {localizeWithFallback('help.main2.emergency.subtitle', '(URGENT MATTERS ONLY)')}
                            </span>
                        </div>
                        <label className="octane-handheld-help__check is-light">
                            <Checkbox checked={leaveRoom} onCheckedChange={(checked) => onLeaveRoom(checked)} />
                            <span>{localizeWithFallback('help.main2.emergency.leave', 'I want to leave the room')}</span>
                        </label>
                        <BaseButton className="octane-handheld-help__button is-wide" data-tone="alarm" onClick={onEmergency}>
                            {localizeWithFallback('help.main2.emergency.button', 'Get help now!')}
                        </BaseButton>
                    </section>
                    <section className="octane-handheld-help__section">
                        <h3 className="octane-handheld-help__caption">{localizeWithFallback('help.main.self.section.title', 'SELF-HELP')}</h3>
                        <div className="octane-handheld-help__card">
                            <HelpRow
                                glyph="faq"
                                testId="help-faq"
                                text={localizeWithFallback('help.main.self.tips.content', 'Find answers in the FAQ.')}
                                title={localizeWithFallback('help.main.self.tips.title', 'Player support')}
                                onClick={onFaq}
                            />
                            <HelpRow
                                image={doveOn}
                                testId="help-habboway"
                                title={localizeWithFallback('help.main.self.habboway.title', 'The Habbo Way')}
                                onClick={onHabboWay}
                            />
                            <HelpRow
                                glyph="safety"
                                testId="help-safety"
                                title={localizeWithFallback('help.main.self.safetybooklet.title', 'Safety rules')}
                                onClick={onSafetyBooklet}
                            />
                        </div>
                    </section>
                    <section className="octane-handheld-help__section">
                        <h3 className="octane-handheld-help__caption">{localizeWithFallback('octane.handheld.help.mine', 'YOUR ACCOUNT')}</h3>
                        <div className="octane-handheld-help__card">
                            <HelpRow
                                glyph="sanction"
                                testId="help-sanction"
                                title={localizeWithFallback('help.main.my.sanction.status', 'My sanction status')}
                                onClick={onSanctionStatus}
                            />
                            <HelpRow
                                glyph="reports"
                                testId="help-my-reports"
                                title={localizeWithFallback('help.main.my.reports.status', 'My reports')}
                                onClick={onMyReports}
                            />
                        </div>
                    </section>
                </div>
            </HandheldHelpPage>
        </NativeTextTree>
    );
};
