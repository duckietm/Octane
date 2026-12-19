import type { FC } from 'react';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { type WiredUICutsceneContent, WiredUICutsceneOptions } from './WiredUICutsceneOptions';

/**
 * The cutscene options on a phone (HandheldWiredUI.css): a glass bar above the composer, as wide as the screen allows,
 * its options as 44 px tiles and the pager as pills. WiredUICutsceneView keeps the page and the inputs.
 */
export const HandheldWiredUICutsceneView: FC<{ content: WiredUICutsceneContent; cinematic?: boolean }> = ({ content, cinematic = false }) => (
    <NativeTextTree>
        <section
            aria-label={content.title}
            className={`octane-handheld-wired-ui-bar${cinematic ? ' is-cinematic' : ''}`}
            data-testid="handheld-wired-ui-cutscene"
        >
            <h3 className="octane-handheld-wired-ui-bar__title">{content.title}</h3>
            <WiredUICutsceneOptions className="octane-handheld-wired-ui-bar" content={content} />
        </section>
    </NativeTextTree>
);
