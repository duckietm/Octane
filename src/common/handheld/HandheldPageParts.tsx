import type { CSSProperties, FC, ReactNode } from 'react';
import { localizeWithFallback } from '../../api/utils/localizeWithFallback';
import { BaseButton } from '../BaseButton';
import { Checkbox } from '../Checkbox';

/**
 * Small building blocks of the phone pages that live in one sheet (quests, daily tasks, the account / translation /
 * Discord settings, the guide tool), styled by HandheldLeftovers.css in the Octane handheld look: the pill that goes
 * back, a progress bar, a chevron, a 44 px button and the bar of actions at the bottom of a page.
 */

/** A progress bar: the share done (0..1) as `--hh-fill`. */
export const HandheldProgressBar: FC<{ ratio: number; className?: string; label?: string }> = ({ ratio, className = '', label }) => {
    const share = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0));

    return (
        <span
            aria-label={label}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={Math.round(share * 100)}
            className={`octane-handheld-page__bar ${className}`.trim()}
            role="progressbar"
            style={{ '--hh-fill': `${Math.round(share * 100)}%` } as CSSProperties}
        >
            <span className="octane-handheld-page__bar-fill" />
        </span>
    );
};

export const HandheldChevron: FC<{ back?: boolean }> = ({ back = false }) => (
    <svg aria-hidden="true" className="octane-handheld-page__chevron" viewBox="0 0 16 16">
        <path d={back ? 'M10 3 L5 8 L10 13' : 'M6 3 L11 8 L6 13'} />
    </svg>
);

/** The pill above a page that goes back to the list (upright; on its side the list stays beside the page). */
export const HandheldBackButton: FC<{ onClick: () => void; label?: string; disabled?: boolean }> = ({ onClick, label, disabled = false }) => (
    <BaseButton className="octane-handheld-page__back" data-testid="handheld-page-back" disabled={disabled} type="button" onClick={onClick}>
        <HandheldChevron back />
        <span>{label ?? localizeWithFallback('generic.back', 'Back')}</span>
    </BaseButton>
);

export type HandheldButtonTone = 'primary' | 'danger' | 'quiet' | 'plain';

export interface HandheldPageButtonProps {
    tone?: HandheldButtonTone;
    disabled?: boolean;
    onClick: () => void;
    className?: string;
    testId?: string;
    'aria-label'?: string;
    children?: ReactNode;
}

/** A 44 px pill: green for the one thing a page is for, red for what ends something, white for the rest. */
export const HandheldPageButton: FC<HandheldPageButtonProps> = ({ tone = 'plain', disabled = false, onClick, className = '', testId, children, ...rest }) => (
    <BaseButton
        aria-label={rest['aria-label']}
        className={`octane-handheld-page__button is-${tone} ${className}`.trim()}
        data-testid={testId}
        disabled={disabled}
        type="button"
        onClick={onClick}
    >
        {children}
    </BaseButton>
);

/** The actions of a page, in a bar at its bottom (above the keyboard and the safe area). */
export const HandheldActionBar: FC<{ children?: ReactNode; className?: string }> = ({ children, className = '' }) => (
    <div className={`octane-handheld-page__actions ${className}`.trim()}>{children}</div>
);

export interface HandheldCheckRowProps {
    label: string;
    hint?: string;
    checked: boolean;
    disabled?: boolean;
    testId?: string;
    onChange: (checked: boolean) => void;
}

/** A check box with its text as one 48 px row; the whole row takes the finger. */
export const HandheldCheckRow: FC<HandheldCheckRowProps> = ({ label, hint, checked, disabled = false, testId, onChange }) => (
    <label className="octane-handheld-page__row" data-disabled={disabled ? '' : undefined} data-testid={testId}>
        <Checkbox checked={checked} disabled={disabled} onCheckedChange={onChange} />
        <span className="octane-handheld-page__row-text">
            <span className="octane-handheld-page__row-title">{label}</span>
            {!!hint && <span className="octane-handheld-page__row-hint">{hint}</span>}
        </span>
    </label>
);
