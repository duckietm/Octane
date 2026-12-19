import type { FC } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../../../api';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { HandheldFurniButton, HandheldFurniCheckRow, HandheldFurniToolPanel } from './HandheldFurniWidgetParts';

export interface HandheldAreaHideViewProps {
    isOn: boolean;
    /** Waiting for the area to be dragged over the room. */
    selecting: boolean;
    wallItems: boolean;
    inverted: boolean;
    invisibility: boolean;
    optionsDisabled: boolean;
    selectDisabled: boolean;
    clearDisabled: boolean;
    onSelect: () => void;
    onStopSelecting: () => void;
    onClear: () => void;
    onWallItems: (value: boolean) => void;
    onInverted: (value: boolean) => void;
    onInvisibility: (value: boolean) => void;
    onToggle: () => void;
    onClose: () => void;
}

const AreaIcon: FC = () => (
    <svg aria-hidden="true" className="octane-handheld-fw__area-icon" viewBox="0 0 24 24">
        <path d="M12 3 L22 9 L12 15 L2 9 Z" />
        <path d="M12 7 L16 9.4 L12 11.8 L8 9.4 Z" />
    </svg>
);

/**
 * The area hider on a phone: a glass panel over the toolbar strip (at the right edge on its side) with the area
 * (select / clear), the three options as 44 px rows with their explanations, and On/Off pinned below; the selection and
 * the options lock while the area is hidden, as on the desktop. While an area is being chosen the panel shrinks to a
 * bar that says so, its "Done" bringing the panel back, so the whole room is free for the finger.
 */
export const HandheldAreaHideView: FC<HandheldAreaHideViewProps> = ({
    isOn,
    selecting,
    wallItems,
    inverted,
    invisibility,
    optionsDisabled,
    selectDisabled,
    clearDisabled,
    onSelect,
    onStopSelecting,
    onClear,
    onWallItems,
    onInverted,
    onInvisibility,
    onToggle,
    onClose
}) => {
    const title = LocalizeText('widget.areahide.title');

    if (selecting)
        return (
            <NativeTextTree>
                <HandheldFurniToolPanel
                    actions={
                        <HandheldFurniButton tone="primary" onClick={onStopSelecting}>
                            {localizeWithFallback('octane.handheld.window.peek_done', 'Done')}
                        </HandheldFurniButton>
                    }
                    picture={<AreaIcon />}
                    subtitle={localizeWithFallback('octane.handheld.window.pick_area', 'Drag over the room to choose the area')}
                    title={title}
                    tool="area-pick"
                    onClose={onClose}
                />
            </NativeTextTree>
        );

    return (
        <NativeTextTree>
            <HandheldFurniToolPanel
                actions={
                    <HandheldFurniButton tone={isOn ? 'danger' : 'primary'} onClick={onToggle}>
                        {LocalizeText(isOn ? 'widget.areahide.button.off' : 'widget.areahide.button.on')}
                    </HandheldFurniButton>
                }
                picture={<AreaIcon />}
                subtitle={isOn ? localizeWithFallback('octane.handheld.furni_widgets.area_hidden', 'The area is hidden') : undefined}
                title={title}
                tool="area-hide"
                onClose={onClose}
            >
                <section className="octane-handheld-fw__section" data-dimmed={isOn || undefined}>
                    <h3 className="octane-handheld-fw__heading">{LocalizeText('widget.areahide.area_selection')}</h3>
                    <p className="octane-handheld-fw__hint">{LocalizeText('widget.areahide.area_selection.info')}</p>
                    <div className="octane-handheld-fw__row">
                        <HandheldFurniButton disabled={selectDisabled} tone="primary" onClick={onSelect}>
                            {LocalizeText('widget.areahide.area_selection.select')}
                        </HandheldFurniButton>
                        <HandheldFurniButton disabled={clearDisabled} onClick={onClear}>
                            {LocalizeText('widget.areahide.area_selection.clear')}
                        </HandheldFurniButton>
                    </div>
                </section>
                <section className="octane-handheld-fw__section" data-dimmed={isOn || undefined}>
                    <h3 className="octane-handheld-fw__heading">{LocalizeText('widget.areahide.options')}</h3>
                    <HandheldFurniCheckRow
                        checked={wallItems}
                        disabled={optionsDisabled}
                        label={LocalizeText('widget.areahide.options.wallitems')}
                        onChange={onWallItems}
                    />
                    <HandheldFurniCheckRow
                        checked={inverted}
                        disabled={optionsDisabled}
                        hint={LocalizeText('widget.areahide.options.invert.info')}
                        label={LocalizeText('widget.areahide.options.invert')}
                        onChange={onInverted}
                    />
                    <HandheldFurniCheckRow
                        checked={invisibility}
                        disabled={optionsDisabled}
                        hint={LocalizeText('widget.areahide.options.invisibility.info')}
                        label={LocalizeText('widget.areahide.options.invisibility')}
                        onChange={onInvisibility}
                    />
                </section>
            </HandheldFurniToolPanel>
        </NativeTextTree>
    );
};
