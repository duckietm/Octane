import {
    AddLinkEventTracker,
    FloorHeightMapEvent,
    type ILinkEventTracker,
    RemoveLinkEventTracker,
    RoomEngineEvent,
    RoomId,
    RoomVisualizationSettingsEvent
} from '@octane/renderer';
import { type FC, Suspense, useEffect, useState } from 'react';
import { useMessageEvent, useOctaneEvent } from '../../hooks';
// A type import is erased, so naming the panel here adds no module edge: the editor still arrives
// only through the dynamic import in the loader.
import type { FloorplanEditorExternalSession, FloorplanRoomHeightMap, FloorplanRoomVisualization } from './FloorplanEditorPanel';
import { FloorplanEditorPanel } from './floorplanEditorPanelLoader';

type Props = {
    externalSession?: FloorplanEditorExternalSession;
};

/**
 * Listens for `floor-editor/` and for the room going away, and mounts the editor itself only while it
 * is open. This view stays mounted for everyone, so the links keep working; the editor's own code -
 * the reducer, the live preview, the window - is downloaded the first time a room owner opens it.
 *
 * The server sends the room's floor plan and its wall / floor thickness once, when the room is entered,
 * which is long before a lazily mounted editor exists. So this view keeps the last of both and hands
 * them to the editor, which loads them when it opens and again whenever the server sends new ones.
 */
export const FloorplanEditorView: FC<Props> = ({ externalSession }) => {
    const [roomVisible, setRoomVisible] = useState(false);
    const [heightMap, setHeightMap] = useState<FloorplanRoomHeightMap | null>(null);
    const [visualization, setVisualization] = useState<FloorplanRoomVisualization | null>(null);
    const isExternal = !!externalSession;

    useMessageEvent<FloorHeightMapEvent>(FloorHeightMapEvent, (event) => {
        if (isExternal) return;
        const parser = event.getParser();
        setHeightMap({ model: parser.model, wallHeight: parser.wallHeight });
    });

    useMessageEvent<RoomVisualizationSettingsEvent>(RoomVisualizationSettingsEvent, (event) => {
        if (isExternal) return;
        const parser = event.getParser();
        setVisualization({ thicknessWall: parser.thicknessWall, thicknessFloor: parser.thicknessFloor });
    });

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
            <FloorplanEditorPanel externalSession={externalSession} heightMap={heightMap} visualization={visualization} onHide={() => setRoomVisible(false)} />
        </Suspense>
    );
};
