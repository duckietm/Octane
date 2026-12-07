import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { budgetBytes, collectInitialChunks, collectInitialFiles, findOverBudget } from './bundle-size.mjs';

const manifest = {
    'index.html': { file: 'assets/index.js', imports: ['_vendor-react.js'], dynamicImports: ['src/index.tsx'] },
    'src/index.tsx': { file: 'assets/src.js', imports: ['_vendor-react.js', '_shared.js'], dynamicImports: ['src/Lazy.tsx'], css: ['assets/src.css'] },
    'src/Lazy.tsx': { file: 'assets/Lazy.js', imports: ['_shared.js', '_lazy-only.js'], css: ['assets/Lazy.css'] },
    '_vendor-react.js': { file: 'assets/vendor-react.js' },
    '_shared.js': { file: 'assets/shared.js', css: ['assets/shared.css'] },
    '_lazy-only.js': { file: 'assets/lazy-only.js' },
    '_style.css': { file: 'assets/style.css' }
};

describe('collectInitialChunks', () => {
    it('follows static imports from every boot entry and stops at dynamic ones', () => {
        assert.deepEqual(collectInitialChunks(manifest, ['index.html', 'src/index.tsx']).sort(), ['_shared.js', '_vendor-react.js', 'index.html', 'src/index.tsx']);
    });

    it('fails on a boot entry the build no longer has', () => {
        assert.throws(() => collectInitialChunks(manifest, ['index.html', 'src/gone.tsx']), /src\/gone\.tsx/);
    });
});

describe('collectInitialFiles', () => {
    it('lists each JS file and the CSS of every chunk once', () => {
        const files = collectInitialFiles(manifest, ['index.html', 'src/index.tsx', '_vendor-react.js', '_shared.js', '_style.css']);

        assert.deepEqual(files.js.sort(), ['assets/index.js', 'assets/shared.js', 'assets/src.js', 'assets/vendor-react.js']);
        assert.deepEqual(files.css.sort(), ['assets/shared.css', 'assets/src.css', 'assets/style.css']);
    });
});

describe('findOverBudget', () => {
    it('reports only the kinds above their gzip budget', () => {
        assert.deepEqual(findOverBudget({ js: 101, css: 50 }, { js: 100, css: 50 }), ['js']);
    });

    it('skips a kind without a budget', () => {
        assert.deepEqual(findOverBudget({ js: 101, css: 999 }, { js: 200 }), []);
    });
});

describe('budgetBytes', () => {
    it('turns the KiB budgets into bytes and drops a missing one', () => {
        assert.deepEqual(budgetBytes({ js: { gzipKiB: 2 }, css: {} }), { js: 2048 });
    });
});
