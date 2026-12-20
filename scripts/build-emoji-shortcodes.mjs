/**
 * Builds the two emoji data files, both checked in so nothing downloads at build or run
 * time, both from the same pinned emojibase release:
 *
 *   src/api/utils/emojiShortcodes.data.json  the `:shortcode:` -> emoji map the chat uses
 *   public/emoji/data.json                   what `<emoji-picker>` reads (its `dataSource`)
 *
 * The picker's own default `dataSource` is a jsDelivr URL. A hotel serves itself, so the
 * file is served from `public/` instead and the picker never reaches the network.
 *
 * The merge is append-only: a code already in the file keeps the emoji it maps to, and
 * emojibase only contributes names the file does not have yet. That is deliberate —
 * emojibase follows the CLDR annotations and renames entries between releases, and a
 * rename must never silently change what `:facepunch:` sends in a room. To retire or
 * repoint a code, edit the file and say why in the commit.
 *
 * Run: node scripts/build-emoji-shortcodes.mjs [--check]
 *   --check  fails instead of writing, for CI; the file is expected to be up to date.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUTPUT = resolve(ROOT, 'src', 'api', 'utils', 'emojiShortcodes.data.json');
const PICKER_OUTPUT = resolve(ROOT, 'public', 'emoji', 'data.json');

// Pinned: an unpinned CDN URL would make the build non-reproducible.
const EMOJIBASE_VERSION = '1.9.0';
const EMOJIBASE_URL = `https://cdn.jsdelivr.net/npm/emoji-picker-element-data@${EMOJIBASE_VERSION}/en/emojibase/data.json`;

const readExisting = async () => {
    try {
        return JSON.parse(await readFile(OUTPUT, 'utf8'));
    } catch {
        return {};
    }
};

const main = async () => {
    const check = process.argv.includes('--check');
    const existing = await readExisting();
    const merged = { ...existing };
    const before = Object.keys(existing).length;

    const response = await fetch(EMOJIBASE_URL);

    if (!response.ok) throw new Error(`emojibase ${EMOJIBASE_VERSION}: HTTP ${response.status}`);

    const source = await response.text();
    const entries = JSON.parse(source);

    for (const entry of entries) {
        if (!entry.emoji) continue;

        for (const shortcode of entry.shortcodes ?? []) {
            const key = String(shortcode).toLowerCase();

            if (!(key in merged)) merged[key] = entry.emoji;
        }
    }

    const sorted = Object.fromEntries(Object.keys(merged).sort().map((key) => [key, merged[key]]));
    const next = `${JSON.stringify(sorted, null, 0)}\n`;
    const added = Object.keys(sorted).length - before;

    const pickerNext = `${JSON.stringify(entries)}\n`;

    if (check) {
        const current = await readFile(OUTPUT, 'utf8').catch(() => '');
        const pickerCurrent = await readFile(PICKER_OUTPUT, 'utf8').catch(() => '');

        if (current !== next || pickerCurrent !== pickerNext) {
            console.error(`emoji data is stale (${added} code(s) would be added). Run: yarn emoji:data`);
            process.exit(2);
        }

        console.log(`emoji data is up to date (${Object.keys(sorted).length} codes, ${entries.length} emoji).`);

        return;
    }

    await writeFile(OUTPUT, next);
    await mkdir(dirname(PICKER_OUTPUT), { recursive: true });
    await writeFile(PICKER_OUTPUT, pickerNext);
    console.log(`emojiShortcodes.data.json: ${Object.keys(sorted).length} codes (+${added} from emojibase ${EMOJIBASE_VERSION}).`);
    console.log(`public/emoji/data.json: ${entries.length} emoji.`);
};

await main();
