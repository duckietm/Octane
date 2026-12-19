import type { FC } from 'react';
import { localizeWithFallback, OCTANE_INFO_SECTION_ICON, type OctaneInfoSection, splitInfoLine } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { LayoutAvatarImageView } from '../../../../common/layout/LayoutAvatarImageView';

interface HandheldOctaneInfoAlertViewProps {
    title: string;
    version: string;
    sections: OctaneInfoSection[];
    avatarFigure: string;
    onReport: () => void;
    onClose: () => void;
}

/**
 * The :about / :info window on a phone (HandheldAbout.css): a centred card with the server's version on a starry band
 * beside the hotel's avatar, then one card per section (hotel and server statistics as label / value rows, credits as a
 * starred list) that scrolls, and "Report issues" / close as 44 px pills. OctaneInfoAlertView reads the server's text.
 */
export const HandheldOctaneInfoAlertView: FC<HandheldOctaneInfoAlertViewProps> = (props) => {
    const { title, version, sections, avatarFigure, onReport, onClose } = props;

    return (
        <HandheldCenterCard
            actions={
                <>
                    <BaseButton className="octane-handheld-rx__button" onClick={onClose}>
                        {localizeWithFallback('generic.close', 'Close')}
                    </BaseButton>
                    <BaseButton className="octane-handheld-rx__button is-primary" onClick={onReport}>
                        {localizeWithFallback('octane.notification_center.report_issues', '🐞 Report Issues')}
                    </BaseButton>
                </>
            }
            className="octane-handheld-about"
            testId="handheld-octane-info"
            title={title}
            onClose={onClose}
        >
            <div className="octane-handheld-about__hero">
                <div className="octane-handheld-about__avatar">
                    <LayoutAvatarImageView classNames={['octane-handheld-about__avatar-image']} direction={2} figure={avatarFigure} />
                </div>
                {version && (
                    <div className="octane-handheld-about__version">
                        <span aria-hidden="true">✦</span>
                        <span className="octane-handheld-about__version-text">{version}</span>
                        <span aria-hidden="true">✦</span>
                    </div>
                )}
            </div>
            {sections.map((section) => (
                <section key={section.title} className={`octane-handheld-about__section is-${section.kind}`}>
                    <h4 className="octane-handheld-about__section-title">
                        <span aria-hidden="true" className="octane-handheld-about__section-icon">
                            {OCTANE_INFO_SECTION_ICON[section.kind]}
                        </span>
                        {section.title}
                    </h4>
                    {section.kind === 'credits' ? (
                        <ul className="octane-handheld-about__credits">
                            {section.lines.map((line) => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    ) : (
                        <dl className="octane-handheld-about__stats">
                            {section.lines.map((line) => {
                                const { label, value } = splitInfoLine(line);

                                return (
                                    <div key={line} className="octane-handheld-about__stat">
                                        {label && <dt>{label}</dt>}
                                        <dd className={label ? undefined : 'is-wide'}>{value}</dd>
                                    </div>
                                );
                            })}
                        </dl>
                    )}
                </section>
            ))}
            <p className="octane-handheld-about__note">
                {localizeWithFallback('octane.notification_center.found_a_bug_help_us_improve', 'Found a bug? Help us improve!')}
            </p>
        </HandheldCenterCard>
    );
};
