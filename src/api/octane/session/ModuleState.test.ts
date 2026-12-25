import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Module-level `let` state outlives every window, room and player, so it is easy to leak from one session into the
 * next. A module that keeps something for the signed-in player registers with `onSessionReset`
 * (api/octane/session/SessionLifecycle.ts) and is fine. Everything else that keeps module-level state is listed here,
 * with why it may: new module-level state either registers with the session lifecycle or gets a line here (or becomes
 * a store in src/state).
 */
const ALLOWED: Record<string, string> = {
    'src/bootstrap.ts': 'the SSO ticket of this page load, read once at boot',
    'src/secure-assets.ts': 'the secure asset session of this page, renewed by its own TTL',
    'src/state/useSharedHook.tsx': 'the shared-hook registry itself',
    'src/api/octane/session/SessionLifecycle.ts': 'the session lifecycle itself (the signed-in player and the listeners)',
    'src/common/native-text/nativeTextEnabled.ts': 'a test override of the native-text switch',
    'src/common/native-text/CanvasSpacedText.ts': 'one measuring canvas context, created lazily',
    'src/components/catalog/admin/studio/CatalogStudioOperationId.ts': 'an id counter',
    'src/components/mod-tools/views/EvidenceChatlogList.tsx': 'an id counter',
    'src/hooks/catalog/useCatalogProductMetadata.ts': 'an id counter',
    'src/hooks/chat-history/useChatHistory.ts': 'id counters',
    'src/hooks/notification/hotelAlertToastStore.ts': 'an id counter',
    'src/hooks/mod-tools/modAlertStore.ts': 'an id counter',
    'src/api/notification/SimpleAlertCounter.ts': 'a counter callers compare before and after a check',
    'src/components/catalog/views/page/layout/marketplace/MarketplacePostOfferView.tsx': 'a double-post lock that releases itself after 5 s',
    'src/components/groups/views/forums/GroupForumComposeView.tsx': 'the forum post cooldown of this page',
    'src/components/floorplan-editor/views/FloorplanAirPreview.tsx': 'the tile pictures, loaded once',
    'src/components/login/loadTurnstileScript.ts': 'the Turnstile script, loaded once',
    'src/hooks/catalog/useCatalogQueries.ts': 'the query client the catalogue is bound to (cleared on logout by useCatalogEffects)',
    'src/hooks/groups/useGroupMemberRemoval.ts': 'a removal transaction that checks the session itself (epoch and session user id)',
    'src/api/badges/CustomBadgeApi.ts': 'the custom badge texts, loaded once',
    'src/api/user/profileCustomization.ts': "the hotel's profile customisation lists (config, the same for every player)",
    'src/api/auth/ssoTokenExchange.ts': 'the SSO exchange in flight (auth, cleared by its own flow)',
    'src/api/auth/passwordReset.ts': 'the password reset token of this page load',
    'src/api/auth/accessToken.ts': 'the access token (auth, replaced on every login)',
    'src/api/handheld/handheldWatcher.ts': 'the one viewport watcher',
    'src/api/youtube/YouTubeRoomState.ts': 'set by every room the player enters',
    'src/api/room/roomMouseHiding.ts': 'the :hidemouse toggle of this page',
    'src/api/room/widgets/ChooserSelectionVisualizer.ts': 'the animation frame of the chooser highlight on screen',
    'src/api/room/widgets/ChatBubbleUtilities.ts': 'the placeholder head, the same picture for every figure still loading',
    'src/api/wired/WiredSelectionVisualizer.ts': 'the wired editor on screen: its open box, the pick list being edited and the dual picking mode',
    'src/api/octane/room/DispatchHandheldTouchEvent.ts': 'pointer input state between two touch events',
    'src/api/octane/room/DispatchTouchEvent.ts': 'pointer input state between two touch events (double tap)',
    'src/api/octane/room/DispatchMouseEvent.ts': 'pointer input state between two mouse events (double click)',
    'src/api/octane/habboPages.ts': 'the language the Habbo pages were loaded in',
    'src/api/utils/SanitizeHtml.ts': 'which sanitiser hooks are installed',
    'src/api/utils/PlaySound.ts': 'whether the browser allowed sound after a first gesture',
    'src/api/utils/emojiShortcodes.ts': 'the emoji tables, loaded once'
};

const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);

        if (statSync(path).isDirectory()) return walk(path);

        return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith('.mock.ts') ? [path] : [];
    });

describe('module-level state', () => {
    const files = walk('src').map((path) => path.split('\\').join('/'));
    const withState = files.filter((path) => /^let /m.test(readFileSync(path, 'utf8')));

    it('is per-player state that ends with the session, or listed here with its reason', () => {
        const unexplained = withState.filter((path) => !ALLOWED[path] && !readFileSync(path, 'utf8').includes('onSessionReset('));

        expect(unexplained).toEqual([]);
    });

    it('lists no file that no longer keeps any', () => {
        expect(Object.keys(ALLOWED).filter((path) => !withState.includes(path))).toEqual([]);
    });
});
