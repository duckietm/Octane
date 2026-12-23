import {
    type IWiredLabel,
    WIRED_LABEL_COLORS,
    WIRED_LABEL_VISIBILITY_EVERYONE,
    WIRED_LABEL_VISIBILITY_WIRED_INSPECTORS,
    WiredLabelSaveSettingsComposer
} from '@octane/renderer';
import { type FC, useEffect, useEffectEvent, useState } from 'react';
import { localizeWithFallback, SendMessageComposer } from '../../../../api';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { Checkbox } from '../../../../common/Checkbox';
import { UbuntuDropmenuView } from '../../../../common/dropmenu/UbuntuDropmenuView';
import { wiredLabelCss } from './WiredLabelBubbleView';
import '../../../../css/room/RoomWidgetsSweepAir.css';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldWiredLabelSettingsView } from './HandheldWiredLabelSettingsView';

const COLOR_NAMES = ['blue', 'teal', 'green', 'gold', 'orange', 'red', 'purple', 'charcoal'];
const COLOR_FALLBACKS = ['Blue', 'Teal', 'Green', 'Gold', 'Orange', 'Red', 'Purple', 'Charcoal'];

export interface WiredLabelSettingsViewProps {
    label: IWiredLabel;
    onClose: () => void;
}

/** The official label settings window: colour, who may see the label and whether it stays open. */
export const WiredLabelSettingsView: FC<WiredLabelSettingsViewProps> = ({ label, onClose }) => {
    const [colorIndex, setColorIndex] = useState(0);
    const [visibility, setVisibility] = useState(WIRED_LABEL_VISIBILITY_WIRED_INSPECTORS);
    const [alwaysOpen, setAlwaysOpen] = useState(false);

    const onLabelChange = useEffectEvent(() => {
        const index = WIRED_LABEL_COLORS.indexOf(label.color);

        setColorIndex(Math.max(index, 0));
        setVisibility(label.visibility === WIRED_LABEL_VISIBILITY_EVERYONE ? WIRED_LABEL_VISIBILITY_EVERYONE : WIRED_LABEL_VISIBILITY_WIRED_INSPECTORS);
        setAlwaysOpen(label.alwaysOpen);
    });

    useEffect(() => onLabelChange(), [label.furnitureId]);

    const everyone = visibility === WIRED_LABEL_VISIBILITY_EVERYONE;

    const save = () => {
        SendMessageComposer(
            new WiredLabelSaveSettingsComposer(label.furnitureId, WIRED_LABEL_COLORS[colorIndex] ?? WIRED_LABEL_COLORS[0], visibility, everyone && alwaysOpen)
        );
        onClose();
    };

    const isHandheld = useIsHandheld();

    if (isHandheld) {
        return (
            <HandheldWiredLabelSettingsView
                alwaysOpen={everyone && alwaysOpen}
                canAlwaysOpen={everyone}
                colorIndex={colorIndex}
                colors={COLOR_NAMES.map((name, index) => ({
                    index,
                    label: localizeWithFallback(`widget.furniture_label.settings.color.${name}`, COLOR_FALLBACKS[index]),
                    css: wiredLabelCss(WIRED_LABEL_COLORS[index])
                }))}
                visibility={visibility}
                visibilityOptions={[
                    { value: WIRED_LABEL_VISIBILITY_EVERYONE, label: localizeWithFallback('widget.furniture_label.settings.visibility.everyone', 'Everyone') },
                    {
                        value: WIRED_LABEL_VISIBILITY_WIRED_INSPECTORS,
                        label: localizeWithFallback('widget.furniture_label.settings.visibility.wired', 'Users with Wired inspection rights')
                    }
                ]}
                onAlwaysOpen={setAlwaysOpen}
                onClose={onClose}
                onColor={setColorIndex}
                onSave={save}
                onVisibility={(value) =>
                    setVisibility(value === WIRED_LABEL_VISIBILITY_EVERYONE ? WIRED_LABEL_VISIBILITY_EVERYONE : WIRED_LABEL_VISIBILITY_WIRED_INSPECTORS)
                }
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="octane-wired-label-settings" theme="primary-slim">
                <OctaneCardHeaderView headerText={localizeWithFallback('widget.furniture_label.settings.title', 'Label settings')} onCloseClick={onClose} />
                <OctaneCardContentView gap={2}>
                    <Text bold className="octane-wired-label-settings__heading">
                        {localizeWithFallback('widget.furniture_label.settings.color', 'Label color')}
                    </Text>
                    <div className="flex items-center gap-2">
                        <UbuntuDropmenuView
                            className="octane-wired-label-settings__color"
                            label={localizeWithFallback('widget.furniture_label.settings.color', 'Label color')}
                            value={colorIndex}
                            options={COLOR_NAMES.map((name, index) => ({
                                value: index,
                                label: localizeWithFallback(`widget.furniture_label.settings.color.${name}`, COLOR_FALLBACKS[index])
                            }))}
                            onSelect={(value) => setColorIndex(Number(value))}
                        />
                        <div
                            className="octane-wired-label-settings__preview"
                            style={{ ['--octane-wired-label-color' as string]: wiredLabelCss(WIRED_LABEL_COLORS[colorIndex]) }}
                        >
                            <i aria-hidden="true" className="octane-wired-label__skin" />
                        </div>
                    </div>
                    <Text bold className="octane-wired-label-settings__heading">
                        {localizeWithFallback('widget.furniture_label.settings.visibility', 'Who can see this label?')}
                    </Text>
                    <UbuntuDropmenuView
                        label={localizeWithFallback('widget.furniture_label.settings.visibility', 'Who can see this label?')}
                        value={visibility}
                        options={[
                            {
                                value: WIRED_LABEL_VISIBILITY_EVERYONE,
                                label: localizeWithFallback('widget.furniture_label.settings.visibility.everyone', 'Everyone')
                            },
                            {
                                value: WIRED_LABEL_VISIBILITY_WIRED_INSPECTORS,
                                label: localizeWithFallback('widget.furniture_label.settings.visibility.wired', 'Users with Wired inspection rights')
                            }
                        ]}
                        onSelect={(value) =>
                            setVisibility(
                                Number(value) === WIRED_LABEL_VISIBILITY_EVERYONE ? WIRED_LABEL_VISIBILITY_EVERYONE : WIRED_LABEL_VISIBILITY_WIRED_INSPECTORS
                            )
                        }
                    />
                    <label className="flex items-center gap-1">
                        <Checkbox
                            checked={everyone && alwaysOpen}
                            data-testid="wired-label-always-open"
                            disabled={!everyone}
                            onCheckedChange={(nextChecked) => setAlwaysOpen(nextChecked)}
                        />
                        <Text className="octane-wired-label-settings__always-open">
                            {localizeWithFallback('widget.furniture_label.settings.always_open', 'Keep this label always open')}
                        </Text>
                    </label>
                    <div className="flex justify-between gap-2">
                        <Button variant="secondary" className="octane-wired-label-settings__cancel" onClick={onClose}>
                            {localizeWithFallback('generic.cancel', 'Cancel')}
                        </Button>
                        <Button variant="success" className="octane-wired-label-settings__ready" onClick={save}>
                            {localizeWithFallback('wiredfurni.ready', 'Ready')}
                        </Button>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
