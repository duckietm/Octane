import type { IWheelAdminPrize, IWheelAdminPrizeEdit } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { LocalizeText } from '../../api';
import { Button, Column, Flex, Text } from '../../common';
import { NumberInput } from '../../common/NumberInput';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Select } from '../../common/Select';
import { Hint } from '../../common/Tooltip';
import { useFortuneWheel } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { OctaneCard } from '../../layout';
import { HandheldFortuneWheelSettingsView } from './HandheldFortuneWheelSettingsView';

export interface EditRow {
    id: number;
    category: string;
    num: number;
    weight: number;
    label: string;
}

export interface CategoryDef {
    key: string;
    labelKey: string;
}

const CATEGORIES: CategoryDef[] = [
    { key: 'item', labelKey: 'rarevalues.editor.cat.item' },
    { key: 'diamonds', labelKey: 'achievements.activitypoint.5' },
    { key: 'duckets', labelKey: 'achievements.activitypoint.0' },
    { key: 'credits', labelKey: 'credits' },
    { key: 'spins', labelKey: 'rarevalues.editor.cat.spin' },
    { key: 'nothing', labelKey: 'rarevalues.editor.cat.nothing' }
];

/** The most prizes a wheel can hold; Add stops there. */
const MAX_PRIZES = 64;

const prizeToCategory = (prize: IWheelAdminPrize): string => {
    switch (prize.type) {
        case 'item':
            return 'item';
        case 'points':
            return prize.pointsType === 5 ? 'diamonds' : 'duckets';
        case 'credits':
            return 'credits';
        case 'spin':
            return 'spins';
        default:
            return 'nothing';
    }
};

const prizeToNum = (prize: IWheelAdminPrize): number => (prize.type === 'item' ? parseInt(prize.value, 10) || 0 : prize.amount);

const rowToEdit = (row: EditRow): IWheelAdminPrizeEdit => {
    // Locally-added rows carry a negative temp id; the server treats id <= 0
    // as "insert a new prize", so collapse them to 0 on the wire.
    const base = { id: row.id > 0 ? row.id : 0, weight: row.weight, label: row.label };

    switch (row.category) {
        case 'item':
            return { ...base, type: 'item', value: String(row.num), amount: 1, pointsType: 0 };
        case 'diamonds':
            return { ...base, type: 'points', value: '', amount: row.num, pointsType: 5 };
        case 'duckets':
            return { ...base, type: 'points', value: '', amount: row.num, pointsType: 0 };
        case 'credits':
            return { ...base, type: 'credits', value: '', amount: row.num, pointsType: 0 };
        case 'spins':
            return { ...base, type: 'spin', value: '', amount: row.num, pointsType: 0 };
        default:
            return { ...base, type: 'nothing', value: '', amount: 0, pointsType: 0 };
    }
};

interface FortuneWheelSettingsViewProps {
    onClose: () => void;
}

export const FortuneWheelSettingsView: FC<FortuneWheelSettingsViewProps> = ({ onClose }) => {
    const { adminPrizes = [], loadAdminPrizes = null, saveAdminPrizes = null } = useFortuneWheel();
    const [editRows, setEditRows] = useState<EditRow[]>([]);
    const isHandheld = useIsHandheld();

    useEffect(() => {
        if (loadAdminPrizes) loadAdminPrizes();
    }, [loadAdminPrizes]);

    useEffect(() => {
        setEditRows(
            adminPrizes.map((prize) => ({
                id: prize.id,
                category: prizeToCategory(prize),
                num: prizeToNum(prize),
                weight: prize.weight,
                label: prize.label
            }))
        );
    }, [adminPrizes]);

    const updateRow = (id: number, patch: Partial<EditRow>) => setEditRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));

    const removeRow = (id: number) => setEditRows((prev) => prev.filter((row) => row.id !== id));

    const addRow = () =>
        setEditRows((prev) => {
            // New rows get a decreasing negative temp id so React keys stay
            // stable and updateRow/removeRow keep matching before the save
            // round-trips real ids back from the server.
            const tempId = Math.min(0, ...prev.map((row) => row.id)) - 1;
            return [...prev, { id: tempId, category: 'item', num: 0, weight: 1, label: '' }];
        });

    const save = () => saveAdminPrizes?.(editRows.map(rowToEdit));

    if (isHandheld) {
        return (
            <HandheldFortuneWheelSettingsView
                categories={CATEGORIES}
                maxRows={MAX_PRIZES}
                rows={editRows}
                onAdd={addRow}
                onBack={onClose}
                onRemove={removeRow}
                onSave={save}
                onUpdate={updateRow}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCard className="w-120 h-130" uniqueKey="fortune-wheel-settings">
                <OctaneCard.Header headerText={LocalizeText('wheel.settings.title')} onCloseClick={onClose} />
                <OctaneCard.Content>
                    <Column gap={1} className="h-full p-1">
                        <Flex gap={1} className="px-1 text-[11px] font-bold text-black/60">
                            <span className="w-28">{LocalizeText('rarevalues.editor.type')}</span>
                            <span className="w-16">{LocalizeText('rarevalues.editor.value')}</span>
                            <span className="w-12">{LocalizeText('rarevalues.editor.weight')}</span>
                            <span className="grow">{LocalizeText('rarevalues.editor.label')}</span>
                            <span className="w-6" />
                        </Flex>
                        <Column gap={1} overflow="auto" className="grow">
                            {editRows.map((row) => (
                                <Flex key={row.id} alignItems="center" gap={1} className="border-b border-black/10 pb-1">
                                    <Select
                                        value={row.category}
                                        onChange={(event) => updateRow(row.id, { category: event.target.value })}
                                        className="w-28 rounded border border-black/20 bg-white px-1 py-0.5 text-sm text-[#1f2d34]"
                                    >
                                        {CATEGORIES.map((cat) => (
                                            <option key={cat.key} value={cat.key}>
                                                {LocalizeText(cat.labelKey)}
                                            </option>
                                        ))}
                                    </Select>
                                    <NumberInput
                                        value={row.num}
                                        disabled={row.category === 'nothing'}
                                        onChange={(event) => updateRow(row.id, { num: parseInt(event.target.value, 10) || 0 })}
                                        className="w-16 rounded border border-black/20 bg-white px-1 py-0.5 text-sm text-[#1f2d34] disabled:opacity-40"
                                    />
                                    <NumberInput
                                        value={row.weight}
                                        onChange={(event) => updateRow(row.id, { weight: parseInt(event.target.value, 10) || 0 })}
                                        className="w-12 rounded border border-black/20 bg-white px-1 py-0.5 text-sm text-[#1f2d34]"
                                    />
                                    <input
                                        type="text"
                                        value={row.label}
                                        onChange={(event) => updateRow(row.id, { label: event.target.value })}
                                        className="min-w-0 grow rounded border border-black/20 bg-white px-1 py-0.5 text-sm text-[#1f2d34]"
                                    />
                                    <Hint content={LocalizeText('rarevalues.editor.remove')}>
                                        <Button
                                            variant="danger"
                                            aria-label={LocalizeText('rarevalues.editor.remove')}
                                            onClick={() => removeRow(row.id)}
                                            classNames={['w-6 shrink-0 px-0!']}
                                        >
                                            X
                                        </Button>
                                    </Hint>
                                </Flex>
                            ))}
                            {!editRows.length && (
                                <Text small className="text-black/50">
                                    {LocalizeText('wheel.settings.empty')}
                                </Text>
                            )}
                        </Column>
                        <Button variant="secondary" disabled={editRows.length >= MAX_PRIZES} onClick={addRow}>
                            {LocalizeText('rarevalues.editor.add')}
                        </Button>
                        <Button variant="primary" disabled={!editRows.length} onClick={save}>
                            {LocalizeText('rarevalues.editor.save')}
                        </Button>
                    </Column>
                </OctaneCard.Content>
            </OctaneCard>
        </NativeTextTree>
    );
};
