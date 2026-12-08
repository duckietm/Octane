// Measures what the browser has to download before the client can start: the chunks reachable through
// static imports from the boot entries in bundle-budget.json (index.html, and src/index.tsx, which
// bootstrap.ts always imports), plus the CSS those chunks pull in. Reads dist/.vite/manifest.json, so run it
// after a build (yarn build or vite build). Code split behind a lazy import() leaves the measured set.
//
//   node scripts/bundle-size.mjs           report only
//   node scripts/bundle-size.mjs --check   exit 1 when the gzip size of the initial JS or CSS is over budget
//
// When GITHUB_STEP_SUMMARY is set the report is also written there as Markdown.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

/**
 * The manifest keys reachable from the boot entries through static imports, entries first.
 * @param {Record<string, { file: string, imports?: string[], css?: string[] }>} manifest
 * @param {string[]} bootEntries
 */
export const collectInitialChunks = (manifest, bootEntries) => {
    const missing = bootEntries.filter((key) => !manifest[key]);

    if (missing.length) throw new Error(`bundle-size: boot entr${missing.length === 1 ? 'y' : 'ies'} not in the manifest: ${missing.join(', ')}`);

    const seen = new Set();
    const queue = [...bootEntries];

    while (queue.length) {
        const key = queue.shift();

        if (seen.has(key)) continue;

        seen.add(key);

        for (const imported of manifest[key].imports ?? []) if (manifest[imported]) queue.push(imported);
    }

    return [...seen];
};

/**
 * The JS and CSS files of the given manifest keys, each once.
 * @param {Record<string, { file: string, css?: string[] }>} manifest
 * @param {string[]} keys
 */
export const collectInitialFiles = (manifest, keys) => {
    const js = new Set();
    const css = new Set();

    for (const key of keys) {
        const chunk = manifest[key];

        if (chunk.file.endsWith('.js')) js.add(chunk.file);
        else if (chunk.file.endsWith('.css')) css.add(chunk.file);

        for (const file of chunk.css ?? []) css.add(file);
    }

    return { js: [...js], css: [...css] };
};

/**
 * The gzip budget of each kind in bytes, from the KiB values in bundle-budget.json (a kind without one is left out).
 * @param {{ js?: { gzipKiB?: number }, css?: { gzipKiB?: number } }} budgets
 */
export const budgetBytes = (budgets = {}) =>
    Object.fromEntries(['js', 'css'].filter((kind) => Number.isFinite(budgets[kind]?.gzipKiB)).map((kind) => [kind, Math.round(budgets[kind].gzipKiB * 1024)]));

/**
 * Over-budget kinds, given measured gzip totals and budgets, both in bytes.
 * @param {{ js: number, css: number }} gzipTotals
 * @param {{ js?: number, css?: number }} budgets
 */
export const findOverBudget = (gzipTotals, budgets) => ['js', 'css'].filter((kind) => Number.isFinite(budgets[kind]) && gzipTotals[kind] > budgets[kind]);

export const formatKiB = (bytes) => `${(bytes / 1024).toFixed(1)} KiB`;

const measure = (distDir, file) => {
    const bytes = readFileSync(resolve(distDir, file));

    return { file, raw: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length };
};

const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);

const run = () => {
    const root = resolve(import.meta.dirname, '..');
    const distDir = resolve(root, 'dist');
    const manifestPath = resolve(distDir, '.vite', 'manifest.json');
    const check = process.argv.includes('--check');

    if (!existsSync(manifestPath)) {
        console.error(`bundle-size: ${manifestPath} not found. Build first (yarn build).`);
        process.exit(1);
    }

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const config = JSON.parse(readFileSync(resolve(root, 'bundle-budget.json'), 'utf8'));
    const files = collectInitialFiles(manifest, collectInitialChunks(manifest, config.bootEntries));
    const rows = {
        js: files.js.map((file) => measure(distDir, file)).sort((a, b) => b.gzip - a.gzip),
        css: files.css.map((file) => measure(distDir, file)).sort((a, b) => b.gzip - a.gzip)
    };
    const totals = {
        js: { raw: sum(rows.js, 'raw'), gzip: sum(rows.js, 'gzip') },
        css: { raw: sum(rows.css, 'raw'), gzip: sum(rows.css, 'gzip') }
    };
    const budgets = budgetBytes(config.budgets);
    const over = findOverBudget({ js: totals.js.gzip, css: totals.css.gzip }, budgets);

    const lines = ['## Initial bundle', '', '| Kind | Files | Raw | Gzip | Gzip budget | Status |', '|---|---:|---:|---:|---:|---|'];

    for (const kind of ['js', 'css']) {
        const budget = budgets[kind];
        const status = !Number.isFinite(budget) ? 'no budget' : over.includes(kind) ? `over by ${formatKiB(totals[kind].gzip - budget)}` : `${formatKiB(budget - totals[kind].gzip)} left`;

        lines.push(`| ${kind.toUpperCase()} | ${rows[kind].length} | ${formatKiB(totals[kind].raw)} | ${formatKiB(totals[kind].gzip)} | ${Number.isFinite(budget) ? formatKiB(budget) : '-'} | ${status} |`);
    }

    lines.push('', '<details><summary>Initial files</summary>', '', '| File | Raw | Gzip |', '|---|---:|---:|');

    for (const row of [...rows.js, ...rows.css]) lines.push(`| \`${row.file}\` | ${formatKiB(row.raw)} | ${formatKiB(row.gzip)} |`);

    lines.push('', '</details>', '');

    const report = lines.join('\n');

    console.log(report);

    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);

    if (check && over.length) {
        console.error(
            `bundle-size: initial ${over.map((kind) => kind.toUpperCase()).join(' and ')} over budget. ` +
                'Move code behind a lazy import(), or raise the budget in bundle-budget.json if the growth is intended.'
        );
        process.exit(1);
    }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
