import { type FC, useEffect, useState } from 'react';
import { layoutNativeRuns } from '../../../../common/native-text/layoutNativeRuns';
import { loadNativeFont, measureNativeText, type NativeFontStyle, peekNativeFont, supportsNativeText } from '../../../../common/native-text/NativeFont';
import { NativeText } from '../../../../common/native-text/NativeText';
import { resolveLineMetrics } from '../../../../common/native-text/NativeTextRenderer';
import { nativeTextStyles } from '../../../../common/native-text/NativeTextStyles';
import { isNativeTextEnabled } from '../../../../common/native-text/nativeTextEnabled';
import { flatText } from '../GroupNativeLayout';
import { type ForumTextRun, forumMessageBlocks, forumTextRuns } from './forumMessageLook';

/** MessageListView.addTextBlock: a quote is set in 20px on both sides, on 0xcccccc. */
const QUOTE_INSET = 20;
const QUOTE_COLOR = 0xcccccc;
/** Every TextField keeps a gutter of 2px around its text. */
const GUTTER = 2;

const runStyle = ({ bold, italic, underline }: ForumTextRun): NativeFontStyle => ({
    ...nativeTextStyles.u_regular,
    ...flatText(12, { bold, italic, underline })
});

/** One line as browser text: until the fonts are there, and for characters they do not have. */
const BrowserRuns: FC<{ runs: ForumTextRun[] }> = ({ runs }) =>
    runs.map(({ text, bold, italic, underline }, index) => (
        <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the runs are consecutive parts of one line.
            key={index}
            data-bold={bold || undefined}
            data-italic={italic || undefined}
            data-underline={underline || undefined}
        >
            {text}
        </span>
    ));

/** Lines with markup, laid out as one AIR TextField whose words flow across the runs; the pieces overlap, so they carry no background. */
const ForumStyledLines: FC<{ lines: ForumTextRun[][]; width: number }> = ({ lines, width }) => {
    const [, setLoads] = useState<number>(0);
    const runs = lines.flat();
    const isNative = isNativeTextEnabled();
    const isLoading = isNative && runs.some((run) => !peekNativeFont(runStyle(run)));

    useEffect(() => {
        if (!isLoading) return;

        let disposed = false;

        Promise.all(lines.flat().map((run) => loadNativeFont(runStyle(run))))
            .then(() => {
                if (!disposed) setLoads((count) => count + 1);
            })
            .catch(() => undefined);

        return () => {
            disposed = true;
        };
    }, [isLoading, lines]);

    const measure = (run: ForumTextRun, text: string) => {
        const font = peekNativeFont(runStyle(run));

        return font ? measureNativeText(font.font, text, runStyle(run)) : 0;
    };
    const canDraw = isNative && !isLoading && runs.every((run) => supportsNativeText(peekNativeFont(runStyle(run)).font, run.text));

    if (!canDraw) {
        return (
            <div className="octane-forum__styled-lines" style={{ width }}>
                {lines.map((line, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a line of one message is its place in it.
                    <div key={index}>
                        <BrowserRuns runs={line} />
                    </div>
                ))}
            </div>
        );
    }

    const rows = lines.flatMap((line) =>
        layoutNativeRuns(
            line.map((run, style) => ({ text: run.text, style })),
            width - GUTTER * 2,
            (style, text) => measure(line[style], text)
        ).lines.map((placed) => placed.map((piece) => ({ ...piece, look: line[piece.style] })))
    );
    const lineHeight = Math.max(
        ...runs.map((run) => {
            const style = runStyle(run);

            return resolveLineMetrics(peekNativeFont(style).font.swfFont, style.size).textHeight;
        })
    );

    return (
        <div style={{ position: 'relative', width, height: Math.ceil(rows.length * lineHeight) + GUTTER * 2 }}>
            {rows.map((row, rowIndex) =>
                row
                    .filter((piece) => piece.text.trim())
                    .map((piece) => (
                        <NativeText
                            // biome-ignore lint/suspicious/noArrayIndexKey: a piece is placed by its row and x offset in one laid-out text.
                            key={`${rowIndex}:${piece.x}`}
                            background={null}
                            overrides={runStyle(piece.look)}
                            style={{ position: 'absolute', left: Math.round(piece.x), top: Math.round(rowIndex * lineHeight) }}
                            text={piece.text.replace(/\s+$/, '')}
                            textStyle="u_regular"
                        />
                    ))
            )}
        </div>
    );
};

interface ForumMessageTextProps {
    text: string;
    width: number;
    background: number;
}

/** MessageListView.initMessageText: the text of a message as blocks under each other, the quoted ones set in on grey. */
export const ForumMessageText: FC<ForumMessageTextProps> = ({ text, width, background }) => (
    <div className="octane-forum__message-blocks">
        {forumMessageBlocks(text).map((block, index) => {
            const lines = block.lines.map(forumTextRuns);
            const isStyled = lines.some((line) => line.some((run) => run.bold || run.italic || run.underline));
            const blockWidth = block.quote ? width - QUOTE_INSET * 2 : width;

            return (
                <div
                    // biome-ignore lint/suspicious/noArrayIndexKey: the blocks are consecutive parts of one message text.
                    key={index}
                    className={block.quote ? 'octane-forum__block is-quote' : 'octane-forum__block'}
                    style={{ width: blockWidth, marginLeft: block.quote ? QUOTE_INSET : 0, background: block.quote ? '#cccccc' : undefined }}
                >
                    {isStyled ? (
                        <ForumStyledLines lines={lines} width={blockWidth} />
                    ) : (
                        <NativeText
                            background={block.quote ? QUOTE_COLOR : background}
                            maxWidth={blockWidth}
                            overrides={flatText(12)}
                            text={lines.map((line) => line.map((run) => run.text).join('')).join('\n')}
                            textStyle="u_regular"
                        />
                    )}
                </div>
            );
        })}
    </div>
);
