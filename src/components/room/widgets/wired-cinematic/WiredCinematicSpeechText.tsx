import { type FC, Fragment, type ReactNode } from 'react';
import type { CinematicSpeechNode } from '../../../../api/wired/WiredCinematicSpeechMarkup';

const renderNodes = (nodes: readonly CinematicSpeechNode[], revealed: number): ReactNode[] =>
    nodes.map((node, index) => {
        const key = index;

        if (node.kind === 'break') return <br key={key} />;

        if (node.kind === 'element') {
            const Tag = node.tag;

            return (
                <Tag key={key} style={node.style}>
                    {renderNodes(node.children, revealed)}
                </Tag>
            );
        }

        const shown = Math.max(0, revealed - node.start);

        if (shown >= node.text.length) return <Fragment key={key}>{node.text}</Fragment>;

        return (
            <Fragment key={key}>
                {node.text.slice(0, shown)}
                <span style={{ visibility: 'hidden' }}>{node.text.slice(shown)}</span>
            </Fragment>
        );
    });

/**
 * A speech text with markup, its first `revealed` characters visible. The rest keeps its place unseen, so columns and
 * line breaks do not move while the text appears.
 */
export const WiredCinematicSpeechText: FC<{ nodes: readonly CinematicSpeechNode[]; revealed: number }> = ({ nodes, revealed }) => (
    <>{renderNodes(nodes, revealed)}</>
);
