import { AddLinkEventTracker, type ILinkEventTracker, RemoveLinkEventTracker, RoomEngineEvent, RoomId } from '@octane/renderer';
import { type FC, Suspense, useEffect, useState } from 'react';
import { useOctaneEvent } from '../../hooks';
// A type import is erased, so naming the panel here adds no module edge: the editor still arrives
// only through the dynamic import in the loader.
import type { FloorplanEditorExternalSession } from './FloorplanEditorPanel';
import { FloorplanEditorPanel } from './floorplanEditorPanelLoader';

type Props = {
    externalSession?: FloorplanEditorExternalSession;
};

/**
 * Listens for `floor-editor/` and for the room going away, and mounts the editor itself only while it
 * is open. This view stays mounted for everyone, so the links keep working; the editor's own code -
 * the reducer, the live preview, the window - is downloaded the first time a room owner opens it.
 */
export const FloorplanEditorView: FC<Props> = ({ externalSession }) => {
    const [roomVisible, setRoomVisible] = useState(false);
    const isExternal = !!externalSession;

    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.DISPOSED, (event) => {
        // A closed inventory/catalog preview disposes its own room; only leaving the real room hides the editor.
        if (RoomId.isRoomPreviewerId(event.roomId)) return;
        if (!isExternal) setRoomVisible(false);
    });

    useEffect(() => {
        if (isExternal) return;

        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setRoomVisible(true);
                        return;
                    case 'hide':
                        setRoomVisible(false);
                        return;
                    case 'toggle':
                        setRoomVisible((v) => !v);
                        return;
                }
            },
            eventUrlPrefix: 'floor-editor/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [isExternal]);

    if (!isExternal && !roomVisible) return null;

    return (
        <Suspense fallback={null}>
            <FloorplanEditorPanel externalSession={externalSession} onHide={() => setRoomVisible(false)} />
        </Suspense>
    );
};
