/* @vitest-environment jsdom */

import { describe, expect, it } from 'vitest';
import { WIRED_TEXT_COLORS } from '../utils/RoomChatFormatter';
import { type CinematicSpeechNode, parseCinematicSpeechMarkup } from './WiredCinematicSpeechMarkup';

const elements = (nodes: readonly CinematicSpeechNode[] | null): Extract<CinematicSpeechNode, { kind: 'element' }>[] =>
    (nodes ?? []).flatMap((node) => (node.kind === 'element' ? [node, ...elements(node.children)] : []));

describe('parseCinematicSpeechMarkup', () => {
    it('leaves a text without markup as it stands', () => {
        expect(parseCinematicSpeechMarkup('  a < b & "c"\nnext')).toEqual({ text: '  a < b & "c"\nnext', color: null, nodes: null });
    });

    it('reads bold, italic, underline and the colour tags', () => {
        const markup = parseCinematicSpeechMarkup('[b]A[/b][i]B[/i][u]C[/u] [green]D[/green]');

        expect(markup.text).toBe('ABC D');
        expect(elements(markup.nodes).map((node) => node.tag)).toEqual(['strong', 'em', 'u', 'span']);
        expect(elements(markup.nodes)[3].style.color).toBeTruthy();
        expect(elements(markup.nodes)[3].children).toEqual([{ kind: 'text', start: 4, text: 'D' }]);
    });

    it('lines the [a] columns up as a table', () => {
        const displays = elements(parseCinematicSpeechMarkup('Gold[a]10\nSilver[a]5').nodes).map((node) => node.style.display);

        expect(displays).toEqual(['inline-table', 'table-row', 'table-cell', 'table-cell', 'table-row', 'table-cell', 'table-cell']);
    });

    it('takes a colour prefix from the palette of the tags, also before columns', () => {
        expect(parseCinematicSpeechMarkup('@yellow@ Hello')).toEqual({ text: 'Hello', color: WIRED_TEXT_COLORS.yellow, nodes: null });
        expect(parseCinematicSpeechMarkup('@red@A[a]B')).toMatchObject({ text: 'AB', color: WIRED_TEXT_COLORS.red });
        expect(parseCinematicSpeechMarkup('me@red@you')).toMatchObject({ text: 'me@red@you', color: null });
    });

    it('never makes anything but its own elements', () => {
        const markup = parseCinematicSpeechMarkup('[b]<img src=x onerror=alert(1)>[/b]<script>alert(1)</script>');

        expect(markup.text).toBe('<img src=x onerror=alert(1)><script>alert(1)</script>');
        expect(elements(markup.nodes).map((node) => node.tag)).toEqual(['strong']);
    });
});
