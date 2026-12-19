import type { ComponentProps, FC, ReactNode } from 'react';
import { localizeWithFallback } from '../../../../../api/utils/localizeWithFallback';
import { BaseButton } from '../../../../../common/BaseButton';
import { DraggableWindow } from '../../../../../common/draggable-window';
import { HandheldCenterCard } from '../../../../../common/handheld/HandheldCenterCard';
import { HandheldSheetFrame } from '../../../../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';

/**
 * The pieces the small furni windows are made of on a phone (HandheldFurniDialogs.css): a centred card for the
 * questions, notes and reveals, a full-screen sheet with a bottom bar for the bigger ones (chest, earnings), 44 px pill
 * buttons (green for the main action, red for what removes or cancels) and a big picture for what comes out of a box.
 * The desktop views keep their state and packets and hand only data and handlers to these.
 */

export type HandheldFurniButtonTone = 'plain' | 'primary' | 'danger';

export const HandheldFurniButton: FC<ComponentProps<typeof BaseButton> & { tone?: HandheldFurniButtonTone }> = ({
    tone = 'plain',
    className = '',
    ...props
}) => <BaseButton {...props} className={`octane-handheld-fd__button is-${tone} ${typeof className === 'string' ? className : ''}`.trim()} />;

export interface HandheldFurniCardProps {
    title: string;
    onClose?: () => void;
    className?: string;
    icon?: ReactNode;
    actions?: ReactNode;
    testId?: string;
    children?: ReactNode;
}

/** A centred phone card (the shared HandheldCenterCard) in the furni dialogs' look. */
export const HandheldFurniCard: FC<HandheldFurniCardProps> = ({ className = '', ...props }) => (
    <HandheldCenterCard {...props} className={`octane-handheld-fd-card ${className}`.trim()} />
);

/** The big picture of a card: what is inside a box, a chest, a seed, on a soft glow. */
export const HandheldFurniHero: FC<{ className?: string; reveal?: boolean; children?: ReactNode }> = ({ className = '', reveal = false, children = null }) => (
    <div className={`octane-handheld-fd__hero${reveal ? ' is-reveal' : ''} ${className}`.trim()} data-testid="handheld-furni-hero">
        {children}
    </div>
);

export interface HandheldFurniSheetProps {
    uniqueKey: string;
    title: string;
    onClose: () => void;
    icon?: string;
    className?: string;
    testId?: string;
    headerExtra?: ReactNode;
    /** Back to the main page of the sheet; shown as a strip above the content. */
    onBack?: () => void;
    /** What the strip says beside Back (the page's name). */
    pageTitle?: string;
    actions?: ReactNode;
    children?: ReactNode;
}

/** A bigger furni window on a phone: the phone frame over the whole screen, its content scrolling, the actions in a bar at the bottom. */
export const HandheldFurniSheet: FC<HandheldFurniSheetProps> = (props) => {
    const {
        uniqueKey,
        title,
        onClose,
        icon = 'icon-inventory',
        className = '',
        testId,
        headerExtra = null,
        onBack,
        pageTitle = null,
        actions = null,
        children = null
    } = props;

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet uniqueKey={uniqueKey}>
                <HandheldSheetFrame
                    className={`octane-handheld-fd-sheet ${className}`.trim()}
                    headerExtra={headerExtra}
                    icon={icon}
                    title={title}
                    onClose={onClose}
                >
                    {onBack && (
                        <div className="octane-handheld-fd-sheet__strip">
                            <BaseButton className="octane-handheld-fd-sheet__back" onClick={onBack}>
                                <svg aria-hidden="true" viewBox="0 0 16 16">
                                    <path d="M10 3 L5 8 L10 13" />
                                </svg>
                                {localizeWithFallback('octane.handheld.furni_dialogs.back', 'Back')}
                            </BaseButton>
                            {pageTitle && <span className="octane-handheld-fd-sheet__page-title">{pageTitle}</span>}
                        </div>
                    )}
                    <div className="octane-handheld-fd-sheet__scroll" data-testid={testId}>
                        {children}
                    </div>
                    {actions && <div className="octane-handheld-fd-sheet__bar">{actions}</div>}
                </HandheldSheetFrame>
            </DraggableWindow>
        </NativeTextTree>
    );
};

/** A white rounded section of a sheet, with an optional small caption. */
export const HandheldFurniSection: FC<{ caption?: string; className?: string; children?: ReactNode }> = ({
    caption = null,
    className = '',
    children = null
}) => (
    <section className={`octane-handheld-fd-sheet__section ${className}`.trim()}>
        {caption && <span className="octane-handheld-fd-sheet__caption">{caption}</span>}
        {children}
    </section>
);
