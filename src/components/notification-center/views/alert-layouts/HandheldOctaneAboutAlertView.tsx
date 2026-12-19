import type { FC } from 'react';
import { getOctaneAboutHeadings, OCTANE_ABOUT } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';

interface HandheldOctaneAboutAlertViewProps {
    title: string;
    clientVersion: string;
    rendererVersion: string;
    onLink: (url: string) => void;
    onClose: () => void;
}

/**
 * The :octane / :client window on a phone (HandheldAbout.css): a centred card with the client and renderer versions as
 * chips under the intro, About / Team (a chip per name) / Credits as cards, and Discord, GitHub and close as 44 px pills
 * instead of the desktop alert's small links. The texts are OCTANE_ABOUT's, the same the desktop alert shows.
 */
export const HandheldOctaneAboutAlertView: FC<HandheldOctaneAboutAlertViewProps> = (props) => {
    const { title, clientVersion, rendererVersion, onLink, onClose } = props;
    const headings = getOctaneAboutHeadings();

    return (
        <HandheldCenterCard
            actions={
                <>
                    {OCTANE_ABOUT.links.map((link) => (
                        <BaseButton key={link.url} className="octane-handheld-rx__button is-primary" onClick={() => onLink(link.url)}>
                            {link.label}
                        </BaseButton>
                    ))}
                </>
            }
            className="octane-handheld-about"
            testId="handheld-octane-about"
            title={title}
            onClose={onClose}
        >
            <div className="octane-handheld-about__hero is-client">
                <p className="octane-handheld-about__intro">{OCTANE_ABOUT.intro}</p>
                <div className="octane-handheld-about__chips">
                    <span className="octane-handheld-about__chip">Client v{clientVersion}</span>
                    <span className="octane-handheld-about__chip">Renderer v{rendererVersion}</span>
                </div>
            </div>
            <section className="octane-handheld-about__section">
                <h4 className="octane-handheld-about__section-title">{headings.about}</h4>
                <p className="octane-handheld-about__text">{OCTANE_ABOUT.about}</p>
            </section>
            <section className="octane-handheld-about__section">
                <h4 className="octane-handheld-about__section-title">{headings.team}</h4>
                <ul className="octane-handheld-about__team">
                    {OCTANE_ABOUT.team.map((name) => (
                        <li key={name} className="octane-handheld-about__chip is-name">
                            {name}
                        </li>
                    ))}
                </ul>
            </section>
            <section className="octane-handheld-about__section">
                <h4 className="octane-handheld-about__section-title">{headings.credits}</h4>
                <p className="octane-handheld-about__text">{OCTANE_ABOUT.credits}</p>
            </section>
        </HandheldCenterCard>
    );
};
