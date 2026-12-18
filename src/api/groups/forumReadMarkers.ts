import { UpdateForumReadMarkerEntry, UpdateForumReadMarkerMessageComposer } from '@octane/renderer';
import { SendMessageComposer } from '../octane/SendMessageComposer';
import { onSessionReset } from '../octane/session/SessionLifecycle';
import { ForumReadMarkerQueue } from './ForumReadMarkerQueue';

/** The one queue the forum window sends its read markers through. */
export const forumReadMarkers = new ForumReadMarkerQueue((markers) =>
    SendMessageComposer(
        new UpdateForumReadMarkerMessageComposer(...markers.map((marker) => new UpdateForumReadMarkerEntry(marker.groupId, marker.messageId, marker.read)))
    )
);

// Markers still waiting belong to the player who read them.
onSessionReset(() => forumReadMarkers.reset());
