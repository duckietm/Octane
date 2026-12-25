import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '../..');

// HtmlContent is the one component that hands a string to the DOM as HTML, and it sanitizes by policy before it does.
// NativeTextTree only reads the prop, to leave such an element alone.
const OWNERS = ['common/HtmlContent.tsx', 'common/native-text/NativeTextTree.tsx'];

// Texts from the external files and values from the server reach these views as HTML: each one takes the strict policy.
const STRICT_SITES = [
    'components/hc-center/HcCenterView.tsx',
    'components/guide-tool/views/GuideToolMenuView.tsx',
    'components/quests/QuestEntryView.tsx',
    'components/wired/views/extras/WiredPlaceholderPreview.tsx'
];

const sources = () =>
    (readdirSync(SRC, { recursive: true }) as string[])
        .map((path) => path.replaceAll('\\', '/'))
        .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path));

describe('raw HTML sites', () => {
    it('only HtmlContent sets inner HTML', () => {
        const writers = sources().filter((path) => /dangerouslySetInnerHTML/.test(readFileSync(join(SRC, path), 'utf8')));

        expect(writers.sort()).toEqual([...OWNERS].sort());
    });

    it.each(STRICT_SITES)('%s renders every HTML through the strict policy', (path) => {
        const source = readFileSync(join(SRC, path), 'utf8');
        const sites = source.split('<HtmlContent').slice(1);

        expect(sites.length).toBeGreaterThan(0);
        for (const site of sites) expect(site.slice(0, site.indexOf('/>'))).toMatch(/policy="text"/);
    });
});
