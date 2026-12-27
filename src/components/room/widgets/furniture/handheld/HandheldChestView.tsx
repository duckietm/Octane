import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../../../../api/utils/LocalizeText';
import { localizeWithFallback } from '../../../../../api/utils/localizeWithFallback';
import { BaseButton } from '../../../../../common/BaseButton';
import { Checkbox } from '../../../../../common/Checkbox';
import { LayoutCurrencyIcon } from '../../../../../common/layout/LayoutCurrencyIcon';
import { ToggleButton } from '../../../../../common/ToggleButton';
import { HandheldFurniButton, HandheldFurniCard, HandheldFurniSection, HandheldFurniSheet } from './HandheldFurniDialogParts';

export interface HandheldChestTile {
    key: string;
    label: string;
    imageUrl: string;
    quantity: number;
    /** Limited edition number, 0 for none. */
    uniqueNumber: number;
    /** The level of a furni with a rarity, null for every other furni. */
    rarityLevel: number | null;
}

/** A check row of the chest: the box and its text in one 44 px row. */
export interface HandheldChestCheck {
    label: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
}

export interface HandheldChestPage {
    title: string;
    content: ReactNode;
    /** The buttons of the page's bar (Ready / Cancel / Buy). */
    actions: ReactNode;
    onBack: () => void;
}

export interface HandheldChestConfirm {
    key: string;
    title: string;
    content: ReactNode;
    actions: ReactNode;
    onClose: () => void;
}

export interface HandheldChestViewProps {
    title: string;
    onClose: () => void;
    lockedNotice: string | null;
    description: string;
    /** The bell (notifications) and gear (settings) buttons; each only for whom the layout shows it, enabled for the owner. */
    notifications: { label: string; icon: string; disabled: boolean; onClick: () => void } | null;
    settings: { label: string; icon: string; disabled: boolean; onClick: () => void } | null;
    isFurni: boolean;
    /** Furni chest: the search (only from 31 kinds), the tiles, the chosen one and its withdraw row. */
    search: { draft: string; onDraft: (value: string) => void; onApply: (value: string) => void; onClear: () => void } | null;
    tiles: HandheldChestTile[];
    emptyText: string;
    selectedKey: string;
    onSelect: (key: string) => void;
    selected: { label: string; picture: ReactNode } | null;
    emptyPicture: string;
    /** Coin chest: the scene picture and the balance. */
    scene: string;
    balanceLabel: string;
    coins: number;
    /** The amount field and the withdraw button (coins or the chosen furni). */
    withdrawAmount: number;
    onWithdrawAmount: (value: number) => void;
    withdrawLabel: string;
    withdrawDisabled: boolean;
    onWithdraw: () => void;
    /** Locking: lock and auto-lock rows and the info card; null when the layout hides them. */
    locking: { lock: HandheldChestCheck; autoLock: HandheldChestCheck; infoLabel: string; onInfo: () => void } | null;
    /** Capacity: the field (a wired chest only), its maximum and the upgrade button; null when the layout hides it. */
    capacity: {
        input: { label: string; value: string; disabled: boolean; onChange: (value: string) => void; onCommit: () => void } | null;
        maxLabel: string;
        upgradeLabel: string;
        /** Why the chest cannot be upgraded; empty when it can. */
        upgradeBlocked: string;
        onUpgrade: () => void;
    } | null;
    /** The space used, or null when the layout does not show it. */
    usedLabel: string | null;
    /** The footer buttons: withdraw all, deposit and logs, in the desktop's order. */
    footer: { key: string; label: string; disabled: boolean; onClick: () => void }[];
    /** A frame of the desktop shown as a page of the sheet (settings, notifications, upgrade), or none. */
    page: HandheldChestPage | null;
    /** The confirmations and the lock info, as cards over the sheet (the last one on top). */
    confirms: HandheldChestConfirm[];
}

/** A check row: the 44 px label holds the box and its text. */
export const HandheldChestCheckRow: FC<HandheldChestCheck> = ({ label, checked, disabled = false, onChange }) => (
    <label className={`octane-handheld-fd-chest__check${disabled ? ' is-disabled' : ''}`}>
        <Checkbox checked={checked} disabled={disabled} onCheckedChange={(next) => onChange(next)} />
        <span>{label}</span>
    </label>
);

/**
 * The wired chest on a phone: a sheet with the description and its bell / gear buttons, the furni as tiles (the chosen
 * one big with its withdraw row) or the coin scene with the balance, the locking and capacity options as rows, and
 * withdraw all / deposit / logs in the bottom bar. The settings, notification and upgrade frames are pages with Back;
 * the confirmations are cards over the sheet. FurnitureChestView keeps every packet, right and draft.
 */
export const HandheldChestView: FC<HandheldChestViewProps> = (props) => {
    const {
        title,
        onClose,
        lockedNotice,
        description,
        notifications,
        settings,
        isFurni,
        search,
        tiles,
        emptyText,
        selectedKey,
        onSelect,
        selected,
        emptyPicture
    } = props;
    const {
        scene,
        balanceLabel,
        coins,
        withdrawAmount,
        onWithdrawAmount,
        withdrawLabel,
        withdrawDisabled,
        onWithdraw,
        locking,
        capacity,
        usedLabel,
        footer,
        page,
        confirms
    } = props;

    const withdrawRow = (
        <div className="octane-handheld-fd-chest__withdraw">
            <input
                aria-label={withdrawLabel}
                className="octane-handheld-fd__field is-amount"
                inputMode="numeric"
                type="text"
                value={withdrawAmount}
                onChange={(event) => onWithdrawAmount(Math.max(0, parseInt(event.target.value.replace(/\D/g, ''), 10) || 0))}
            />
            <HandheldFurniButton disabled={withdrawDisabled} tone="primary" onClick={onWithdraw}>
                {withdrawLabel}
            </HandheldFurniButton>
        </div>
    );

    const headButton = (button: HandheldChestViewProps['settings']) =>
        button && (
            <BaseButton aria-label={button.label} className="octane-handheld-fd-chest__head-button" disabled={button.disabled} onClick={button.onClick}>
                <img alt="" draggable={false} src={button.icon} />
            </BaseButton>
        );

    const main = (
        <>
            {lockedNotice && <p className="octane-handheld-fd-chest__notice">{lockedNotice}</p>}
            <div className="octane-handheld-fd-chest__columns">
                <div className="octane-handheld-fd-chest__column">
                    <HandheldFurniSection className="octane-handheld-fd-chest__about">
                        <p className="octane-handheld-fd-chest__description">{description}</p>
                        {(notifications || settings) && (
                            <div className="octane-handheld-fd-chest__head-buttons">
                                {headButton(notifications)}
                                {headButton(settings)}
                            </div>
                        )}
                    </HandheldFurniSection>
                    {isFurni ? (
                        <HandheldFurniSection className="octane-handheld-fd-chest__contents">
                            {search && (
                                <div className="octane-handheld-fd-chest__search">
                                    <input
                                        aria-label={LocalizeText('catalog.search.title')}
                                        className="octane-handheld-fd__field"
                                        enterKeyHint="search"
                                        placeholder={LocalizeText('catalog.search.title')}
                                        type="search"
                                        value={search.draft}
                                        onChange={(event) => search.onDraft(event.target.value)}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter') search.onApply(search.draft);
                                            if (event.key === 'Escape') search.onClear();
                                        }}
                                    />
                                    {search.draft.length > 0 && (
                                        <HandheldFurniButton className="is-compact" onClick={search.onClear}>
                                            {localizeWithFallback('octane.room.clear', 'Clear')}
                                        </HandheldFurniButton>
                                    )}
                                </div>
                            )}
                            {tiles.length === 0 ? (
                                <p className="octane-handheld-fd__hint is-centred">{emptyText}</p>
                            ) : (
                                <div className="octane-handheld-fd-chest__tiles">
                                    {tiles.map((tile) => (
                                        <ToggleButton
                                            key={tile.key}
                                            aria-label={tile.label}
                                            className={`octane-handheld-fd-chest__tile${tile.uniqueNumber > 0 ? ' is-limited' : ''}`}
                                            pressed={tile.key === selectedKey}
                                            onClick={() => onSelect(tile.key)}
                                        >
                                            <img alt="" draggable={false} src={tile.imageUrl} />
                                            {tile.quantity > 1 && <span className="octane-handheld-fd-chest__qty">{tile.quantity}</span>}
                                            {tile.rarityLevel !== null && <span className="octane-handheld-fd-chest__rarity">{tile.rarityLevel}</span>}
                                            {tile.uniqueNumber > 0 && <span className="octane-handheld-fd-chest__ltd">{tile.uniqueNumber}</span>}
                                        </ToggleButton>
                                    ))}
                                </div>
                            )}
                        </HandheldFurniSection>
                    ) : (
                        <HandheldFurniSection className="octane-handheld-fd-chest__coins">
                            <img alt="" className="octane-handheld-fd-chest__scene" draggable={false} src={scene} />
                            <div className="octane-handheld-fd-chest__balance">
                                <span>{balanceLabel}</span>
                                <strong>{coins}</strong>
                                <LayoutCurrencyIcon type={-1} />
                            </div>
                            {withdrawRow}
                        </HandheldFurniSection>
                    )}
                </div>
                <div className="octane-handheld-fd-chest__column">
                    {isFurni && (
                        <HandheldFurniSection className="octane-handheld-fd-chest__chosen">
                            <div className="octane-handheld-fd-chest__chosen-picture">
                                {selected ? selected.picture : <img alt="" draggable={false} src={emptyPicture} />}
                            </div>
                            {selected && <span className="octane-handheld-fd__headline is-centred">{selected.label}</span>}
                            {withdrawRow}
                        </HandheldFurniSection>
                    )}
                    {locking && (
                        <HandheldFurniSection className="octane-handheld-fd-chest__locking">
                            <HandheldChestCheckRow {...locking.lock} />
                            <HandheldChestCheckRow {...locking.autoLock} />
                            <HandheldFurniButton className="is-link" onClick={locking.onInfo}>
                                {locking.infoLabel}
                            </HandheldFurniButton>
                        </HandheldFurniSection>
                    )}
                    {(capacity || usedLabel) && (
                        <HandheldFurniSection className="octane-handheld-fd-chest__capacity">
                            {capacity && (
                                <div className="octane-handheld-fd-chest__capacity-row">
                                    {capacity.input ? (
                                        <label className="octane-handheld-fd-chest__capacity-field">
                                            <span className="octane-handheld-fd__caption">{capacity.input.label}</span>
                                            <input
                                                className="octane-handheld-fd__field is-amount"
                                                disabled={capacity.input.disabled}
                                                enterKeyHint="done"
                                                inputMode="numeric"
                                                type="text"
                                                value={capacity.input.value}
                                                onBlur={capacity.input.onCommit}
                                                onChange={(event) => capacity.input?.onChange(event.target.value)}
                                                onKeyDown={(event) => event.key === 'Enter' && capacity.input?.onCommit()}
                                            />
                                        </label>
                                    ) : (
                                        <span className="octane-handheld-fd-chest__capacity-field">{capacity.maxLabel}</span>
                                    )}
                                    <HandheldFurniButton
                                        aria-label={capacity.upgradeLabel}
                                        className="is-square"
                                        disabled={!!capacity.upgradeBlocked}
                                        onClick={capacity.onUpgrade}
                                    >
                                        +
                                    </HandheldFurniButton>
                                </div>
                            )}
                            {capacity?.input && <span className="octane-handheld-fd__hint">{capacity.maxLabel}</span>}
                            {usedLabel && <span className="octane-handheld-fd__hint">{usedLabel}</span>}
                            {capacity?.upgradeBlocked && <span className="octane-handheld-fd__hint">{capacity.upgradeBlocked}</span>}
                        </HandheldFurniSection>
                    )}
                </div>
            </div>
        </>
    );

    return (
        <>
            <HandheldFurniSheet
                actions={
                    page
                        ? page.actions
                        : footer.map((button) => (
                              <HandheldFurniButton key={button.key} disabled={button.disabled} onClick={button.onClick}>
                                  {button.label}
                              </HandheldFurniButton>
                          ))
                }
                className={`octane-handheld-fd-chest${page ? ' has-page' : ''}`}
                pageTitle={page?.title}
                testId="handheld-chest"
                title={title}
                uniqueKey="wired-chest"
                onBack={page?.onBack}
                onClose={onClose}
            >
                {page ? <div className="octane-handheld-fd-chest__page">{page.content}</div> : main}
            </HandheldFurniSheet>
            {confirms.map((confirm) => (
                <HandheldFurniCard
                    key={confirm.key}
                    actions={confirm.actions}
                    className="octane-handheld-fd-chest-confirm"
                    testId={`handheld-chest-${confirm.key}`}
                    title={confirm.title}
                    onClose={confirm.onClose}
                >
                    {confirm.content}
                </HandheldFurniCard>
            ))}
        </>
    );
};
