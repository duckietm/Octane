import { GetAvatarRenderManager, HabboClubLevelEnum, type IAvatarFigureContainer, SaveWardrobeOutfitMessageComposer } from '@octane/renderer';
import { type FC, useCallback, useMemo } from 'react';
import { CreateLinkEvent, LocalizeText, SendMessageComposer } from '../../api';
import { getWardrobeSlotCount } from '../../api/avatar/wardrobeSlots';
import hcIconSrc from '../../assets/images/avatareditor/air/wardrobe-hc.png';
import emptySlotSrc from '../../assets/images/avatareditor/wardrobe-empty-slot.png';
import { LayoutAvatarImageView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useAvatarEditor, useClubMemberLevel } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';

const SLOTS_PER_COL = 7;
const HC_SLOT_LIMIT = 5;

const isWardrobeSlotEnabled = (slotId: number, level: number): boolean => level >= (slotId <= HC_SLOT_LIMIT ? HabboClubLevelEnum.CLUB : HabboClubLevelEnum.VIP);

export const AvatarEditorWardrobeView: FC<{ onWear: () => void }> = ({ onWear }) => {
    const clubLevel = useClubMemberLevel();
    const {
        savedFigures = [],
        setSavedFigures = null,
        loadAvatarData = null,
        getFigureString = null,
        gender = null
    } = useAvatarEditor('savedFigures', 'setSavedFigures', 'loadAvatarData', 'getFigureString', 'gender');
    const maxSlots = getWardrobeSlotCount();

    const slots = useMemo(() => {
        return Array.from({ length: maxSlots }, (_, index) => {
            const entry = savedFigures?.[index];

            if (!entry || !Array.isArray(entry)) return [null, null] as [IAvatarFigureContainer, string];

            return entry;
        });
    }, [maxSlots, savedFigures]);

    const columns = useMemo(() => {
        const next: [IAvatarFigureContainer, string][][] = [];

        for (let index = 0; index < slots.length; index += SLOTS_PER_COL) {
            next.push(slots.slice(index, index + SLOTS_PER_COL));
        }

        return next;
    }, [slots]);

    const wearFigureAtIndex = useCallback(
        (index: number) => {
            if (index >= slots.length) return;

            if (!isWardrobeSlotEnabled(index + 1, clubLevel)) {
                CreateLinkEvent('habboUI/open/hccenter');

                return;
            }

            const [figure] = slots[index];

            if (!figure) return;

            onWear();
            loadAvatarData(figure.getFigureString(), slots[index][1]);
        },
        [clubLevel, loadAvatarData, onWear, slots]
    );

    const saveFigureAtWardrobeIndex = useCallback(
        (index: number) => {
            if (index >= slots.length) return;

            if (!isWardrobeSlotEnabled(index + 1, clubLevel)) {
                CreateLinkEvent('habboUI/open/hccenter');

                return;
            }

            const newFigures = [...slots];
            const figure = getFigureString;

            newFigures[index] = [GetAvatarRenderManager().createFigureContainer(figure), gender];

            setSavedFigures(newFigures);
            SendMessageComposer(new SaveWardrobeOutfitMessageComposer(index + 1, figure, gender));
        },
        [clubLevel, gender, getFigureString, setSavedFigures, slots]
    );

    // Phone layout: every slot is a card with its look and two labelled buttons (HandheldLooks.css).
    const isHandheld = useIsHandheld();

    if (isHandheld) {
        const saveLabel = LocalizeText('avatareditor.wardrobe.save');
        const wearLabel = LocalizeText('widget.generic_usable.button.use');

        return (
            <NativeTextTree>
                <section className="octane-handheld-looks__wardrobe" aria-label={LocalizeText('avatareditor.wardrobe.title')}>
                    <div className="octane-handheld-looks__gallery-head">
                        <b>{LocalizeText('avatareditor.wardrobe.title')}</b>
                        <img src={hcIconSrc} alt="" draggable={false} />
                    </div>
                    <div className="octane-handheld-looks__slots">
                        {slots.map(([figureContainer, slotGender], index) => {
                            const enabled = isWardrobeSlotEnabled(index + 1, clubLevel);

                            return (
                                // biome-ignore lint/suspicious/noArrayIndexKey: the wardrobe is a fixed row of numbered slots, empty ones included.
                                <div key={index} className={`octane-handheld-looks__slot${enabled ? '' : ' is-locked'}`}>
                                    <div className="octane-handheld-looks__slot-figure">
                                        {enabled && figureContainer ? (
                                            <LayoutAvatarImageView direction={4} figure={figureContainer.getFigureString()} gender={slotGender} fit small />
                                        ) : (
                                            <img src={emptySlotSrc} alt="" draggable={false} />
                                        )}
                                    </div>
                                    <BaseButton
                                        className="octane-handheld-looks__slot-button is-wear"
                                        disabled={enabled && !figureContainer}
                                        onClick={() => wearFigureAtIndex(index)}
                                    >
                                        {wearLabel}
                                    </BaseButton>
                                    <BaseButton className="octane-handheld-looks__slot-button" onClick={() => saveFigureAtWardrobeIndex(index)}>
                                        {saveLabel}
                                    </BaseButton>
                                </div>
                            );
                        })}
                    </div>
                </section>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <aside className="octane-avatar-editor-wardrobe" aria-label={LocalizeText('avatareditor.wardrobe.title')}>
                <div className="octane-avatar-editor-wardrobe-header">
                    <span className="octane-avatar-editor-wardrobe-title">{LocalizeText('avatareditor.wardrobe.title')}</span>
                    <img src={hcIconSrc} alt="" draggable={false} className="octane-avatar-editor-wardrobe-hc" />
                </div>
                <div className="octane-avatar-editor-wardrobe-slots">
                    {columns.map((column, columnIndex) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: a column is a fixed run of numbered wardrobe slots, empty ones included.
                        <div className="octane-avatar-editor-wardrobe-column" key={`wardrobe-col-${columnIndex}`}>
                            {column.map((item, rowIndex) => {
                                const index = columnIndex * SLOTS_PER_COL + rowIndex;
                                const [figureContainer, slotGender] = item;
                                const enabled = isWardrobeSlotEnabled(index + 1, clubLevel);
                                const figureString = figureContainer?.getFigureString() ?? '';

                                return (
                                    <div className={`octane-avatar-editor-wardrobe-slot${enabled ? '' : ' is-locked'}`} key={`wardrobe-slot-${index}`}>
                                        <div className="octane-avatar-editor-wardrobe-slot-shade" />
                                        <BaseButton
                                            type="button"
                                            className="octane-avatar-editor-wardrobe-slot-set"
                                            aria-label={LocalizeText('avatareditor.wardrobe.save')}
                                            onClick={() => saveFigureAtWardrobeIndex(index)}
                                        />
                                        {enabled && figureContainer && (
                                            <BaseButton
                                                type="button"
                                                className="octane-avatar-editor-wardrobe-slot-get"
                                                aria-label={LocalizeText('widget.generic_usable.button.use')}
                                                onClick={() => wearFigureAtIndex(index)}
                                            />
                                        )}
                                        <BaseButton
                                            type="button"
                                            className="octane-avatar-editor-wardrobe-slot-figure"
                                            disabled={enabled && !figureContainer}
                                            aria-label={LocalizeText('widget.generic_usable.button.use')}
                                            onClick={() => wearFigureAtIndex(index)}
                                        >
                                            {enabled && figureContainer ? (
                                                <LayoutAvatarImageView direction={4} figure={figureString} gender={slotGender} fit small />
                                            ) : (
                                                <img src={emptySlotSrc} alt="" draggable={false} className="octane-avatar-editor-wardrobe-empty" />
                                            )}
                                        </BaseButton>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </aside>
        </NativeTextTree>
    );
};
