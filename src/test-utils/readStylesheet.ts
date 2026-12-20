import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Reads a stylesheet for a test that matches its text.
 *
 * A test of this kind is about what the sheet declares, not about how the formatter
 * punctuates it, and Biome has its own opinions: an attribute value is written in double
 * quotes, the slash of a `font` shorthand is padded, and a long declaration or selector
 * list is broken over several lines. All three arrive here in the single-line form the
 * tests are written in, so formatting a sheet never breaks an assertion about its rules.
 */
export const readStylesheet = (path: string): string =>
    readFileSync(join(process.cwd(), path), 'utf8')
        .replace(/\[([\w-]+)([~^|*$]?=)"([^"]*)"\]/g, "[$1$2'$3']")
        .replace(/([:,])\n\s+/g, '$1 ')
        .replace(/(\d(?:px|em|rem|%)?) \/ (\d)/g, '$1/$2');
