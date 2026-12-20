#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { platform } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { stdin as input, stdout as output } from 'node:process';
import * as readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { splitConfiguration } from './scripts/config-split.mjs';
import { DEFAULT_JSON_MODE, normalizeJsonModeAnswer, VALID_JSON_MODES } from './scripts/json-mode.mjs';
import {
    buildIniSnippet,
    cleanPathAnswer,
    isPlaceholderHost,
    normalizeSecureAnswer,
    patchClientMode,
    patchIniValues,
    probeBootstrap,
    resolveIniValues,
    SECURE_MODES
} from './scripts/secure-setup.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DEFAULT_RENDERER_REPO_URL = 'https://github.com/duckietm/Octane-Renderer.git';
// Sibling folder names the client's vite.config / tsconfig already know how to resolve.
// Auto-detection walks these in order; a fresh clone defaults to the first one.
const RENDERER_DIR_CANDIDATES = ['Octane-Renderer', 'renderer'];
const DEFAULT_RENDERER_DIR_NAME = RENDERER_DIR_CANDIDATES[0];
// Resolved in main() from --renderer-repo / --renderer-dir / OCTANE_RENDERER_DIR / auto-detection.
let RENDERER_REPO_URL = DEFAULT_RENDERER_REPO_URL;
let RENDERER_DIR = resolve(ROOT, '..', DEFAULT_RENDERER_DIR_NAME);
const CONFIG_DIR = join(ROOT, 'public', 'configuration');
const OCTANE_BUILD_FILE = join(ROOT, '.octane-build.json');
const IS_WINDOWS = platform() === 'win32';
const MIN_NODE_MAJOR = 18;

const KEY_SPECS = {
    'socket.url': { type: 'url', schemes: ['ws:', 'wss:'], flag: 'socket-url' },
    'api.url': { type: 'url', schemes: ['http:', 'https:'], flag: 'api-url' },
    'asset.url': { type: 'url', schemes: ['http:', 'https:'], flag: 'asset-url' },
    'image.library.url': { type: 'url', schemes: ['http:', 'https:'], flag: 'image-library-url' },
    'camera.url': { type: 'url', schemes: ['http:', 'https:'], flag: 'camera-url' },
    'thumbnails.url': { type: 'url', schemes: ['http:', 'https:'], flag: 'thumbnails-url' },
    'url.prefix': { type: 'pathOrUrl', schemes: ['http:', 'https:'], flag: 'url-prefix' },
    'habbopages.url': { type: 'pathOrUrl', schemes: ['http:', 'https:'], flag: 'habbopages-url' },
    apiBaseUrl: { type: 'url', schemes: ['http:', 'https:'], flag: 'api-base-url' },
    plainConfigBaseUrl: { type: 'url', schemes: ['http:', 'https:'], flag: 'plain-config-base-url' },
    plainGamedataBaseUrl: { type: 'url', schemes: ['http:', 'https:'], flag: 'plain-gamedata-base-url' }
};

const FLAG_TO_KEY = Object.fromEntries(Object.entries(KEY_SPECS).map(([key, spec]) => [spec.flag, key]));

// config.jsonc lists the configuration files; each URL below lives in the file named here.
const CONFIG_FILES = [
    { example: 'config.example.jsonc', target: 'config.jsonc', keys: [] },
    {
        example: 'config.example/server.jsonc',
        target: 'config/server.jsonc',
        keys: ['socket.url', 'api.url', 'url.prefix', 'asset.url', 'image.library.url', 'thumbnails.url', 'habbopages.url']
    },
    { example: 'config.example/features.jsonc', target: 'config/features.jsonc', keys: ['camera.url'] },
    {
        example: 'client-mode.example.json',
        target: 'client-mode.json',
        keys: ['apiBaseUrl', 'plainConfigBaseUrl', 'plainGamedataBaseUrl']
    }
];

const STEPS = [
    'Check prerequisites',
    'Resolve / clone renderer',
    'Setup renderer (yarn install + yarn link)',
    'Setup client (yarn install + yarn link)',
    'Copy config files',
    'Choose JSON parsing mode',
    'Configure URLs',
    'Configure secure mode',
    'Build (yarn build)',
    'Summary'
];

let currentStep = 0;
let activeReadline = null;
const summary = {
    rendererCloned: false,
    rendererSkipped: false,
    configsCreated: [],
    configsKept: [],
    configsPatched: [],
    jsonMode: null,
    jsonModeSource: null,
    secure: null,
    buildRan: false,
    buildSkipped: false
};

const useColor = !process.env.NO_COLOR && process.stdout.isTTY;
const c = {
    reset: useColor ? '\x1b[0m' : '',
    bold: useColor ? '\x1b[1m' : '',
    dim: useColor ? '\x1b[2m' : '',
    red: useColor ? '\x1b[31m' : '',
    green: useColor ? '\x1b[32m' : '',
    yellow: useColor ? '\x1b[33m' : '',
    cyan: useColor ? '\x1b[36m' : ''
};

function info(msg) {
    console.log(c.cyan + '[i]' + c.reset + ' ' + msg);
}
function ok(msg) {
    console.log(c.green + '[+]' + c.reset + ' ' + msg);
}
function warn(msg) {
    console.log(c.yellow + '[!]' + c.reset + ' ' + msg);
}
function err(msg) {
    console.error(c.red + '[x]' + c.reset + ' ' + msg);
}

function step(label) {
    currentStep += 1;
    const sep = '----------------------------------------------------------------';
    console.log('');
    console.log(c.dim + sep + c.reset);
    console.log(c.bold + '[' + currentStep + '/' + STEPS.length + '] ' + label + c.reset);
    console.log(c.dim + sep + c.reset);
}

function runShell(cmdString, cwd) {
    return new Promise((resolveFn, rejectFn) => {
        const child = spawn(cmdString, { shell: true, cwd, stdio: 'inherit' });
        child.on('error', (e) => rejectFn(new Error("'" + cmdString + "' (cwd: " + cwd + ') failed to start: ' + e.message)));
        child.on('exit', (code) => {
            if (code === 0) resolveFn();
            else rejectFn(new Error("'" + cmdString + "' (cwd: " + cwd + ') exited with code ' + code));
        });
    });
}

function runCapture(cmdString) {
    return new Promise((resolveFn, rejectFn) => {
        const child = spawn(cmdString, { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d) => {
            stdout += d.toString();
        });
        child.stderr.on('data', (d) => {
            stderr += d.toString();
        });
        child.on('error', (e) => rejectFn(new Error("'" + cmdString + "' failed to start: " + e.message)));
        child.on('exit', (code) => {
            if (code === 0) resolveFn(stdout.trim());
            else rejectFn(new Error("'" + cmdString + "' exited with code " + code + (stderr ? ': ' + stderr.trim() : '')));
        });
    });
}

function validateValue(value, spec) {
    if (value === '' || value === undefined || value === null) {
        if (spec.type === 'pathOrUrl') return { valid: true };
        return { valid: false, error: 'value cannot be empty' };
    }
    if (spec.type === 'pathOrUrl' && value.startsWith('/')) {
        return { valid: true };
    }
    let parsed;
    try {
        parsed = new URL(value);
    } catch {
        return { valid: false, error: 'not a valid URL' };
    }
    if (spec.schemes.length > 0 && !spec.schemes.includes(parsed.protocol)) {
        const allowed = spec.schemes.map((s) => s.replace(':', '')).join(', ');
        return { valid: false, error: 'scheme must be one of: ' + allowed };
    }
    return { valid: true };
}

function parseArgs() {
    const opts = {
        interactive: true,
        skipBuild: false,
        skipClone: false,
        skipLink: false,
        help: false,
        jsonMode: null,
        rendererDir: null,
        rendererRepo: null,
        secure: null,
        secureApi: null,
        emulatorConfig: null,
        urlOverrides: {}
    };
    const builtinFlags = new Set(['--non-interactive', '--skip-prompts', '--skip-build', '--skip-clone', '--skip-link', '--help', '-h']);
    for (const arg of process.argv.slice(2)) {
        if (builtinFlags.has(arg)) {
            switch (arg) {
                case '--non-interactive':
                case '--skip-prompts':
                    opts.interactive = false;
                    break;
                case '--skip-build':
                    opts.skipBuild = true;
                    break;
                case '--skip-clone':
                    opts.skipClone = true;
                    break;
                case '--skip-link':
                    opts.skipLink = true;
                    break;
                case '--help':
                case '-h':
                    opts.help = true;
                    break;
            }
            continue;
        }
        const eq = arg.indexOf('=');
        if (arg.startsWith('--') && eq > 2) {
            const flagName = arg.slice(2, eq);
            const value = arg.slice(eq + 1);
            if (flagName === 'json-mode') {
                if (!VALID_JSON_MODES.includes(value)) {
                    warn('Invalid --json-mode=' + value + ' (expected: ' + VALID_JSON_MODES.join(', ') + '), ignored');
                    continue;
                }
                opts.jsonMode = value;
                continue;
            }
            if (flagName === 'renderer-dir') {
                if (value.length === 0) {
                    warn('Empty --renderer-dir ignored');
                    continue;
                }
                opts.rendererDir = value;
                continue;
            }
            if (flagName === 'renderer-repo') {
                if (value.length === 0) {
                    warn('Empty --renderer-repo ignored');
                    continue;
                }
                opts.rendererRepo = value;
                continue;
            }
            if (flagName === 'secure' || flagName === 'secure-api') {
                if (!SECURE_MODES.includes(value)) {
                    warn('Invalid --' + flagName + '=' + value + ' (expected: ' + SECURE_MODES.join(', ') + '), ignored');
                    continue;
                }
                if (flagName === 'secure') opts.secure = value;
                else opts.secureApi = value;
                continue;
            }
            if (flagName === 'emulator-config') {
                if (value.length === 0) {
                    warn('Empty --emulator-config ignored');
                    continue;
                }
                opts.emulatorConfig = value;
                continue;
            }
            const key = FLAG_TO_KEY[flagName];
            if (key) {
                opts.urlOverrides[key] = value;
                continue;
            }
        }
        warn('Unknown flag: ' + arg + ' (ignored)');
    }
    return opts;
}

function printUsage() {
    const flagList = Object.entries(KEY_SPECS)
        .map(([key, spec]) => '  --' + spec.flag + '=<value>' + ' '.repeat(Math.max(1, 32 - spec.flag.length)) + 'Set ' + key)
        .join('\n');
    console.log(
        [
            'Octane cross-platform installer',
            '',
            'Usage: node install.mjs [flags]',
            '',
            'Workflow flags:',
            '  --non-interactive, --skip-prompts   Keep default URLs unless overridden by --<key>=<value>',
            '  --json-mode=<jsonc|legacy|auto>     Choose the JSON parsing mode without prompting',
            '  --renderer-dir=<path>               Renderer folder (absolute, or relative to the parent dir).',
            '                                      Default: auto-detect ' +
                RENDERER_DIR_CANDIDATES.join(' / ') +
                ', else "' +
                DEFAULT_RENDERER_DIR_NAME +
                '". Env: OCTANE_RENDERER_DIR',
            '  --renderer-repo=<url>               Git URL to clone the renderer from (default: duckietm/Octane-Renderer)',
            '  --secure=<on|off>                   Encrypted config/gamedata (/nitro-sec/file) and /api. Without the flag the step',
            '                                      asks, and --non-interactive leaves the current state untouched',
            '  --secure-api=<on|off>               Encrypt /api calls on their own (default: follows --secure)',
            '  --emulator-config=<path>            Emulator config.ini to patch (a backup is written first).',
            '                                      Without it the values are printed to paste into config.ini',
            '  --skip-build                        Skip the final yarn build',
            '  --skip-clone                        Skip cloning the renderer',
            '  --skip-link                         Skip yarn link calls (useful when re-running)',
            '  --help, -h                          Show this help and exit',
            '',
            'URL override flags (override interactive prompts; combine with --non-interactive for fully automated runs):',
            flagList,
            '',
            'Steps performed:',
            '  1. Check Node >= ' + MIN_NODE_MAJOR + ', yarn, git',
            '  2. Resolve the renderer dir (--renderer-dir / OCTANE_RENDERER_DIR / interactive prompt / auto-detect ' +
                RENDERER_DIR_CANDIDATES.join(' or ') +
                '), cloning to ../' +
                DEFAULT_RENDERER_DIR_NAME +
                ' if absent',
            '  3. yarn install + yarn link in the renderer',
            '  4. yarn install + yarn link "@octane/renderer" in this project',
            '  5. Copy the configuration examples to their real names (keeps existing files)',
            '  6. Choose JSON parsing mode (jsonc recommended) -> writes .octane-build.json',
            '  7. Prompt for URLs and patch the JSON config files',
            '  8. Secure mode: patch client-mode.json, generate the emulator master key, check /nitro-sec/bootstrap',
            '  9. yarn build (honours the JSON mode chosen at step 6)',
            ''
        ].join('\n')
    );
}

async function checkPrereqs() {
    const nodeVer = process.versions.node;
    const major = parseInt(nodeVer.split('.')[0], 10);
    if (Number.isNaN(major) || major < MIN_NODE_MAJOR) {
        throw new Error('Node >= ' + MIN_NODE_MAJOR + ' required (you have v' + nodeVer + '). Install from https://nodejs.org/');
    }
    ok('Node v' + nodeVer);

    try {
        const v = await runCapture('yarn --version');
        ok('yarn ' + v);
    } catch {
        const hint = IS_WINDOWS ? 'npm i -g yarn' : 'sudo npm i -g yarn';
        throw new Error('yarn not found on PATH. Install with: ' + hint);
    }

    try {
        const v = await runCapture('git --version');
        ok(v);
    } catch {
        const hint = IS_WINDOWS ? 'winget install Git.Git' : 'sudo apt-get install git  (or your distro equivalent)';
        throw new Error('git not found on PATH. Install with: ' + hint);
    }
}

// Resolve which sibling folder is the renderer SDK, honouring (in priority order):
//   1. --renderer-dir=<path>      2. OCTANE_RENDERER_DIR env   (both skip the prompt)
//   3. interactive prompt — the operator chooses (default = a detected folder, else ./octane-renderer)
//   4. --non-interactive: first existing folder among RENDERER_DIR_CANDIDATES, else ./octane-renderer
// A chosen/explicit path may be absolute or relative to the parent of the client.
async function resolveRendererDir(opts) {
    const parent = resolve(ROOT, '..');
    const toAbs = (p) => (isAbsolute(p) ? resolve(p) : resolve(parent, p));

    if (opts.rendererDir) {
        const dir = toAbs(opts.rendererDir);
        info('Renderer dir from --renderer-dir: ' + dir);
        return dir;
    }
    // NITRO_RENDERER_DIR is the legacy env name, kept for existing setups
    const rendererDirEnv = process.env.OCTANE_RENDERER_DIR ?? process.env.NITRO_RENDERER_DIR;
    if (rendererDirEnv) {
        const dir = toAbs(rendererDirEnv);
        info('Renderer dir from OCTANE_RENDERER_DIR: ' + dir);
        return dir;
    }

    let detected = null;
    for (const name of RENDERER_DIR_CANDIDATES) {
        const candidate = resolve(parent, name);
        if (existsSync(candidate)) {
            detected = candidate;
            break;
        }
    }
    const suggested = detected || resolve(parent, DEFAULT_RENDERER_DIR_NAME);

    if (!opts.interactive) {
        info(detected ? 'Using detected renderer: ' + detected : 'Renderer will be cloned to: ' + suggested);
        return suggested;
    }

    if (detected) info('Found an existing renderer at ' + detected + ' (press Enter to reuse it).');
    info('Choose where the renderer SDK lives — a folder name (relative to ' + parent + ') or an absolute path.');
    const rl = readline.createInterface({ input, output });
    activeReadline = rl;
    try {
        const answer = (await rl.question('  Renderer folder [' + suggested + ']: ')).trim();
        return answer.length === 0 ? suggested : toAbs(answer);
    } finally {
        activeReadline = null;
        rl.close();
    }
}

async function cloneRenderer(opts) {
    RENDERER_DIR = await resolveRendererDir(opts);
    ok('Renderer dir: ' + RENDERER_DIR);
    if (!RENDERER_DIR_CANDIDATES.includes(basename(RENDERER_DIR))) {
        warn(
            'Custom renderer folder "' +
                basename(RENDERER_DIR) +
                '": vite.config resolves it via path alias, but ui/tsconfig.json only lists [' +
                RENDERER_DIR_CANDIDATES.join(', ') +
                ']. Add this path under "paths" there so tsc/IDE type-resolution works.'
        );
    }
    if (opts.skipClone) {
        info('--skip-clone: not cloning the renderer');
        summary.rendererSkipped = true;
        return;
    }
    if (existsSync(RENDERER_DIR)) {
        warn('Renderer already present at ' + RENDERER_DIR + ' - skipping clone (yarn install/link will still run).');
        summary.rendererSkipped = true;
        return;
    }
    await runShell('git clone ' + RENDERER_REPO_URL + ' "' + RENDERER_DIR + '"', dirname(RENDERER_DIR));
    summary.rendererCloned = true;
    ok('Cloned renderer to ' + RENDERER_DIR);
}

async function setupRenderer(opts) {
    if (!existsSync(RENDERER_DIR)) {
        throw new Error('Renderer directory not found: ' + RENDERER_DIR + '. Re-run without --skip-clone or clone it manually.');
    }
    await runShell('yarn install', RENDERER_DIR);
    if (opts.skipLink) {
        info('--skip-link: skipping yarn link in renderer');
        return;
    }
    try {
        await runShell('yarn link', RENDERER_DIR);
    } catch (e) {
        warn('yarn link in renderer failed (likely already linked): ' + e.message);
    }
}

async function setupClient(opts) {
    await runShell('yarn install', ROOT);
    if (opts.skipLink) {
        info('--skip-link: skipping yarn link in client');
        return;
    }
    try {
        await runShell('yarn link "@octane/renderer"', ROOT);
    } catch (e) {
        warn('yarn link "@octane/renderer" failed (likely already linked): ' + e.message);
    }
}

async function writeJsonMode(mode) {
    const payload = { jsonMode: mode, configuredAt: new Date().toISOString() };
    await writeFile(OCTANE_BUILD_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
}

async function chooseJsonMode(opts) {
    if (opts.jsonMode) {
        await writeJsonMode(opts.jsonMode);
        summary.jsonMode = opts.jsonMode;
        summary.jsonModeSource = 'CLI (--json-mode)';
        ok('JSON mode set to ' + opts.jsonMode + ' (from --json-mode)');
        return;
    }

    let existing = null;
    if (existsSync(OCTANE_BUILD_FILE)) {
        try {
            const raw = await readFile(OCTANE_BUILD_FILE, 'utf8');
            const parsed = JSON.parse(raw);
            if (VALID_JSON_MODES.includes(parsed?.jsonMode)) existing = parsed.jsonMode;
        } catch {}
    }

    if (!opts.interactive) {
        const mode = existing || DEFAULT_JSON_MODE;
        await writeJsonMode(mode);
        summary.jsonMode = mode;
        summary.jsonModeSource = existing ? 'existing .octane-build.json' : 'default (non-interactive)';
        info('--non-interactive: JSON mode = ' + mode + (existing ? ' (preserved)' : ' (default)'));
        return;
    }

    info('Pick how configuration files (renderer-config, ui-config, gamedata) are parsed.');
    info('  1) JSONC  (recommended - accepts comments and trailing commas)');
    info('  2) JSON   (legacy strict - only standard JSON valid)');
    info('  auto      Try strict JSON first, then JSONC');
    if (existing) info('  Current value in .octane-build.json: ' + existing);

    const rl = readline.createInterface({ input, output });
    activeReadline = rl;
    let chosen = null;
    try {
        while (chosen === null) {
            const defaultLabel = existing || '1=JSONC';
            const answer = (await rl.question('  Choice [' + defaultLabel + ']: ')).trim().toLowerCase();
            chosen = answer.length === 0 ? existing || DEFAULT_JSON_MODE : normalizeJsonModeAnswer(answer);

            if (chosen === null) warn('Invalid choice. Enter 1, 2, jsonc, json, legacy, or auto.');
        }
    } finally {
        activeReadline = null;
        rl.close();
    }

    await writeJsonMode(chosen);
    summary.jsonMode = chosen;
    summary.jsonModeSource = 'interactive prompt';
    ok('JSON mode set to ' + chosen + ' -> wrote .octane-build.json');
    if (chosen === 'legacy') {
        warn('Legacy mode is strict: config files must be valid standard JSON (no comments, no trailing commas).');
        warn('The configuration files in config/ carry a comment above each key: legacy mode cannot read them. Choose jsonc or auto.');
    }
}

// The configuration files are JSONC: read them without their comments, and change a value in place so the comments stay.
const readJsonc = (raw) => JSON.parse(raw.replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'));

function setJsoncString(raw, key, value) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp('("' + escaped + '"\\s*:\\s*)"(?:[^"\\\\]|\\\\.)*"');
    if (pattern.test(raw)) return raw.replace(pattern, (_, head) => head + JSON.stringify(value));
    const open = raw.indexOf('{');
    return raw.slice(0, open + 1) + '\n    ' + JSON.stringify(key) + ': ' + JSON.stringify(value) + ',' + raw.slice(open + 1);
}

// Every example file, the base one and the whole config.example folder, as [example, target] pairs.
function configFilePairs() {
    const pairs = [['config.example.jsonc', 'config.jsonc']];
    const walk = (dir) => {
        for (const entry of readdirSync(join(CONFIG_DIR, dir), { withFileTypes: true })) {
            const path = dir + '/' + entry.name;
            if (entry.isDirectory()) walk(path);
            else pairs.push([path, path.replace(/^config\.example\//, 'config/')]);
        }
    };
    walk('config.example');
    for (const entry of CONFIG_FILES) if (!pairs.some(([example]) => example === entry.example)) pairs.push([entry.example, entry.target]);
    return pairs;
}

async function copyConfigs() {
    // A hotel still on renderer-config.json + ui-config.json keeps its values: they move into config/ first.
    const hasOldFiles = existsSync(join(CONFIG_DIR, 'ui-config.json')) || existsSync(join(CONFIG_DIR, 'renderer-config.json'));
    if (hasOldFiles && !existsSync(join(CONFIG_DIR, 'config.jsonc'))) splitConfiguration({ configDir: CONFIG_DIR, log: info });
    for (const [example, target] of configFilePairs()) {
        const src = join(CONFIG_DIR, example);
        const dst = join(CONFIG_DIR, target);
        if (!existsSync(src)) {
            throw new Error('Missing example file: ' + src);
        }
        if (existsSync(dst)) {
            summary.configsKept.push(target);
        } else {
            await mkdir(dirname(dst), { recursive: true });
            await copyFile(src, dst);
            summary.configsCreated.push(target);
        }
    }
    if (summary.configsKept.length)
        warn(summary.configsKept.length + ' configuration file(s) already exist - kept as they are (URL overrides will still patch them).');
    if (summary.configsCreated.length) ok('Created ' + summary.configsCreated.length + ' configuration file(s)');
}

async function applyOverridesNonInteractive(opts) {
    for (const entry of CONFIG_FILES) {
        if (!entry.keys.length) continue;
        const dst = join(CONFIG_DIR, entry.target);
        const raw = await readFile(dst, 'utf8');
        let text = raw;
        let obj;
        try {
            obj = readJsonc(raw);
        } catch (e) {
            throw new Error('Could not parse ' + entry.target + ' as JSON: ' + e.message);
        }
        let changed = false;
        for (const key of entry.keys) {
            if (Object.hasOwn(opts.urlOverrides, key)) {
                const value = opts.urlOverrides[key];
                const result = validateValue(value, KEY_SPECS[key]);
                if (!result.valid) {
                    throw new Error('Invalid value for --' + KEY_SPECS[key].flag + '=' + JSON.stringify(value) + ': ' + result.error);
                }
                if (obj[key] !== value) {
                    obj[key] = value;
                    text = setJsoncString(text, key, value);
                    changed = true;
                }
            }
        }
        if (changed) {
            await writeFile(dst, text);
            ok('Updated ' + entry.target + ' (from CLI flags)');
            summary.configsPatched.push(entry.target);
        }
    }
}

async function promptConfigs(opts) {
    const overrideKeys = Object.keys(opts.urlOverrides);
    if (!opts.interactive) {
        if (overrideKeys.length > 0) {
            info('--non-interactive with ' + overrideKeys.length + ' URL override(s); applying without prompts');
            await applyOverridesNonInteractive(opts);
        } else {
            info('--non-interactive: keeping URL values from .example defaults');
        }
        return;
    }
    info('Press Enter to keep the current value shown in [brackets]. URLs are validated.');
    if (overrideKeys.length > 0) {
        info('CLI overrides take precedence and skip prompts: ' + overrideKeys.map((k) => '--' + KEY_SPECS[k].flag).join(', '));
    }
    const rl = readline.createInterface({ input, output });
    activeReadline = rl;
    try {
        for (const entry of CONFIG_FILES) {
            if (!entry.keys.length) continue;
            const dst = join(CONFIG_DIR, entry.target);
            const raw = await readFile(dst, 'utf8');
            let text = raw;
            let obj;
            try {
                obj = readJsonc(raw);
            } catch (e) {
                throw new Error('Could not parse ' + entry.target + ' as JSON: ' + e.message);
            }
            console.log('\n  ' + c.bold + entry.target + c.reset);
            let changed = false;
            for (const key of entry.keys) {
                const spec = KEY_SPECS[key];
                if (Object.hasOwn(opts.urlOverrides, key)) {
                    const value = opts.urlOverrides[key];
                    const result = validateValue(value, spec);
                    if (!result.valid) {
                        throw new Error('Invalid value for --' + spec.flag + '=' + JSON.stringify(value) + ': ' + result.error);
                    }
                    if (obj[key] !== value) {
                        obj[key] = value;
                        text = setJsoncString(text, key, value);
                        changed = true;
                    }
                    console.log('    ' + c.dim + key + ' = ' + value + '  (from --' + spec.flag + ')' + c.reset);
                    continue;
                }
                const current = obj[key] === undefined ? '' : String(obj[key]);
                while (true) {
                    const answer = await rl.question('    ' + key + ' [' + current + ']: ');
                    const trimmed = answer.trim();
                    if (trimmed.length === 0) break;
                    if (trimmed === current) break;
                    const result = validateValue(trimmed, spec);
                    if (!result.valid) {
                        warn('Invalid: ' + result.error + '. Try again or press Enter to keep current.');
                        continue;
                    }
                    obj[key] = trimmed;
                    text = setJsoncString(text, key, trimmed);
                    changed = true;
                    break;
                }
            }
            if (changed) {
                await writeFile(dst, text);
                ok('Updated ' + entry.target);
                summary.configsPatched.push(entry.target);
            } else {
                info('No changes to ' + entry.target);
            }
        }
    } finally {
        activeReadline = null;
        rl.close();
    }
}

async function chooseSecureMode(opts, rl) {
    if (opts.secure) return opts.secure === 'on';
    if (!rl) return null;
    while (true) {
        const answer = await rl.question('  Encrypt config, gamedata and /api through /nitro-sec? [Y/n]: ');
        const mode = normalizeSecureAnswer(answer);
        if (mode) return mode === 'on';
        warn('Answer y or n.');
    }
}

async function readEmulatorConfig(path) {
    if (!existsSync(path)) throw new Error('Emulator config not found: ' + path);
    return { path, text: await readFile(path, 'utf8') };
}

async function chooseEmulatorConfig(opts, rl) {
    if (opts.emulatorConfig) return readEmulatorConfig(resolve(cleanPathAnswer(opts.emulatorConfig)));
    if (!rl) return null;
    while (true) {
        const answer = cleanPathAnswer(await rl.question('  Emulator config.ini to patch [Enter = print the values instead]: '));
        if (!answer) return null;
        const path = resolve(answer);
        if (existsSync(path)) return readEmulatorConfig(path);
        warn('Not found: ' + path + '. Try again or press Enter to print the values.');
    }
}

async function configureSecure(opts) {
    // One readline for the whole step: a second interface on a piped stdin would find it already drained.
    const rl = opts.interactive ? readline.createInterface({ input, output }) : null;
    activeReadline = rl;
    try {
        await applySecure(opts, rl);
    } finally {
        activeReadline = null;
        if (rl) rl.close();
    }
}

async function applySecure(opts, rl) {
    const assets = await chooseSecureMode(opts, rl);
    if (assets === null) {
        info('--non-interactive without --secure: leaving client-mode.json and the emulator config as they are');
        return;
    }
    const api = opts.secureApi ? opts.secureApi === 'on' : assets;

    // Everything that can fail is read before the first write, so a bad path or a
    // broken JSON file leaves both configs as they were.
    const ini = await chooseEmulatorConfig(opts, rl);
    const modePath = join(CONFIG_DIR, 'client-mode.json');
    let current;
    try {
        current = JSON.parse(await readFile(modePath, 'utf8'));
    } catch (e) {
        throw new Error('Could not read client-mode.json: ' + e.message);
    }
    const patched = patchClientMode(current, { assets, api });
    const { values, keptMasterKey } = resolveIniValues(ini ? ini.text : null, { assets, api });
    summary.secure = { assets, api, iniPatched: null, probe: null };

    if (patched.changed) {
        await writeFile(modePath, JSON.stringify(patched.clientMode, null, 4) + '\n');
        ok('Updated client-mode.json (secureAssetsEnabled=' + assets + ', secureApiEnabled=' + api + ')');
        summary.configsPatched.push('client-mode.json');
    } else {
        info('client-mode.json already has these secure flags');
    }

    if (ini) {
        const result = patchIniValues(ini.text, values);
        if (result.changes.length) {
            const backup = ini.path + '.bak-' + Date.now();
            await copyFile(ini.path, backup);
            await writeFile(ini.path, result.text);
            ok('Updated ' + ini.path + ' (' + result.changes.join(', ') + '); backup: ' + backup);
        } else {
            info(ini.path + ' already holds these values');
        }
        summary.secure.iniPatched = ini.path;
        if (keptMasterKey) info('Kept the nitro.secure.master_key already set in ' + ini.path);
    } else if (opts.interactive) {
        console.log('\n  Add this to the emulator config.ini (the key is shown once, keep it stable):\n');
        console.log(buildIniSnippet(values).replace(/^/gm, '    '));
        console.log('');
    } else {
        // A non-interactive run usually logs to CI: the secret must not go there.
        const { 'nitro.secure.master_key': generated, ...withoutKey } = values;
        console.log('\n  Add this to the emulator config.ini:\n');
        console.log(buildIniSnippet(withoutKey).replace(/^/gm, '    '));
        if (generated)
            warn('No master key was printed: pass --emulator-config=<path> so one is generated and written there, or set nitro.secure.master_key yourself.');
        console.log('');
    }

    if (assets || api) {
        info('Also set nitro.secure.config.root and nitro.secure.gamedata.root to the deployed folders, then restart the emulator.');
        const apiBase = patched.clientMode.apiBaseUrl;
        if (typeof apiBase !== 'string' || !apiBase || isPlaceholderHost(apiBase)) {
            info('Bootstrap check skipped: apiBaseUrl is not set to your own emulator yet.');
        } else {
            const probe = await probeBootstrap(apiBase);
            summary.secure.probe = probe.state;
            if (probe.state === 'ready') ok('Emulator at ' + apiBase + ' answers /nitro-sec/bootstrap (fp ' + (probe.fingerprint || 'n/a') + ')');
            else
                warn(
                    'Bootstrap check at ' + apiBase + ': ' + probe.state + ' (' + probe.detail + '). Expected until the emulator runs with the new config.ini.'
                );
        }
    }
}

async function runBuild(opts) {
    if (opts.skipBuild) {
        info('--skip-build: skipping yarn build');
        summary.buildSkipped = true;
        return;
    }
    await runShell('yarn build', ROOT);
    summary.buildRan = true;
}

function printSummary() {
    const distPath = join(ROOT, 'dist');
    console.log('');
    console.log(c.bold + '================================================================' + c.reset);
    console.log(c.bold + ' Installation summary' + c.reset);
    console.log(c.bold + '================================================================' + c.reset);
    console.log(' Renderer:   ' + RENDERER_DIR + (summary.rendererCloned ? '  (cloned)' : '  (already present)'));
    if (summary.configsCreated.length) console.log(' Created:    ' + summary.configsCreated.join(', '));
    if (summary.configsKept.length) console.log(' Kept:       ' + summary.configsKept.join(', '));
    if (summary.configsPatched.length) console.log(' Patched:    ' + summary.configsPatched.join(', '));
    if (summary.jsonMode) console.log(' JSON mode:  ' + summary.jsonMode + (summary.jsonModeSource ? '  (' + summary.jsonModeSource + ')' : ''));
    if (summary.secure) {
        const s = summary.secure;
        console.log(
            ' Secure:     assets=' +
                s.assets +
                ', api=' +
                s.api +
                (s.iniPatched ? ', config.ini patched' : ', config.ini values printed above') +
                (s.probe ? ', bootstrap ' + s.probe : '')
        );
    }
    if (summary.buildRan) console.log(' Build:      ' + c.green + 'OK' + c.reset + ' -> ' + distPath);
    else if (summary.buildSkipped) console.log(' Build:      skipped');
    console.log('');
    console.log(' Next steps:');
    console.log('   - Development:  yarn start');
    if (summary.buildRan) {
        console.log('   - Production:   deploy the contents of ' + distPath + ' to your webserver');
    } else {
        console.log('   - Production:   yarn build, then deploy ' + distPath);
    }
    console.log(c.bold + '================================================================' + c.reset);
}

async function main() {
    const opts = parseArgs();
    if (opts.help) {
        printUsage();
        process.exit(0);
    }

    RENDERER_REPO_URL = opts.rendererRepo || DEFAULT_RENDERER_REPO_URL;

    console.log(c.bold + 'Octane installer' + c.reset + ' (' + (IS_WINDOWS ? 'Windows' : platform()) + ')');
    console.log('Project root: ' + ROOT);

    step(STEPS[0]);
    await checkPrereqs();
    step(STEPS[1]);
    await cloneRenderer(opts);
    step(STEPS[2]);
    await setupRenderer(opts);
    step(STEPS[3]);
    await setupClient(opts);
    step(STEPS[4]);
    await copyConfigs();
    step(STEPS[5]);
    await chooseJsonMode(opts);
    step(STEPS[6]);
    await promptConfigs(opts);
    step(STEPS[7]);
    await configureSecure(opts);
    step(STEPS[8]);
    await runBuild(opts);
    step(STEPS[9]);
    printSummary();
}

process.on('SIGINT', () => {
    if (activeReadline) {
        try {
            activeReadline.close();
        } catch {}
        activeReadline = null;
    }
    const label = STEPS[currentStep - 1] || 'startup';
    console.error('');
    warn('Aborted at step ' + currentStep + ' (' + label + ')');
    process.exit(130);
});

main().catch((e) => {
    const label = STEPS[currentStep - 1] || 'startup';
    err('');
    err('Step ' + currentStep + ' (' + label + ') failed:');
    err('    ' + e.message);
    process.exit(1);
});
