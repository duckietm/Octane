import { Menu } from '@base-ui/react/menu';
import { type CSSProperties, type FC, type MouseEvent, type ReactNode, useState } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../api';
import type { HandheldPeekOptions } from '../../../api/handheld/handheldPeek';
import { BaseButton } from '../../../common/BaseButton';
import { DraggableWindow } from '../../../common/draggable-window/DraggableWindow';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';

/** A row of the quick menu (the desktop's ≡ list); null is a gap between groups. */
export interface HandheldWiredEditorMenuItem {
    id: string;
    label: string;
    disabled: boolean;
    onClick: () => void;
    /** Set for the one row that is a switch (paste into other wired). */
    checked?: boolean;
    tooltip?: string;
}

export interface HandheldWiredEditorTools {
    /** Puts the sheet aside so furni are tapped in the room; the bar at the top counts them and brings it back. */
    startPicking: () => void;
}

export interface HandheldWiredEditorViewProps {
    /** The box's own name (without its kind). */
    title: string;
    /** "Effect", "Trigger"...: the part of the furni name before the colon. */
    kind: string;
    /** The type icon of the holder (trigger, condition, effect, extra, selector, variable). */
    icon: string | null;
    /** The box's header button (apply snapshot, view logs...), when it has one. */
    headerButton?: { label: string; onClick: () => void } | null;
    menuItems: ReadonlyArray<HandheldWiredEditorMenuItem | null>;
    canSave: boolean;
    onSave: () => void;
    onClose: () => void;
    /** The wired style's custom properties, for the controls that read them. */
    styleVariables?: CSSProperties;
    /** The class names the per-type controls' rules are scoped to (octane-wired + style). */
    bodyClassName: string;
    /** The box picks furni: the count on the bar and the limit. */
    pickCount: number;
    pickLimit: number;
    /** The box asked the room for an area: the sheet is aside until it is chosen (or Done ends it). */
    areaPicking: boolean;
    onEndAreaPick?: () => void;
    children: (tools: HandheldWiredEditorTools) => ReactNode;
}

type Aside = 'pick' | 'look' | null;

/** The selection toggles of the source rows choose which pick list the room fills; on a phone they also open the room for it. */
const SELECTION_TOGGLE = '.octane-wired__selection-toggle';

/**
 * A wired box's settings on a phone: a sheet docked at the bottom over the room (at the right on its side), so the room
 * stays in view above it. The header carries the box's type icon and name, the eye that shows the whole room, the quick
 * menu as a finger-sized list and close; the box's own controls scroll in the cream body (restyled by
 * HandheldWiredEditor.css) and Save / Cancel stay in a bar at the bottom. Picking furni puts the sheet aside behind the
 * bar at the top of the screen ("Tap furni in the room", the count, Done); the sheet stays mounted all that time, so every
 * typed value is kept. Every handler is the desktop window's own (WiredBaseView).
 */
export const HandheldWiredEditorView: FC<HandheldWiredEditorViewProps> = (props) => {
    const {
        title,
        kind,
        icon,
        headerButton = null,
        menuItems,
        canSave,
        onSave,
        onClose,
        styleVariables,
        bodyClassName,
        pickCount,
        pickLimit,
        areaPicking,
        onEndAreaPick,
        children
    } = props;
    const [aside, setAside] = useState<Aside>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const startPicking = () => {
        setIsMenuOpen(false);
        setAside('pick');
    };

    const pickedHint =
        pickLimit > 0
            ? localizeWithFallback(
                  'octane.handheld.wired_editor.pick_hint_limit',
                  'Tap furni in the room · %count% / %limit% picked',
                  ['count', 'limit'],
                  [String(pickCount), String(pickLimit)]
              )
            : localizeWithFallback('octane.handheld.wired_editor.pick_hint', 'Tap furni in the room · %count% picked', ['count'], [String(pickCount)]);

    const peek: HandheldPeekOptions | undefined = areaPicking
        ? {
              label: title,
              hint: localizeWithFallback('octane.handheld.wired.pick_area', 'Drag over the room to choose the area'),
              forced: true,
              onReturn: onEndAreaPick
          }
        : aside
          ? { label: title, hint: aside === 'pick' ? pickedHint : undefined, forced: true, onReturn: () => setAside(null) }
          : undefined;

    // A source row's selection toggle did its own work first (bubbling comes after it); the room then opens for the picks.
    const onBodyClick = (event: MouseEvent<HTMLElement>) => {
        const toggle = (event.target as HTMLElement | null)?.closest?.(SELECTION_TOGGLE) as HTMLButtonElement | null;

        if (toggle && !toggle.disabled) startPicking();
    };

    // A hint the row above already gave (copy and paste share one) is not repeated.
    const hints = menuItems.map((item, index) => (item?.tooltip && item.tooltip !== menuItems[index - 1]?.tooltip ? item.tooltip : null));
    const showRoom = localizeWithFallback('octane.handheld.window.peek', 'Show the room');
    const menuLabel = localizeWithFallback('wiredfurni.params.menu', 'Menu');

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet handheldPeek={peek} uniqueKey="octane-wired">
                <section aria-label={title} className="octane-handheld-sheet octane-wired-phone" data-testid="wired-phone-sheet">
                    <header className="octane-handheld-sheet__caption octane-wired-phone__caption">
                        {icon && <img alt="" className="octane-wired-phone__icon" draggable={false} src={icon} />}
                        <span className="octane-wired-phone__heading">
                            {!!kind && <span className="octane-wired-phone__kind">{kind}</span>}
                            <span className="octane-handheld-sheet__title octane-wired-phone__title">{title}</span>
                        </span>
                        <BaseButton
                            aria-label={showRoom}
                            className="octane-handheld-sheet__caption-button octane-wired-phone__look"
                            onClick={() => setAside('look')}
                        >
                            <svg aria-hidden="true" viewBox="0 0 16 16">
                                <path d="M1.5 8 C3.5 4.5 5.6 3 8 3 C10.4 3 12.5 4.5 14.5 8 C12.5 11.5 10.4 13 8 13 C5.6 13 3.5 11.5 1.5 8 Z" />
                                <circle cx="8" cy="8" r="2.2" />
                            </svg>
                        </BaseButton>
                        <Menu.Root open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                            <Menu.Trigger aria-label={menuLabel} className="octane-handheld-sheet__caption-button octane-wired-phone__menu-toggle">
                                <svg aria-hidden="true" viewBox="0 0 16 16">
                                    <path d="M3 4.5 H13 M3 8 H13 M3 11.5 H13" />
                                </svg>
                            </Menu.Trigger>
                            {/* An action sheet over the whole screen (HandheldWiredEditor.css places it at the bottom, or at the right on its side). */}
                            <Menu.Portal>
                                <Menu.Backdrop className="octane-wired-phone__menu-backdrop" />
                                <Menu.Positioner align="end" className="octane-wired-phone__menu-positioner" side="bottom" sideOffset={4}>
                                    <Menu.Popup aria-label={menuLabel} className="octane-wired-phone__menu">
                                        {menuItems.map((item, index) =>
                                            item ? (
                                                item.checked === undefined ? (
                                                    <Menu.Item
                                                        key={item.id}
                                                        className="octane-wired-phone__menu-item"
                                                        data-id={item.id}
                                                        disabled={item.disabled}
                                                        nativeButton
                                                        render={<BaseButton type="button" />}
                                                        onClick={() => item.onClick()}
                                                    >
                                                        <span className="octane-wired-phone__menu-label">{item.label}</span>
                                                        {!!hints[index] && <span className="octane-wired-phone__menu-hint">{hints[index]}</span>}
                                                    </Menu.Item>
                                                ) : (
                                                    <Menu.CheckboxItem
                                                        key={item.id}
                                                        checked={item.checked}
                                                        className="octane-wired-phone__menu-item is-switch"
                                                        closeOnClick={false}
                                                        data-id={item.id}
                                                        disabled={item.disabled}
                                                        nativeButton
                                                        render={<BaseButton type="button" />}
                                                        onCheckedChange={() => item.onClick()}
                                                    >
                                                        <span className="octane-wired-phone__menu-label">{item.label}</span>
                                                        {!!hints[index] && <span className="octane-wired-phone__menu-hint">{hints[index]}</span>}
                                                        <span aria-hidden="true" className={`octane-wired-phone__switch${item.checked ? ' is-on' : ''}`} />
                                                    </Menu.CheckboxItem>
                                                )
                                            ) : (
                                                // biome-ignore lint/suspicious/noArrayIndexKey: a gap is a null entry of the menu list; its place between two groups is all it has
                                                <div key={`gap-${index}`} className="octane-wired-phone__menu-gap" />
                                            )
                                        )}
                                    </Menu.Popup>
                                </Menu.Positioner>
                            </Menu.Portal>
                        </Menu.Root>
                        <BaseButton aria-label={LocalizeText('generic.close')} className="octane-handheld-sheet__caption-button is-close" onClick={onClose}>
                            <svg aria-hidden="true" viewBox="0 0 16 16">
                                <path d="M4 4 L12 12 M12 4 L4 12" />
                            </svg>
                        </BaseButton>
                    </header>
                    {/* biome-ignore lint/a11y/useKeyWithClickEvents: the selection toggles inside are the buttons; the body only starts the picking after a tap on one */}
                    <main className={`octane-handheld-sheet__body octane-wired-phone__body ${bodyClassName}`} style={styleVariables} onClick={onBodyClick}>
                        {headerButton && (
                            <div className="octane-wired-phone__strip">
                                <BaseButton className="octane-wired-phone__chip" onClick={headerButton.onClick}>
                                    {headerButton.label}
                                </BaseButton>
                            </div>
                        )}
                        <div className="octane-wired-phone__scroll">{children({ startPicking })}</div>
                    </main>
                    <footer className="octane-wired-phone__actions">
                        <BaseButton className="octane-wired-phone__button is-save" disabled={!canSave} onClick={onSave}>
                            {LocalizeText('wiredfurni.ready')}
                        </BaseButton>
                        <BaseButton className="octane-wired-phone__button is-cancel" onClick={onClose}>
                            {LocalizeText('cancel')}
                        </BaseButton>
                    </footer>
                </section>
            </DraggableWindow>
        </NativeTextTree>
    );
};

/** The phone's pick button under the furni picking section: the room opens for the picks. */
export const HandheldWiredPickButton: FC<{ count: number; limit: number; onPick: () => void }> = ({ count, limit, onPick }) => (
    <BaseButton className="octane-wired-phone__pick" data-testid="wired-phone-pick" onClick={onPick}>
        <span className="octane-wired-phone__pick-label">{localizeWithFallback('octane.handheld.wired_editor.pick', 'Pick furni in the room')}</span>
        <span className="octane-wired-phone__pick-count">{limit > 0 ? `${count} / ${limit}` : String(count)}</span>
    </BaseButton>
);
