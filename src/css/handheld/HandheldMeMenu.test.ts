import { describe, expect, it } from 'vitest';
import { readStylesheet } from '../../test-utils/readStylesheet';

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const selectorsOf = (css: string): string[] =>
    [...strip(css).matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((match) => match[1].split(/,(?![^()]*\))/)).map((selector) => selector.trim());

const frames = strip(readStylesheet('src/css/handheld/HandheldFrames.css'));
const windows = strip(readStylesheet('src/css/handheld/HandheldWindows.css'));
const progress = strip(readStylesheet('src/css/handheld/HandheldProgress.css'));
const settings = strip(readStylesheet('src/css/handheld/HandheldSettings.css'));
const badges = strip(readStylesheet('src/css/handheld/HandheldBadgeCreator.css'));
const talent = strip(readStylesheet('src/css/handheld/HandheldTalent.css'));
const leftovers = strip(readStylesheet('src/css/handheld/HandheldLeftovers.css'));

/** The windows behind the toolbar's Me menu, as a phone shows them. */
describe('phone layout of the Me menu windows', () => {
    it.each([
        'HandheldFrames.css',
        'HandheldWindows.css',
        'HandheldProgress.css',
        'HandheldSettings.css',
        'HandheldBadgeCreator.css',
        'HandheldTalent.css',
        'HandheldLeftovers.css'
    ])('%s only styles the phone layout', (sheet) => {
        const selectors = selectorsOf(readStylesheet(`src/css/handheld/${sheet}`));

        expect(selectors.length).toBeGreaterThan(5);
        expect(selectors.filter((selector) => !selector.startsWith(':root[data-handheld'))).toEqual([]);
    });

    it('loads the new sheets after the frame they sit in', () => {
        const imports = [...readStylesheet('src/index.tsx').matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        for (const sheet of ['HandheldSettings.css', 'HandheldBadgeCreator.css', 'HandheldTalent.css']) {
            expect(imports.indexOf(`./css/handheld/${sheet}`)).toBeGreaterThan(imports.indexOf('./css/handheld/HandheldSheet.css'));
        }

        expect(imports.indexOf('./css/handheld/HandheldSettings.css')).toBeGreaterThan(imports.indexOf('./css/user-settings/UserSettingsView.css'));
    });

    it('draws the settings rows thumb-sized and their fields at 16 px', () => {
        expect(settings).toMatch(/\.octane-handheld-settings \.air-settings-button \{[^}]*min-height: 48px/);
        expect(settings).toMatch(/:is\(\.air-settings-check-row, \.air-settings-select-row\) \{[^}]*min-height: 48px/);
        expect(settings).toMatch(/:is\(\.air-settings-checkbox, \.air-settings-radio\) \{[^}]*width: 24px !important/);
        expect(settings).toMatch(/\.air-settings-select-row \.octane-select-trigger \{[^}]*height: 40px/);
        expect(settings).toMatch(/\.air-settings-wordfilter__add input \{[^}]*font: 400 var\(--hh-size-field\)/);
        // The volume slider is a bar with a knob a thumb can hold, and the browser leaves the finger to it.
        expect(settings).toMatch(/\.air-settings-volume-row__thumb \{[^}]*width: 32px/);
        expect(settings).toMatch(/\.air-settings-volume-row__control-area \{[^}]*touch-action: none/);
    });

    it('gives the badge canvas to the finger and sizes it with the screen', () => {
        expect(badges).toMatch(/\.badge-creator-canvas \{[^}]*width: 100% !important;[^}]*aspect-ratio: 1;[^}]*touch-action: none/);
        expect(badges).toMatch(/\.badge-creator-canvas \{[^}]*background-size: 2\.5% 2\.5% !important/);
        expect(badges).toMatch(/\.badge-creator-palette \{[^}]*grid-template-columns: repeat\(8, minmax\(0, 1fr\)\) !important/);
        expect(badges).toMatch(/\.badge-creator-swatch \{[^}]*min-height: 36px/);
        expect(badges).toMatch(/input\.form-control \{[^}]*font: 400 var\(--hh-size-field\)/);
    });

    it('lists the talent levels and tasks as finger-sized rows', () => {
        expect(talent).toMatch(/\.octane-handheld-talent__level \{[^}]*min-height: 56px/);
        expect(talent).toMatch(/\.octane-handheld-talent__task \{[^}]*min-height: 64px/);
        expect(talent).toMatch(/:root\[data-handheld='landscape'\] \.octane-handheld-talent__list \{[^}]*flex: 0 0 42%/);
    });

    it('keeps the fixed frames whole instead of squeezing them to the screen', () => {
        expect(frames).toMatch(/\.draggable-window > :is\(\.octane-collectibles-hub, \.octane-collectibles-reward-box\) \{[^}]*max-width: none !important/);
        expect(frames).toMatch(/\.draggable-window > \.octane-forum \{[^}]*max-width: none !important/);
        expect(frames).toMatch(/\.draggable-window > \.octane-talent-levelup \{[^}]*width: 430px !important/);
        // The guide tool is a phone sheet now (HandheldLeftovers.css): no scaled-frame rules are left for it.
        expect(frames).not.toContain('.octane-guide-tool');
    });

    it('keeps the fields of scaled windows at 16 px on screen', () => {
        expect(frames).toMatch(
            /\.octane-forum :is\(input, textarea\)\.octane-group-native__input \{[^}]*font-size: calc\(16px \/ var\(--octane-handheld-scale, 1\)\) !important/
        );
        // The account, translation and Discord windows are phone sheets now, with their own 16 px fields.
        expect(windows).not.toMatch(/user-account-settings|translation-settings-window|discord-settings-window/);
        expect(leftovers).toMatch(/:is\(\.octane-handheld-page__input, \.octane-handheld-page__textarea\) \{[^}]*font-size: var\(--hh-size-field\)/);
    });

    it('sizes the shared Button by its height, which its own important utilities leave alone', () => {
        expect(progress).toMatch(/\.octane-quest-accept \{[^}]*height: 40px/);
        // The quests list and the daily tasks are phone sheets now; only the seasonal calendar's quest entry keeps these rules.
        expect(progress).not.toMatch(/octane-daily-task|octane-quests-hc-info|octane-quests-list/);
        expect(leftovers).toMatch(/\.octane-handheld-page__button \{[^}]*height: var\(--hh-touch\)/);
    });
});

describe('phone windows of the Me menu', () => {
    const PAN = 'handheldScale={HANDHELD_PAN_ONLY_SCALE}';
    const ENLARGE = 'handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}';

    it.each([
        ['src/components/guide-tool/GuideToolView.tsx', [PAN, ENLARGE, '<DraggableWindow', 'handheldSheet', 'HandheldSheetFrame']],
        ['src/components/quests/QuestsView.tsx', ['<HandheldQuestsView']],
        ['src/components/quests/DailyTasksView.tsx', ['<HandheldDailyTasksView']],
        ['src/components/guide-tool/views/GuideToolReportView.tsx', [PAN, ENLARGE]],
        ['src/components/user-settings/UserAccountSettingsView.tsx', [PAN, '<HandheldUserAccountSettingsView']],
        ['src/components/translation/TranslationSettingsView.tsx', [PAN, '<HandheldTranslationSettingsView']],
        ['src/components/discord/DiscordSettingsView.tsx', [PAN, '<HandheldDiscordSettingsView']],
        ['src/components/user-settings/UserSettingsView.tsx', ['<DraggableWindow handheldSheet uniqueKey="user-settings">', 'HandheldSheetFrame']],
        ['src/components/badge-creator/BadgeCreatorView.tsx', ['<DraggableWindow handheldSheet uniqueKey="badge-creator">', 'onTouchStart={handleTouchStart}']],
        ['src/components/talent/TalentTrackView.tsx', ['if (isHandheld) return <HandheldTalentTrackView']],
        ['src/layout/OctaneCard.tsx', ['className="octane-card-close-hit"']]
    ])('%s fits the phone', (path, parts) => {
        const source = readStylesheet(path);

        for (const part of parts) expect(source).toContain(part);
    });
});
