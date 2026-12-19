import { type FC, useState } from 'react';
import { localizeWithFallback } from '../../../../api';
import { wiredUICutscenePage, wiredUIOptionInputName, wiredUIShownTitle } from '../../../../api/wired/WiredUI';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { sendWiredUIInput } from '../../../../hooks/wired/useWiredUIEvents';
import { selectCinematicControlled, useWiredCinematicStore } from '../../../../hooks/wired/wiredCinematicStore';
import type { IWiredUIWindow } from '../../../../hooks/wired/wiredUIStore';
import { HandheldWiredUICutsceneView } from './HandheldWiredUICutsceneView';
import { type WiredUICutsceneContent, WiredUICutsceneOptions } from './WiredUICutsceneOptions';

/**
 * The cutscene options window (AIR CutsceneWiredUIDialogView, wired_ui_cutscene_xml): a bar at the bottom of the screen,
 * at most 520 px wide, without a close button (raised above the bottom letterbox bar while a cinematic controls the camera). Up to five options show at once; more go four to a page with previous /
 * next. A click sends the option (its id, or its position); one at a time, and the page cannot change meanwhile.
 */
export const WiredUICutsceneView: FC<{ window: IWiredUIWindow }> = ({ window: uiWindow }) => {
    const isHandheld = useIsHandheld();
    const cinematic = useWiredCinematicStore(selectCinematicControlled);
    const [requestedPage, setRequestedPage] = useState(0);
    const { data } = uiWindow;
    const busy = !!uiWindow.pendingRequestId;
    const page = wiredUICutscenePage(data.options.length, requestedPage);
    const content: WiredUICutsceneContent = {
        title: wiredUIShownTitle(data),
        options: data.options.slice(page.start, page.end).map((option, offset) => ({ index: page.start + offset, option })),
        padding: page.padding,
        paged: page.paged,
        page: page.page,
        pageCount: page.pageCount,
        busy,
        previousLabel: localizeWithFallback('wired.ui.cutscene.previous', '\u2039  Previous').trim(),
        nextLabel: localizeWithFallback('wired.ui.cutscene.next', 'Next  \u203a').trim(),
        onChoose: (index) => sendWiredUIInput(data.furniId, wiredUIOptionInputName(data.options, index)),
        onPrevious: () => !busy && setRequestedPage(Math.max(0, page.page - 1)),
        onNext: () => !busy && setRequestedPage(Math.min(page.pageCount - 1, page.page + 1))
    };

    if (isHandheld) return <HandheldWiredUICutsceneView cinematic={cinematic} content={content} />;

    return (
        <NativeTextTree>
            <section aria-label={content.title} className={`octane-wired-ui-cutscene${cinematic ? ' is-cinematic' : ''}`} data-testid="wired-ui-cutscene">
                <h3 className="octane-wired-ui-cutscene__title">{content.title}</h3>
                <WiredUICutsceneOptions className="octane-wired-ui-cutscene" content={content} />
            </section>
        </NativeTextTree>
    );
};
