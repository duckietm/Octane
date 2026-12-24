import type { ComponentProps, FC, ReactNode } from 'react';
import type { HelpReportProgress } from '../../api/help/HelpReportProgress';
import { localizeWithFallback } from '../../api/utils/localizeWithFallback';
import { BaseButton } from '../../common/BaseButton';
import { DraggableWindow } from '../../common/draggable-window';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

/** A chevron drawn in the text colour: forward for a row that opens something, back for Back. */
export const HandheldHelpChevron: FC<{ back?: boolean }> = ({ back = false }) => (
    <svg aria-hidden="true" className="octane-handheld-help__chevron" viewBox="0 0 16 16">
        <path d={back ? 'M10 3 L5 8 L10 13' : 'M6 3 L11 8 L6 13'} />
    </svg>
);

export type HandheldHelpTone = 'primary' | 'secondary' | 'danger';

/** A 44 px pill of the help screens: green for going on, light for the way back, red for what is sent to the moderators. */
export const HandheldHelpButton: FC<ComponentProps<typeof BaseButton> & { tone?: HandheldHelpTone }> = ({ tone = 'secondary', className = '', ...props }) => (
    <BaseButton {...props} className={`octane-handheld-help__button ${typeof className === 'string' ? className : ''}`.trim()} data-tone={tone} />
);

/** "Step 2 of 5" and one segment per step, the steps done and the one on screen filled. */
export const HandheldHelpSteps: FC<{ progress: HelpReportProgress }> = ({ progress }) => (
    <div className="octane-handheld-help__steps" data-testid="help-steps">
        <span className="octane-handheld-help__steps-label">
            {localizeWithFallback('octane.handheld.help.step', 'Step %step% of %count%', ['step', 'count'], [String(progress.step), String(progress.count)])}
        </span>
        <span aria-hidden="true" className="octane-handheld-help__steps-track">
            {Array.from({ length: progress.count }, (_, index) => (
                <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: a segment is the step at that position of the report.
                    key={index}
                    className="octane-handheld-help__steps-segment"
                    data-state={index + 1 < progress.step ? 'done' : index + 1 === progress.step ? 'current' : 'next'}
                />
            ))}
        </span>
    </div>
);

interface HandheldHelpSheetProps {
    uniqueKey: string;
    title: string;
    onClose: () => void;
    /** Toolbar icon of the header. */
    icon?: string;
    className?: string;
    /** The step indicator of a report, under the header. */
    progress?: HelpReportProgress | null;
    children?: ReactNode;
}

/** A help window on a phone: the phone frame over the whole screen; its pages bring their own scrolling and bottom bar. */
export const HandheldHelpSheet: FC<HandheldHelpSheetProps> = ({
    uniqueKey,
    title,
    onClose,
    icon = 'icon-help',
    className = '',
    progress = null,
    children = null
}) => (
    <NativeTextTree>
        <DraggableWindow handheldSheet uniqueKey={uniqueKey}>
            <HandheldSheetFrame className={`octane-handheld-help ${className}`.trim()} icon={icon} title={title} onClose={onClose}>
                {progress && <HandheldHelpSteps progress={progress} />}
                {children}
            </HandheldSheetFrame>
        </DraggableWindow>
    </NativeTextTree>
);

interface HandheldHelpPageProps {
    title?: ReactNode;
    lead?: ReactNode;
    className?: string;
    testId?: string;
    /** The bar at the bottom; the main action goes last. */
    actions?: ReactNode;
    children?: ReactNode;
}

/** A page of a help sheet: its title and lead, the content scrolling, and the bar with its actions at the bottom. */
export const HandheldHelpPage: FC<HandheldHelpPageProps> = ({ title = null, lead = null, className = '', testId, actions = null, children = null }) => (
    <NativeTextTree>
        <div className={`octane-handheld-help__page ${className}`.trim()} data-testid={testId}>
            <div className="octane-handheld-help__scroll">
                {(title || lead) && (
                    <div className="octane-handheld-help__intro">
                        {title && <h2 className="octane-handheld-help__title">{title}</h2>}
                        {lead && <p className="octane-handheld-help__lead">{lead}</p>}
                    </div>
                )}
                <div className="octane-handheld-help__content">{children}</div>
            </div>
            {actions && <div className="octane-handheld-help__bar">{actions}</div>}
        </div>
    </NativeTextTree>
);
