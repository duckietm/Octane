import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const cssFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);

        return entry.isDirectory() ? cssFiles(path) : entry.name.endsWith('.css') ? [path] : [];
    });

// Reads every stylesheet under src: a few hundred milliseconds alone, several seconds when the full suite keeps
// every worker and the disk busy, so it gets more than the default 5 s.
const SCAN_TIMEOUT_MS = 30_000;

// The production minifier (lightningcss) turns `border-image: none` into an empty `border-image:` declaration, which
// browsers drop, so the skin's frame stays. The `border-image-source: none` longhand survives.
it(
    'never uses the border-image none shorthand',
    () => {
        const offenders = cssFiles('src').filter((path) => /border-image\s*:\s*none/.test(readFileSync(path, 'utf8')));

        expect(offenders).toEqual([]);
    },
    SCAN_TIMEOUT_MS
);
