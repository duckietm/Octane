#!/usr/bin/env node
/**
 * Native-control gate.
 *
 * Every control in this client goes through a `src/common/` wrapper (BaseButton, Checkbox, Radio,
 * Select, NumberInput, Slider, SuggestInput, ToggleButton, Hint). A file written without them, or
 * one restored from an older copy, brings the native element back, and nothing else in CI notices:
 * the type check and the tests both pass on a `<select>`. What the user loses is the skin, the
 * keyboard behaviour and the ARIA the wrappers carry.
 *
 * This reads every `.tsx` under `src/` and reports:
 *
 *   select     a native <select>
 *   button     a native <button>
 *   checkbox   an <input> of type checkbox, radio, range or number
 *   datalist   a native <datalist>
 *   role       an element with role="button" that is not a BaseButton (a div standing in for one)
 *   title      a title attribute on a BaseButton or ToggleButton (use Hint and an aria-label)
 *
 * Comments and test files are not read. A deliberate exception lives in `native-allow.json` with
 * its reason; an entry that matches nothing is reported too, so the list cannot go stale.
 *
 *   node scripts/native-check.mjs [--json] [--allow <file>] [--src <dir>]
 *
 * Exit codes: 0 nothing found | 1 usage or environment | 2 a native control, or a stale exception
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** Blanks comments out but keeps every offset and line break, so a match still points at its line. */
export const withoutComments = (text) =>
    text.replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/[^\n]*/g, (match, lead) =>
        (lead === undefined ? match : lead + match.slice(lead.length)).replace(/[^\n]/g, ' ')
    );

/** The text of the tag that opens at `start`, braces and quotes respected so an expression cannot end it early. */
export const tagAt = (text, start) => {
    let depth = 0;
    let quote = null;

    for (let index = start; index < text.length; index++) {
        const char = text[index];

        if (quote) {
            if (char === quote) quote = null;
        } else if (char === '"' || char === "'" || char === '`') {
            quote = char;
        } else if (char === '{') {
            depth++;
        } else if (char === '}') {
            depth--;
        } else if (char === '>' && depth === 0 && text[index - 1] !== '=') {
            return text.slice(start, index + 1);
        }
    }

    return text.slice(start);
};

const hasAttribute = (tag, name) => new RegExp(`\\s${name}=`).test(tag.replace(/\{[^{}]*(\{[^{}]*\}[^{}]*)*\}/g, '{}'));

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** Every native control one file's source holds, as `{ kind, line, detail }`. */
export const findInSource = (source) => {
    const text = withoutComments(source.replace(/\r\n/g, '\n'));
    const found = [];
    const report = (kind, index, detail) => found.push({ kind, line: lineOf(text, index), detail });

    for (const match of text.matchAll(/<select\b/g)) report('select', match.index, '<select>');
    for (const match of text.matchAll(/<button\b/g)) report('button', match.index, '<button>');
    for (const match of text.matchAll(/<datalist\b/g)) report('datalist', match.index, '<datalist>');

    for (const match of text.matchAll(/<input\b/g)) {
        const type = /\stype=["{'`]*\s*(checkbox|radio|range|number)\b/.exec(tagAt(text, match.index));

        if (type) report('checkbox', match.index, `<input type="${type[1]}">`);
    }

    for (const match of text.matchAll(/<(?!BaseButton\b|ToggleButton\b)[A-Za-z][\w.]*/g)) {
        if (/\srole=["']button["']/.test(tagAt(text, match.index))) report('role', match.index, `${match[0]} role="button">`);
    }

    for (const match of text.matchAll(/<(BaseButton|ToggleButton)\b/g)) {
        if (hasAttribute(tagAt(text, match.index), 'title')) report('title', match.index, `${match[1]} with title`);
    }

    return found.sort((a, b) => a.line - b.line);
};

/** Splits what was found into what the allow list covers and the entries of that list nothing matched. */
export const applyAllowList = (found, allow) => {
    const used = new Set();

    const covered = (entry) => {
        const index = allow.findIndex(
            (rule) => rule.file === entry.file && rule.kind === entry.kind && (rule.contains === undefined || entry.detail.includes(rule.contains))
        );

        if (index >= 0) used.add(index);

        return index >= 0;
    };

    return { remaining: found.filter((entry) => !covered(entry)), stale: allow.filter((_, index) => !used.has(index)) };
};

/** Every `.tsx` under `dir` that is not a test, as paths relative to `root`. */
export const sourceFiles = (dir, root) => {
    const files = [];

    for (const name of readdirSync(dir).sort()) {
        const path = join(dir, name);

        if (statSync(path).isDirectory()) files.push(...sourceFiles(path, root));
        else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) files.push(relative(root, path).replace(/\\/g, '/'));
    }

    return files;
};

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, '/')}`).href) {
    const args = process.argv.slice(2);
    const option = (name, fallback) => {
        const index = args.indexOf(name);

        return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
    };

    const root = join(here, '..');
    const srcDir = option('--src', join(root, 'src'));
    const allowPath = option('--allow', join(here, 'native-allow.json'));
    let allow = [];

    try {
        allow = JSON.parse(readFileSync(allowPath, 'utf8')).allow ?? [];
    } catch (error) {
        if (error.code !== 'ENOENT') {
            console.error(`native-check: cannot read ${allowPath}: ${error.message}`);
            process.exit(1);
        }
    }

    const files = sourceFiles(srcDir, root);
    const found = [];

    for (const file of files) {
        for (const entry of findInSource(readFileSync(join(root, file), 'utf8'))) found.push({ ...entry, file });
    }

    const { remaining, stale } = applyAllowList(
        found.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1)),
        allow
    );

    if (args.includes('--json')) {
        console.log(JSON.stringify({ checked: files.length, found: remaining, stale }, null, 2));
    } else {
        console.log(`\nnative-check: ${files.length} files read`);

        let lastFile = '';

        for (const entry of remaining) {
            if (entry.file !== lastFile) {
                console.log(`\n  ${entry.file}`);
                lastFile = entry.file;
            }

            console.log(`    ${String(entry.line).padStart(5)}  ${entry.kind.padEnd(8)}  ${entry.detail}`);
        }

        for (const rule of stale) console.log(`\n  STALE exception, it matches nothing: ${rule.file} (${rule.kind}) - ${rule.reason ?? ''}`);

        console.log(
            `\n${remaining.length} native control(s)${remaining.length ? ' - use the src/common wrapper' : ''}, ` +
                `${allow.length - stale.length} allowed on purpose${stale.length ? `, ${stale.length} stale` : ''}`
        );
    }

    process.exit(remaining.length || stale.length ? 2 : 0);
}
