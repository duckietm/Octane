import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import sirv from 'sirv';
import stripJsonComments from 'strip-json-comments';
import { defineConfig } from 'vite';
import { isValidJsonMode } from './scripts/json-mode.mjs';

const legacyRendererRoot = resolve(import.meta.dirname, '..', 'renderer');
const currentRendererRoot = resolve(import.meta.dirname, '..', 'Octane-Renderer');
// Checkouts cloned before the repository was renamed still use the lowercase
// folder, which tsconfig.json also points at. Linux is case sensitive, so the
// previous name has to stay in the lookup chain or those checkouts resolve to
// the legacy path and the config throws.
const previousRendererRoot = resolve(import.meta.dirname, '..', 'octane-renderer');
const rendererRoot = [currentRendererRoot, previousRendererRoot, legacyRendererRoot].find(existsSync) ?? legacyRendererRoot;

// Game assets live outside the repo, in a sibling directory next to Octane.
// They are NOT placed under public/ on purpose: with ~177k files a symlink
// under public/ makes chokidar try to install a watcher on each one and the
// dev server takes minutes to start on Windows. Serving them with a
// dedicated sirv middleware (below) bypasses chokidar entirely.
const octaneFilesRoot = resolve(import.meta.dirname, '..', 'Nitro-Files');
const octaneAssetsRoot = resolve(octaneFilesRoot, 'nitro-assets');
const swfRoot = resolve(octaneFilesRoot, 'swf');

const octaneAssetsServer = () => ({
    name: 'nitro-assets-serve',
    configureServer(server) {
        if (existsSync(octaneAssetsRoot)) {
            server.middlewares.use('/nitro-assets', sirv(octaneAssetsRoot, { dev: true, etag: true, maxAge: 0 }));
        } else {
            server.config.logger.warn(`[nitro-assets-serve] ${octaneAssetsRoot} not found — /nitro-assets/* requests will 404.`);
        }

        if (existsSync(swfRoot)) {
            server.middlewares.use('/swf', sirv(swfRoot, { dev: true, etag: true, maxAge: 0 }));
        } else {
            server.config.logger.warn(`[nitro-assets-serve] ${swfRoot} not found — /swf/* requests will 404.`);
        }
    },
    configurePreviewServer(server) {
        if (existsSync(octaneAssetsRoot)) {
            server.middlewares.use('/nitro-assets', sirv(octaneAssetsRoot, { dev: false, etag: true }));
        }
        if (existsSync(swfRoot)) {
            server.middlewares.use('/swf', sirv(swfRoot, { dev: false, etag: true }));
        }
    }
});

// Where the dev server forwards /api/* (login, maintenance, auth). The
// emulator serves that HTTP API on its WebSocket port. Resolution order:
//   1. AUTH_PROXY_TARGET (cmd: set AUTH_PROXY_TARGET=...; PowerShell:
//      $env:AUTH_PROXY_TARGET='...'; the `VAR=value yarn start` form is
//      Unix-only),
//   2. "api.url" in public/configuration/config/server.jsonc (or the old renderer-config.json) — the same
//      address the client itself is configured with,
//   3. http://127.0.0.1:2096 (127.0.0.1 rather than localhost: Node may
//      resolve localhost to ::1 while the emulator listens on IPv4 only).
const readConfiguredApiUrl = () => {
    const configurationRoot = resolve(import.meta.dirname, 'public', 'configuration');

    for (const fileName of ['config/server.jsonc', 'renderer-config.json', 'renderer-config.jsonc']) {
        const filePath = resolve(configurationRoot, fileName);

        if (!existsSync(filePath)) continue;

        try {
            const parsed = JSON.parse(stripJsonComments(readFileSync(filePath, 'utf8'), { trailingCommas: true }));
            const apiUrl = typeof parsed['api.url'] === 'string' ? parsed['api.url'].trim() : '';

            if (/^https?:\/\//i.test(apiUrl)) return apiUrl.replace(/\/+$/, '');
        } catch {
            // Unparseable local config: the client reports that itself.
        }
    }

    return '';
};

const authProxyTarget = process.env.AUTH_PROXY_TARGET || readConfiguredApiUrl() || 'http://127.0.0.1:2096';

if (!existsSync(rendererRoot)) {
    // Fail fast with a useful message instead of waiting for Rolldown to
    // report "Failed to resolve import @octane/renderer" deep
    // inside the bundle pass.
    throw new Error(
        '\n  Octane Renderer SDK not found.\n\n' +
            '  vite.config.mjs expects one of these directories to exist as a sibling of this repo:\n' +
            `    - ${currentRendererRoot} (preferred)\n` +
            `    - ${previousRendererRoot} (previous name)\n` +
            `    - ${legacyRendererRoot} (legacy)\n\n` +
            '  Clone Octane Renderer next to Octane and rerun:\n' +
            '    git clone <renderer-repo> ../octane-renderer\n' +
            '    cd ../octane-renderer && yarn install\n\n' +
            '  (See CLAUDE.md "Commands" section for the full setup walkthrough.)\n'
    );
}

// `pixi.js` is aliased to the renderer's own node_modules below, so the copy
// installed there must be the version the renderer pins. A stale install
// otherwise fails at runtime (or worse, renders subtly wrong) instead of here.
const readPackageVersion = (packageJsonPath) => {
    try {
        return JSON.parse(readFileSync(packageJsonPath, 'utf8')).version ?? '';
    } catch {
        return '';
    }
};

const rendererPackage = JSON.parse(readFileSync(resolve(rendererRoot, 'package.json'), 'utf8'));
const pinnedPixiVersion = (rendererPackage.dependencies?.['pixi.js'] ?? '').replace(/^[\^~=v]+/, '');
const installedPixiVersion = readPackageVersion(resolve(rendererRoot, 'node_modules', 'pixi.js', 'package.json'));

if (pinnedPixiVersion && installedPixiVersion !== pinnedPixiVersion) {
    throw new Error(
        '\n  Octane Renderer node_modules are out of date.\n\n' +
            `  ${rendererRoot}/package.json pins pixi.js ${pinnedPixiVersion}, but ` +
            (installedPixiVersion ? `${installedPixiVersion} is installed.` : 'it is not installed.') +
            '\n\n' +
            '  Run yarn install in the renderer and retry:\n' +
            `    cd ${rendererRoot} && yarn install\n`
    );
}

const ReactCompilerConfig = {
    target: '19',
    environment: {
        // Components read fields of state that can be null inside callbacks and return null
        // early when it is. Without this the compiler compares `state.field` as a memo
        // dependency at render time, before that early return, and throws on null.
        enableTreatFunctionDepsAsConditional: true
    }
};

// The compiler is for this client's components only: the renderer sources the aliases pull in are plain
// TypeScript outside this folder, where the Babel plugin does not switch its TypeScript parser on.
const clientSourcePattern = new RegExp(
    `^${resolve(import.meta.dirname, 'src')
        .split(/[\\/]/)
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('[\\\\/]')}[\\\\/]`
);
const reactCompiler = reactCompilerPreset(ReactCompilerConfig);
reactCompiler.rolldown.filter.id = clientSourcePattern;

const resolveJsonMode = () => {
    // OCTANE_* is the current name; NITRO_* stays as a fallback for existing setups
    const envOverride = process.env.OCTANE_JSON_MODE ?? process.env.NITRO_JSON_MODE;
    if (isValidJsonMode(envOverride)) return envOverride;

    // .nitro-build.json is the legacy name kept for existing local setups
    for (const name of ['.octane-build.json', '.nitro-build.json']) {
        const configFile = resolve(import.meta.dirname, name);
        if (!existsSync(configFile)) continue;

        try {
            const parsed = JSON.parse(readFileSync(configFile, 'utf8'));
            if (isValidJsonMode(parsed?.jsonMode)) return parsed.jsonMode;
        } catch {
            // An unreadable build file is the same as none: the next name is tried, then 'auto'.
        }
    }

    return 'auto';
};

const octaneJsonMode = resolveJsonMode();
const octaneSingleBundle = (process.env.OCTANE_SINGLE_BUNDLE ?? process.env.NITRO_SINGLE_BUNDLE) === '1';
process.stdout.write(`[vite] __OCTANE_JSON_MODE__ = ${octaneJsonMode}\n`);
process.stdout.write(`[vite] OCTANE_SINGLE_BUNDLE = ${octaneSingleBundle ? '1' : '0'}\n`);

// OCTANE_ANALYZE=1 (yarn build:analyze) writes a treemap of every chunk to bundle-stats/bundle.html,
// outside dist/ so it is never deployed. scripts/bundle-size.mjs reads the Vite manifest for the
// numbers the CI budget checks; the treemap is for finding out what is in them.
const octaneAnalyze = process.env.OCTANE_ANALYZE === '1';

/**
 * Assets that stay files of their own instead of data URIs in the startup CSS: fonts, the chat bubbles sold in the shop
 * (style 1000 and up) and the art of the wired themes. Each is fetched only when it is shown.
 */
const NEVER_INLINED = /\.(woff2?|ttf|otf)$|\/chatbubbles\/bubble_1\d{3}[_.]|\/images\/wired\/themes\//;

export default defineConfig({
    base: process.env.VITE_BASE || './',
    plugins: [
        react(),
        // plugin-react 6 no longer reads a `babel` option: the compiler runs through the Babel plugin.
        babel({ presets: [reactCompiler] }),
        tailwindcss(),
        octaneAssetsServer(),
        octaneAnalyze &&
            visualizer({
                filename: 'bundle-stats/bundle.html',
                template: 'treemap',
                title: 'Octane bundle',
                gzipSize: true,
                brotliSize: false
            })
    ],
    define: {
        __OCTANE_JSON_MODE__: JSON.stringify(octaneJsonMode)
    },
    server: {
        fs: {
            allow: [resolve(import.meta.dirname), rendererRoot]
        },
        proxy: {
            // Dev-only. Every failure to reach the emulator (not running, bound
            // to another host, TLS on the port) surfaces in the browser as a
            // 502 on /api/..., so the real cause is printed here instead.
            '/api': {
                target: authProxyTarget,
                changeOrigin: true,
                // Allow an https:// target with the emulator's self-signed
                // ssl/cert.pem.
                secure: false,
                configure(proxy) {
                    proxy.on('error', (error, req) => {
                        const code = error?.code || error?.message || 'error';
                        const hint =
                            code === 'ECONNREFUSED'
                                ? 'nothing is listening there: start the emulator, or check ws.host / ws.port in its config.ini'
                                : /EPROTO|wrong version|ssl|tls/i.test(String(error?.message))
                                  ? 'the port speaks TLS (emulator log says "SSL: true"): use an https:// target'
                                  : 'see the stack above';

                        console.error(
                            `[octane] /api proxy: ${req?.url || ''} -> ${authProxyTarget} failed (${code}); ${hint}. ` +
                                'Override the target with AUTH_PROXY_TARGET or "api.url" in public/configuration/config/server.jsonc.'
                        );
                    });
                }
            }
        }
    },
    resolve: {
        tsconfigPaths: true,
        alias: {
            '@': resolve(import.meta.dirname, 'src'),
            '~': resolve(import.meta.dirname, 'node_modules'),
            // Force the umbrella to the source index.ts. Without this,
            // node-module resolution (via the symlink at
            // node_modules/@octane/renderer -> ../octane-renderer)
            // can land on the stale `dist/index.js` when one exists in
            // the renderer working tree — leaving the bundle with
            // pre-snapshot-pattern stubs and producing runtime errors
            // like "TypeError: (intermediate value)() is undefined"
            // when newer code calls getUserDataSnapshot() / .subscribe()
            // / OctaneEventType.SESSION_DATA_UPDATED etc.
            '@octane/renderer': resolve(rendererRoot, 'index.ts'),
            '@octane/api': resolve(rendererRoot, 'packages/api/src/index.ts'),
            '@octane/assets': resolve(rendererRoot, 'packages/assets/src/index.ts'),
            '@octane/avatar': resolve(rendererRoot, 'packages/avatar/src/index.ts'),
            '@octane/camera': resolve(rendererRoot, 'packages/camera/src/index.ts'),
            '@octane/communication': resolve(rendererRoot, 'packages/communication/src/index.ts'),
            '@octane/configuration': resolve(rendererRoot, 'packages/configuration/src/index.ts'),
            '@octane/events': resolve(rendererRoot, 'packages/events/src/index.ts'),
            '@octane/localization': resolve(rendererRoot, 'packages/localization/src/index.ts'),
            '@octane/room': resolve(rendererRoot, 'packages/room/src/index.ts'),
            '@octane/session': resolve(rendererRoot, 'packages/session/src/index.ts'),
            '@octane/sound': resolve(rendererRoot, 'packages/sound/src/index.ts'),
            '@octane/utils/src': resolve(rendererRoot, 'packages/utils/src'),
            '@octane/utils': resolve(rendererRoot, 'packages/utils/src/index.ts'),
            // Keep Pixi's exported registration entry ahead of the broad
            // package-directory alias, which would otherwise swallow this
            // subpath and resolve it to a directory that does not exist.
            'pixi.js/advanced-blend-modes': resolve(rendererRoot, 'node_modules/pixi.js/lib/advanced-blend-modes/init.mjs'),
            'pixi.js': resolve(rendererRoot, 'node_modules/pixi.js'),
            'pixi-filters': resolve(rendererRoot, 'node_modules/pixi-filters')
        }
    },
    build: {
        // Only tiny icons inline; bigger artwork as base64 in the JS chunks slows every cold boot.
        // Fonts never inline: a font split by unicode range has many small files, and inlined they
        // would all land in the startup CSS instead of being fetched only for the characters shown.
        assetsInlineLimit: (file) => (NEVER_INLINED.test(file) ? false : undefined),
        chunkSizeWarningLimit: 200000,
        manifest: true,
        rollupOptions: {
            checks: {
                pluginTimings: false
            },
            output: octaneSingleBundle
                ? {
                      assetFileNames: 'src/assets/[name]-[hash].[ext]',
                      entryFileNames: 'assets/app.js',
                      inlineDynamicImports: true
                  }
                : {
                      assetFileNames: 'src/assets/[name]-[hash].[ext]',
                      // Granular chunking: split the monolithic vendor / octane-renderer
                      // bundles into smaller chunks so the browser can fetch them in
                      // parallel and CF can cache each independently. Splits chosen
                      // by size impact (pixi ~600KB, react ~150KB, framer-motion ~100KB).
                      manualChunks: (id) => {
                          // Vendor checks first — pixi.js and pixi-filters are aliased to
                          // ../octane-renderer/node_modules so they match
                          // `octane-renderer` too. Without this priority, they end
                          // up bundled into octane-renderer instead of getting their
                          // own chunks (pixi alone is ~600KB). Use `/pixi.js/` to
                          // avoid matching path fragments like `assets/pixi.js/`.
                          const norm = id.replace(/\\/g, '/');
                          if (norm.includes('pixi.js') || norm.includes('pixi-filters')) return 'vendor-pixi';
                          if (norm.includes('@emoji-mart')) return 'vendor-emoji';

                          if (id.includes('Octane-Renderer') || id.includes(`${rendererRoot}`)) {
                              // Heaviest renderer packages get their own chunks so
                              // pages that don't touch them (login flow, very early
                              // boot) don't have to pay for them upfront.
                              if (id.includes('/packages/avatar/')) return 'octane-renderer-avatar';
                              if (id.includes('/packages/communication/')) return 'octane-renderer-comm';
                              if (id.includes('/packages/room/')) return 'octane-renderer-room';
                              if (id.includes('/packages/assets/')) return 'octane-renderer-assets';
                              return 'octane-renderer';
                          }

                          if (id.includes('node_modules')) {
                              if (id.includes('@octane/renderer')) return 'octane-renderer';
                              if (id.match(/\/react(-dom)?\/|\/scheduler\//) || id.includes('react-error-boundary')) return 'vendor-react';
                              if (id.includes('framer-motion')) return 'vendor-motion';
                              if (id.includes('@tanstack')) return 'vendor-query';
                              if (id.includes('zustand')) return 'vendor-state';
                              if (id.includes('react-icons')) return 'vendor-icons';
                              if (id.includes('strip-json-comments')) return 'vendor-jsonc';
                              return 'vendor';
                          }
                      }
                  }
        }
    }
});
