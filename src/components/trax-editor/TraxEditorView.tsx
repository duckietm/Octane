import { AddLinkEventTracker, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { type FC, Suspense, useEffect, useState } from 'react';
import { TraxEditorPanel } from './traxEditorPanelLoader';

/**
 * Listens for `trax-editor/` and mounts the machine itself only while it is open. This view stays
 * mounted for everyone so the links keep working; the editor's own code - the grid, the rack, the
 * playback - is downloaded the first time it is opened.
 *
 * Hiding unmounts the panel, and the panel already stops the playhead, the preview and the sample
 * preview when it unmounts, so closing still silences it.
 */
export const TraxEditorView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                }
            },
            eventUrlPrefix: 'trax-editor/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    if (!isVisible) return null;

    return (
        <Suspense fallback={null}>
            <TraxEditorPanel onHide={() => setIsVisible(false)} />
        </Suspense>
    );
};
