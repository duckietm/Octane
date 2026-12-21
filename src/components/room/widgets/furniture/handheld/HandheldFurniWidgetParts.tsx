import type { ComponentProps, CSSProperties, FC, ReactNode } from 'react';
import { Slider } from '../../../../../common';
import { BaseButton } from '../../../../../common/BaseButton';
import { Checkbox } from '../../../../../common/Checkbox';
import { DraggableWindow } from '../../../../../common/draggable-window';
import { HandheldInfoDrawer } from '../../../../../common/handheld/HandheldInfoDrawer';
import { HandheldSheetFrame, type HandheldSheetTab } from '../../../../../common/handheld/HandheldSheetFrame';

/*
 * The shared parts of the phone furniture widgets (HandheldFurniWidgets.css):
 *   tools you use while looking at the room (dimmer, background toner, stack height, area hide) are a low dark-glass
 *   panel over the toolbar strip, a panel at the right edge on its side (HandheldFurniToolPanel, on the drawer shell);
 *   content windows (video, playlist, photo, crafting) are sheets in the phone frame with a bottom action bar
 *   (HandheldFurniSheet); short questions are centred cards (common/handheld/HandheldCenterCard).
 */

export type HandheldFurniTone = 'primary' | 'danger' | 'warning' | 'plain';

interface HandheldFurniButtonProps extends ComponentProps<typeof BaseButton> {
    tone?: HandheldFurniTone;
}

/** A 44 px pill: green for the main action, red for what switches off or takes away. */
export const HandheldFurniButton: FC<HandheldFurniButtonProps> = ({ tone = 'plain', className = '', ...rest }) => (
    <BaseButton {...rest} className={`octane-handheld-fw__button ${className}`.trim()} data-tone={tone} />
);

interface HandheldFurniToolPanelProps {
    /** Names the tool for its own rules (`octane-handheld-fw-tool--<tool>`). */
    tool: string;
    title: string;
    subtitle?: ReactNode;
    picture?: ReactNode;
    onClose: () => void;
    /** The row of buttons pinned under the controls. */
    actions?: ReactNode;
    children?: ReactNode;
}

/** A room tool on a phone: the drawer shell as a low glass panel, the controls in it and the actions pinned below. */
export const HandheldFurniToolPanel: FC<HandheldFurniToolPanelProps> = ({
    tool,
    title,
    subtitle = null,
    picture = null,
    onClose,
    actions = null,
    children = null
}) => (
    <HandheldInfoDrawer
        actions={actions ? <div className="octane-handheld-fw__actions">{actions}</div> : null}
        className={`octane-handheld-fw-tool octane-handheld-fw-tool--${tool}`}
        details={children ? <div className="octane-handheld-fw">{children}</div> : null}
        label={title}
        picture={picture}
        subtitle={subtitle}
        title={title}
        onClose={onClose}
    />
);

interface HandheldFurniSliderProps {
    label: string;
    /** What the value reads as beside the label (a percentage, a height). */
    valueText: string;
    min: number;
    max: number;
    step: number;
    value: number;
    onChange: (value: number) => void;
    /** A track painted by the caller (the toner's colour ramps); the fill of the value otherwise. */
    trackStyle?: CSSProperties;
    disabled?: boolean;
}

/** A labelled slider with a finger-sized round knob on a thick track. */
export const HandheldFurniSlider: FC<HandheldFurniSliderProps> = ({ label, valueText, min, max, step, value, onChange, trackStyle, disabled = false }) => {
    const fill = max > min ? Math.round(((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 1000) / 10 : 0;

    return (
        <div className="octane-handheld-fw__slider-row" data-painted={trackStyle ? '' : undefined}>
            <div className="octane-handheld-fw__slider-head">
                <span className="octane-handheld-fw__label">{label}</span>
                <span className="octane-handheld-fw__value">{valueText}</span>
            </div>
            <Slider
                bare
                className="octane-handheld-fw__slider"
                disabled={disabled}
                max={max}
                min={min}
                step={step}
                style={{ '--hh-fill': `${fill}%` } as CSSProperties}
                thumbAriaLabel={label}
                trackStyle={trackStyle}
                value={value}
                onChange={(next) => onChange(next as number)}
            />
        </div>
    );
};

interface HandheldFurniCheckRowProps {
    label: string;
    hint?: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
}

/** A 44 px row that toggles its box anywhere it is tapped. */
export const HandheldFurniCheckRow: FC<HandheldFurniCheckRowProps> = ({ label, hint, checked, disabled = false, onChange }) => (
    <label className="octane-handheld-fw__check" data-locked={disabled || undefined}>
        <Checkbox checked={checked} disabled={disabled} onCheckedChange={(next) => onChange(next)} />
        <span className="octane-handheld-fw__check-text">
            <span>{label}</span>
            {hint && <span className="octane-handheld-fw__check-hint">{hint}</span>}
        </span>
    </label>
);

interface HandheldFurniSheetProps {
    /** Names the widget for its own rules (`octane-handheld-fw-sheet--<sheet>`). */
    sheet: string;
    uniqueKey: string;
    icon: string;
    title: string;
    onClose: () => void;
    tabs?: HandheldSheetTab[];
    activeTab?: string | null;
    onTab?: (id: string) => void;
    /** The buttons along the lower edge; the main one goes last. */
    bar?: ReactNode;
    children?: ReactNode;
}

/** A content window on a phone: the phone frame as a sheet, its content scrolling, its actions in a bar at the bottom. */
export const HandheldFurniSheet: FC<HandheldFurniSheetProps> = ({
    sheet,
    uniqueKey,
    icon,
    title,
    onClose,
    tabs,
    activeTab = null,
    onTab,
    bar = null,
    children = null
}) => (
    <DraggableWindow handheldSheet uniqueKey={uniqueKey}>
        <HandheldSheetFrame
            activeTab={activeTab}
            className={`octane-handheld-fw-sheet octane-handheld-fw-sheet--${sheet}`}
            icon={icon}
            tabs={tabs}
            tabsLabel={title}
            title={title}
            onClose={onClose}
            onTab={onTab}
        >
            <div className="octane-handheld-fw-sheet__content">{children}</div>
            {bar && <div className="octane-handheld-fw-sheet__bar">{bar}</div>}
        </HandheldSheetFrame>
    </DraggableWindow>
);
