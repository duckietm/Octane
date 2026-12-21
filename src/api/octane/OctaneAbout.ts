import { GetRendererVersion } from '../GetRendererVersion';
import { GetUIVersion } from '../GetUIVersion';
import { localizeWithFallback } from '../utils/localizeWithFallback';

/**
 * What the :octane / :client window and the :about / :info window show, in one place for the desktop alerts and their
 * phone cards (OctaneSystemAlertView / OctaneInfoAlertView and their Handheld twins).
 */

export const OCTANE_REPORT_ISSUES_URL = 'https://github.com/duckietm/Octane/issues';

export const OCTANE_ABOUT = {
    intro: 'Octane is the web client for Polaris Emulator.',
    about: "Octane is a fork of Nitro. We have fixed a lot ourselves, made sure the UI matches the Habbo AIR UI and kept the hotel's own features inside the official layouts.",
    team: ['DuckieTM', 'simoleo89', 'Medievalshell', 'Lorenzo', 'Remco'],
    credits: 'Thanks to Billsonnn and the Nitro team for the Nitro React and Nitro Renderer work that Octane is built on.',
    links: [
        { label: 'Discord', url: 'https://discord.gg/eG6bKFwdgV' },
        { label: 'GitHub', url: 'https://github.com/duckietm/Octane' }
    ]
} as const;

export const octaneVersions = () => ({ client: GetUIVersion(), renderer: GetRendererVersion() });

/** The :octane window's text as the default alert shows it (bold headers, links as anchors). */
/** The section headings of the about window, shared by the desktop text and the phone card. */
export const getOctaneAboutHeadings = () => ({
    about: localizeWithFallback('octane.about.heading.about', 'About'),
    team: localizeWithFallback('octane.about.heading.team', 'Team'),
    credits: localizeWithFallback('octane.about.heading.credits', 'Credits')
});

export const getOctaneAboutText = (): string => {
    const { client, renderer } = octaneVersions();
    const headings = getOctaneAboutHeadings();

    return [
        OCTANE_ABOUT.intro,
        `Client v${client} · Renderer v${renderer}`,
        '',
        `<b>${headings.about}</b>`,
        OCTANE_ABOUT.about,
        '',
        `<b>${headings.team}</b>`,
        OCTANE_ABOUT.team.join(', '),
        '',
        `<b>${headings.credits}</b>`,
        OCTANE_ABOUT.credits,
        '',
        OCTANE_ABOUT.links.map((link) => `<a href="${link.url}" target="_blank" rel="noopener noreferrer">${link.label}</a>`).join(' · ')
    ].join('\n');
};

export type OctaneInfoSectionKind = 'hotel' | 'server' | 'credits' | 'generic';

export interface OctaneInfoSection {
    title: string;
    lines: string[];
    kind: OctaneInfoSectionKind;
}

const detectKind = (title: string): OctaneInfoSectionKind => {
    const lower = title.toLowerCase();
    if (lower.includes('hotel')) return 'hotel';
    if (lower.includes('server')) return 'server';
    if (lower.includes('credit')) return 'credits';
    return 'generic';
};

/**
 * The server's :about text (AboutCommand, after its [NITRO_INFO_V1] marker): the version in the first bold line, then
 * blocks that each start with a bold title, their lines separated by \r and starting with "- ".
 */
export const parseOctaneInfo = (text: string): { version: string; sections: OctaneInfoSection[] } => {
    const version = (text.match(/<b>([^<]+)<\/b>/) || ['', ''])[1];
    const stripped = text.replace(/^<b>[^<]+<\/b>\r?\n?/, '').replace(/Report issues at:[\s\S]*$/, '');
    const sections: OctaneInfoSection[] = [];

    for (const block of stripped.split(/\r?\n+/)) {
        if (!block.trim()) continue;

        const headerMatch = block.match(/<b>([^<]+)<\/b>/);
        if (!headerMatch) continue;

        const title = headerMatch[1];
        const lines = block
            .substring(block.indexOf('</b>') + 4)
            .split(/\r/)
            .map((line) => line.trim().replace(/^-\s*/, ''))
            .filter(Boolean);

        sections.push({ title, lines, kind: detectKind(title) });
    }

    return { version, sections };
};

/** "Online Users: 12" as label and value; a line without a colon is all value. */
export const splitInfoLine = (line: string): { label: string; value: string } => {
    const index = line.indexOf(':');
    if (index === -1) return { label: '', value: line };
    return { label: line.substring(0, index).trim(), value: line.substring(index + 1).trim() };
};

export const OCTANE_INFO_SECTION_ICON: Record<OctaneInfoSectionKind, string> = {
    hotel: '🏨',
    server: '🖥️',
    credits: '⭐',
    generic: 'ℹ️'
};
