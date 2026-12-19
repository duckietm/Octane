import {
    CancelMysteryBoxWaitMessageEvent,
    GotMysteryBoxPrizeMessageEvent,
    MysteryBoxWaitingCanceledMessageComposer,
    ShowMysteryBoxWaitMessageEvent
} from '@octane/renderer';
import { type FC, useState } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../../api';
import { Button, Flex, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { LayoutPrizeProductImageView } from '../../../../common/layout/LayoutPrizeProductImageView';
import { useMessageEvent, useUserDataSnapshot } from '../../../../hooks';
import '../../../../css/room/FurniWindowsBAir.css';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldMysteryBoxView } from './handheld/HandheldMysteryBoxView';

interface FurnitureMysteryBoxOpenDialogViewProps {
    ownerId: number;
}

type PrizeData = {
    contentType: string;
    classId: number;
};

enum ViewMode {
    HIDDEN,
    WAITING,
    PRIZE
}

export const FurnitureMysteryBoxOpenDialogView: FC<FurnitureMysteryBoxOpenDialogViewProps> = (props) => {
    const { ownerId = -1 } = props;
    const [mode, setMode] = useState<ViewMode>(ViewMode.HIDDEN);
    const [prizeData, setPrizeData] = useState<PrizeData>(undefined);
    const isHandheld = useIsHandheld();
    const { userId: sessionUserId } = useUserDataSnapshot();
    // The owner of the box being opened, kept from the moment the wait starts: clicking another furni meanwhile
    // changed the prop, and the cancel then went out for that furni's owner, leaving the real waiting open.
    const [waitOwnerId, setWaitOwnerId] = useState(-1);
    const boxOwnerId = mode === ViewMode.HIDDEN ? ownerId : waitOwnerId;

    const close = () => {
        if (mode === ViewMode.WAITING) SendMessageComposer(new MysteryBoxWaitingCanceledMessageComposer(boxOwnerId));
        setMode(ViewMode.HIDDEN);
        setPrizeData(undefined);
    };

    useMessageEvent<ShowMysteryBoxWaitMessageEvent>(ShowMysteryBoxWaitMessageEvent, (event) => {
        if (mode === ViewMode.HIDDEN) setWaitOwnerId(ownerId);
        setMode(ViewMode.WAITING);
    });

    useMessageEvent<CancelMysteryBoxWaitMessageEvent>(CancelMysteryBoxWaitMessageEvent, (event) => {
        setMode(ViewMode.HIDDEN);
        setPrizeData(undefined);
    });

    useMessageEvent<GotMysteryBoxPrizeMessageEvent>(GotMysteryBoxPrizeMessageEvent, (event) => {
        const parser = event.getParser();
        setPrizeData({ contentType: parser.contentType, classId: parser.classId });
        setMode(ViewMode.PRIZE);
    });

    const isOwner = sessionUserId === boxOwnerId;

    if (mode === ViewMode.HIDDEN) return null;

    if (isHandheld) {
        if (mode === ViewMode.PRIZE && !prizeData) return null;

        return (
            <HandheldMysteryBoxView
                prize={prizeData ? <LayoutPrizeProductImageView classId={prizeData.classId} productType={prizeData.contentType} /> : null}
                role={isOwner ? 'owner' : 'other'}
                waiting={mode === ViewMode.WAITING}
                onClose={close}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                className="octane-mysterybox-dialog octane-furni-mysterybox"
                theme="primary-slim"
            >
                <OctaneCardHeaderView
                    headerText={
                        mode === ViewMode.WAITING
                            ? LocalizeText(`mysterybox.dialog.${isOwner ? 'owner' : 'other'}.title`)
                            : LocalizeText('mysterybox.reward.title')
                    }
                    onCloseClick={close}
                />
                <OctaneCardContentView>
                    {mode === ViewMode.WAITING && (
                        <>
                            <Text className="octane-furni-mysterybox__subtitle" variant="black">
                                {' '}
                                {LocalizeText(`mysterybox.dialog.${isOwner ? 'owner' : 'other'}.subtitle`)}{' '}
                            </Text>
                            <Text> {LocalizeText(`mysterybox.dialog.${isOwner ? 'owner' : 'other'}.description`)} </Text>
                            <Text> {LocalizeText(`mysterybox.dialog.${isOwner ? 'owner' : 'other'}.waiting`)}</Text>
                            <Button className="mt-auto" variant="danger" onClick={close}>
                                {' '}
                                {LocalizeText(`mysterybox.dialog.${isOwner ? 'owner' : 'other'}.cancel`)}{' '}
                            </Button>
                        </>
                    )}
                    {mode === ViewMode.PRIZE && prizeData && (
                        <>
                            <Text variant="black"> {LocalizeText('mysterybox.reward.text')} </Text>
                            <Flex className="prize-container justify-center mx-auto">
                                <LayoutPrizeProductImageView classId={prizeData.classId} productType={prizeData.contentType} />
                            </Flex>
                            <Button className="mt-auto" variant="success" onClick={close}>
                                {' '}
                                {LocalizeText('mysterybox.reward.close')}{' '}
                            </Button>
                        </>
                    )}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
