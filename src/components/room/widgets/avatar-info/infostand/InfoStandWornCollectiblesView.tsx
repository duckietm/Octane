import type { CollectibleProductData, WornCollectibleData } from '@octane/renderer';
import { GetWornCollectiblesComposer, WornCollectiblesEvent } from '@octane/renderer';
import { type FC, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GetConfigurationValue, localizeWithFallback, SendMessageComposer } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { getCollectibleProductName, useMessageEvent, wornCollectibleSerial } from '../../../../../hooks';

interface InfoStandWornCollectiblesViewProps {
    roomIndex: number;
}

type CardKind = 'nft' | 'ltd';

/** How long the pointer may be between the trigger and its card before a hovered card closes. */
const HOVER_CLOSE_MS = 150;
/** Room between a card and the window's edges, and between a card and its trigger. */
const EDGE = 8;

/** The product fields the name lookup reads, from a worn entry. */
const asProduct = (item: WornCollectibleData): CollectibleProductData =>
    ({ productTypeId: item.productTypeId, itemTypeId: item.itemTypeId, productCode: item.productCode }) as CollectibleProductData;

/** The worn collectibles split into the avatar collectible (the NFT trigger) and the numbered clothing (the LTD trigger). */
export const wornCollectibleGroups = (items: readonly WornCollectibleData[]): Record<CardKind, WornCollectibleData[]> => ({
    nft: (items ?? []).filter((item) => item.avatar),
    ltd: (items ?? []).filter((item) => !item.avatar)
});

const CARD_TITLE: Record<CardKind, [string, string]> = {
    nft: ['infostand.collectibles.nft', 'Collectible avatar'],
    ltd: ['infostand.collectibles.ltd', 'Numbered items']
};

/**
 * What the user wears that is a collectible, as client build 128 shows it: a trigger for the avatar collectible and
 * one for the numbered clothing, each opening a card of its items with the serial of their copy. A card opens while
 * the pointer is on its trigger or the card, stays open once its trigger is clicked, and closes on Esc or a click
 * elsewhere. Asked of the server when the infostand shows a user; nothing shows for a user who wears none.
 */
export const InfoStandWornCollectiblesView: FC<InfoStandWornCollectiblesViewProps> = (props) => {
    const { roomIndex } = props;
    const enabled = GetConfigurationValue<boolean>('infostand.collectibles.enabled', false);
    const [answer, setAnswer] = useState<{ roomIndex: number; items: WornCollectibleData[] }>(null);
    const [hovered, setHovered] = useState<CardKind>(null);
    const [pinned, setPinned] = useState<CardKind>(null);
    const [position, setPosition] = useState<{ left: number; bottom: number }>(null);
    const triggerRefs = useRef<Partial<Record<CardKind, HTMLButtonElement>>>({});
    const cardRef = useRef<HTMLDivElement>(null);
    const closeTimer = useRef<ReturnType<typeof setTimeout>>(null);

    useEffect(() => {
        if (!enabled || roomIndex < 0) return;

        SendMessageComposer(new GetWornCollectiblesComposer(roomIndex));
    }, [enabled, roomIndex]);

    useMessageEvent<WornCollectiblesEvent>(WornCollectiblesEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.roomUnitId !== roomIndex) return;

        setAnswer({ roomIndex: parser.roomUnitId, items: [...parser.items] });
    });

    // Another user shown closes what was open for the last one.
    useEffect(() => {
        setHovered(null);
        setPinned(null);
    }, [roomIndex]);

    useEffect(() => () => clearTimeout(closeTimer.current), []);

    const open = pinned ?? hovered;

    // A pinned card closes on Esc or on a click outside its trigger and itself.
    useEffect(() => {
        if (!pinned) return;

        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;

            if (cardRef.current?.contains(target) || triggerRefs.current[pinned]?.contains(target)) return;

            setPinned(null);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setPinned(null);
        };

        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown);

        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [pinned]);

    // The card stands above its trigger, kept inside the window.
    useLayoutEffect(() => {
        const trigger = open ? triggerRefs.current[open] : null;

        if (!trigger) {
            setPosition(null);

            return;
        }

        const rect = trigger.getBoundingClientRect();
        const width = cardRef.current?.offsetWidth ?? 0;

        setPosition({
            left: Math.max(EDGE, Math.min(rect.right - width, window.innerWidth - width - EDGE)),
            bottom: Math.max(EDGE, window.innerHeight - rect.top + 4)
        });
    }, [open]);

    const items = enabled && answer?.roomIndex === roomIndex ? answer.items : [];

    if (!items.length) return null;

    const groups = wornCollectibleGroups(items);
    const hoverIn = (kind: CardKind) => {
        clearTimeout(closeTimer.current);
        setHovered(kind);
    };
    const hoverOut = () => {
        clearTimeout(closeTimer.current);
        closeTimer.current = setTimeout(() => setHovered(null), HOVER_CLOSE_MS);
    };
    const title = (kind: CardKind) => localizeWithFallback(CARD_TITLE[kind][0], CARD_TITLE[kind][1]);

    const card = open && (
        <NativeTextTree>
            <div
                ref={cardRef}
                aria-label={title(open)}
                className="octane-infostand-collectible-card"
                data-testid="worn-collectible-card"
                role="dialog"
                style={position ? { left: position.left, bottom: position.bottom } : { visibility: 'hidden' }}
                onMouseEnter={() => hoverIn(open)}
                onMouseLeave={hoverOut}
            >
                <div className="octane-infostand-collectible-card__title">{title(open)}</div>
                {groups[open].map((item) => {
                    const serial = wornCollectibleSerial(item.serial, item.seriesSize);

                    return (
                        <div key={item.productCode} className="octane-infostand-collectible-card__row">
                            <span className="octane-infostand-collectible-card__name">{getCollectibleProductName(asProduct(item))}</span>
                            {serial && <span className="octane-infostand-collectible-card__serial">{serial}</span>}
                        </div>
                    );
                })}
            </div>
        </NativeTextTree>
    );

    return (
        <NativeTextTree>
            <div className="octane-infostand__rule" />
            <section className="octane-infostand__collectibles" aria-label={localizeWithFallback('infostand.collectibles.title', 'Collectibles')}>
                {(['nft', 'ltd'] as CardKind[])
                    .filter((kind) => groups[kind].length > 0)
                    .map((kind) => (
                        <BaseButton
                            key={kind}
                            ref={(element: HTMLButtonElement) => {
                                triggerRefs.current[kind] = element;
                            }}
                            aria-expanded={open === kind}
                            aria-label={title(kind)}
                            aria-pressed={pinned === kind}
                            className={`octane-infostand__collectible-trigger is-${kind}`}
                            onBlur={hoverOut}
                            onClick={() => setPinned((current) => (current === kind ? null : kind))}
                            onFocus={() => hoverIn(kind)}
                            onMouseEnter={() => hoverIn(kind)}
                            onMouseLeave={hoverOut}
                        >
                            {kind === 'nft' ? 'NFT' : `LTD ${groups.ltd.length}`}
                        </BaseButton>
                    ))}
            </section>
            {card && createPortal(card, document.body)}
        </NativeTextTree>
    );
};
