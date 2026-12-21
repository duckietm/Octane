import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { applyAllowList, findInSource, tagAt, withoutComments } from './native-check.mjs';

const kinds = (source) => findInSource(source).map((entry) => entry.kind);

describe('findInSource', () => {
    it('reports every native control the sources can hold', () => {
        const source = [
            'export const View = () => (',
            '    <div>',
            '        <select value={value} />',
            '        <button type="button" />',
            '        <datalist id="names" />',
            '        <input type="checkbox" checked={on} />',
            '        <div role="button" onClick={go} />',
            '        <BaseButton title="Close" />',
            '    </div>',
            ');'
        ].join('\n');

        assert.deepEqual(kinds(source), ['select', 'button', 'datalist', 'checkbox', 'role', 'title']);
    });

    it('leaves the wrappers and a plain text input alone', () => {
        const source = [
            '<Select value={value} onChange={pick} />',
            '<BaseButton aria-label="Close" />',
            '<ToggleButton aria-pressed={on} />',
            '<input type="text" value={name} />',
            '<textarea value={message} />'
        ].join('\n');

        assert.deepEqual(kinds(source), []);
    });

    it('does not read a control out of a comment', () => {
        const source = ['// <select /> was here before the Select wrapper', '/* <button /> too */', '<Select />'].join('\n');

        assert.deepEqual(kinds(source), []);
    });

    it('points at the line the control is on', () => {
        const source = ['<div>', '', '    <select />', '</div>'].join('\n');

        assert.deepEqual(findInSource(source), [{ kind: 'select', line: 3, detail: '<select>' }]);
    });

    it('reads the type of an input through an expression', () => {
        assert.deepEqual(kinds('<input type="number" min={0} onChange={(event) => set(event.target.value)} />'), ['checkbox']);
        assert.deepEqual(kinds('<input type="range" value={volume} />'), ['checkbox']);
    });

    it('takes a BaseButton that carries a title only when the attribute is its own', () => {
        assert.deepEqual(kinds('<BaseButton aria-label={title} />'), []);
        assert.deepEqual(kinds('<BaseButton title={label} />'), ['title']);
    });

    it('reads CRLF sources as it reads LF ones', () => {
        assert.deepEqual(findInSource('<div>\r\n    <select />\r\n</div>'), [{ kind: 'select', line: 2, detail: '<select>' }]);
    });
});

describe('tagAt', () => {
    it('ends the tag at its own closing bracket, not at one inside an expression', () => {
        const source = '<input type={wide ? "number" : "text"} onKeyDown={(event) => event.key === ">" && go()} />';

        assert.equal(tagAt(source, 0), source);
    });

    it('does not end the tag on the arrow of a callback', () => {
        assert.equal(tagAt('<button onClick={() => close()} />', 0), '<button onClick={() => close()} />');
    });
});

describe('withoutComments', () => {
    it('keeps the line count so a later match still points at its line', () => {
        const blanked = withoutComments('/* one\ntwo */\n<select />');

        assert.equal(blanked.split('\n').length, 3);
        assert.match(blanked, /<select \/>$/);
    });

    it('leaves a url alone', () => {
        assert.equal(withoutComments("const url = 'https://example.com/a';"), "const url = 'https://example.com/a';");
    });
});

describe('applyAllowList', () => {
    const found = [
        { kind: 'role', file: 'src/a/Row.tsx', line: 4, detail: 'div role="button">' },
        { kind: 'select', file: 'src/b/Panel.tsx', line: 9, detail: '<select>' }
    ];

    it('drops what an exception covers and keeps the rest', () => {
        const { remaining, stale } = applyAllowList(found, [{ file: 'src/a/Row.tsx', kind: 'role', reason: 'holds its own button' }]);

        assert.deepEqual(
            remaining.map((entry) => entry.file),
            ['src/b/Panel.tsx']
        );
        assert.deepEqual(stale, []);
    });

    it('reports an exception that matches nothing', () => {
        const { remaining, stale } = applyAllowList(found, [{ file: 'src/gone/Old.tsx', kind: 'select', reason: 'removed last month' }]);

        assert.equal(remaining.length, 2);
        assert.deepEqual(
            stale.map((rule) => rule.file),
            ['src/gone/Old.tsx']
        );
    });

    it('honours contains, so one file can excuse one control and not another', () => {
        const two = [
            { kind: 'checkbox', file: 'src/c/Form.tsx', line: 2, detail: '<input type="range">' },
            { kind: 'checkbox', file: 'src/c/Form.tsx', line: 7, detail: '<input type="checkbox">' }
        ];

        const { remaining } = applyAllowList(two, [{ file: 'src/c/Form.tsx', kind: 'checkbox', contains: 'range', reason: 'the mixer slider is native' }]);

        assert.deepEqual(
            remaining.map((entry) => entry.detail),
            ['<input type="checkbox">']
        );
    });
});
