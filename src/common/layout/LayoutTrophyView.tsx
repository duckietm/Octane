import type { FC } from 'react';
import { LocalizeText } from '../../api';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { Base } from '../Base';
import { Column } from '../Column';
import { DraggableWindow } from '../draggable-window';
import { Flex } from '../Flex';
import { Text } from '../Text';

interface LayoutTrophyViewProps {
    color: string;
    message: string;
    date: string;
    senderName: string;
    customTitle?: string;
    onCloseClick: () => void;
}

export const LayoutTrophyView: FC<LayoutTrophyViewProps> = (props) => {
    const { color = '', message = '', date = '', senderName = '', customTitle = null, onCloseClick = null } = props;

    return (
        <DraggableWindow handheldScale={HANDHELD_TOUCH_FRAME_SCALE} handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE} handleSelector=".drag-handler">
            <Column alignItems="center" className={`octane-layout-trophy trophy-${color}`} gap={0}>
                <Flex center fullWidth className="trophy-header drag-handler" position="relative">
                    <Base pointer className="trophy-close" position="absolute" onClick={onCloseClick} />
                    <Text bold>{LocalizeText('widget.furni.trophy.title')}</Text>
                </Flex>
                <Column className="trophy-content py-1" gap={1}>
                    {customTitle && <Text bold>{customTitle}</Text>}
                    {message}
                </Column>
                <Flex alignItems="center" className="trophy-footer mt-1" justifyContent="between">
                    <Text bold>{date}</Text>
                    <Text bold>{senderName}</Text>
                </Flex>
            </Column>
        </DraggableWindow>
    );
};
