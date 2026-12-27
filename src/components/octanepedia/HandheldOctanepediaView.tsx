import type { FC, Ref } from 'react';
import { DraggableWindow } from '../../common/draggable-window';
import { HtmlContent } from '../../common/HtmlContent';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';

export interface HandheldOctanepediaViewProps {
    /** The page's title, from its first line. */
    title: string;
    /** The page's html as it was fetched: it is sanitized where it is rendered. */
    html: string;
    /** The element OctanepediaView watches for link clicks (they open in a new page). */
    pageRef: Ref<HTMLDivElement>;
    onClose: () => void;
}

/**
 * A help page (habbopages) on a phone: a sheet in the Octane handheld look (HandheldClub.css) with the page's title in the
 * header and its html on white, readable size, scrolling on its own; on its side it keeps a readable width in the middle.
 * The page's own width and height (its first line) are left to the desktop window. OctanepediaView keeps the link
 * tracker, the fetch and the link clicks; this view only lays the page out.
 */
export const HandheldOctanepediaView: FC<HandheldOctanepediaViewProps> = ({ title, html, pageRef, onClose }) => (
    <DraggableWindow handheldSheet uniqueKey="octanepedia">
        <HandheldSheetFrame className="octane-handheld-page octanepedia octane-handheld-pedia" icon="icon-help" title={title} onClose={onClose}>
            <div className="octane-handheld-page__layout is-single">
                <div className="octane-handheld-page__scroll octane-handheld-pedia__scroll">
                    <HtmlContent
                        html={html}
                        policy="page"
                        render={<div ref={pageRef} className="octanepedia__page octane-handheld-pedia__page" data-testid="octanepedia-page" />}
                    />
                </div>
            </div>
        </HandheldSheetFrame>
    </DraggableWindow>
);
