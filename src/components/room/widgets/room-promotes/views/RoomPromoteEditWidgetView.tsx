import { CancelEventMessageComposer, EditEventMessageComposer, RoomAdErrorEvent, RoomEventEvent } from '@octane/renderer';
import { type FC, useRef, useState } from 'react';
import {
    LocalizeText,
    localizeWithFallback,
    ROOM_AD_ERROR_DESCRIPTION,
    ROOM_AD_ERROR_NAME,
    ROOM_EVENT_DESCRIPTION_MAX_LENGTH,
    ROOM_EVENT_NAME_MAX_LENGTH,
    SendMessageComposer
} from '../../../../../api';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../../common';
import { OctaneInput } from '../../../../../layout';
import '../../../../../css/room/RoomWidgetsSweepAir.css';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useMessageEvent } from '../../../../../hooks/events';
import { useIsHandheld } from '../../../../../hooks/handheld/useHandheldLayout';
import { HandheldRoomPromoteEditView } from './HandheldRoomPromoteEditView';

interface RoomPromoteEditWidgetViewProps {
    eventId: number;
    eventName: string;
    eventDescription: string;
    setIsEditingPromote: (value: boolean) => void;
}

export const RoomPromoteEditWidgetView: FC<RoomPromoteEditWidgetViewProps> = (props) => {
    const { eventId = -1, eventName = '', eventDescription = '', setIsEditingPromote = null } = props;
    const [newEventName, setNewEventName] = useState<string>(eventName);
    const [newEventDescription, setNewEventDescription] = useState<string>(eventDescription);

    const [nameError, setNameError] = useState<string | null>(null);
    const [descriptionError, setDescriptionError] = useState<string | null>(null);
    const isSavingRef = useRef(false);

    const updatePromote = () => {
        setDescriptionError(null);

        if (!newEventName.trim()) {
            setNameError(localizeWithFallback('navigator.eventsettings.nameerr', 'Please give your event a name.'));
            return;
        }

        setNameError(null);
        isSavingRef.current = true;
        SendMessageComposer(new EditEventMessageComposer(eventId, newEventName, newEventDescription));
    };

    /** AIR RoomEventViewCtrl.onRoomAdError: the field shows what is left of its text, with the reason under it. */
    useMessageEvent<RoomAdErrorEvent>(RoomAdErrorEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        const notice = localizeWithFallback('roomad.error.0.description', 'Forbidden words were filtered!');

        isSavingRef.current = false;

        if (parser.errorCode === ROOM_AD_ERROR_NAME) {
            setNewEventName(parser.filteredText);
            setNameError(notice);
        } else if (parser.errorCode === ROOM_AD_ERROR_DESCRIPTION) {
            setNewEventDescription(parser.filteredText);
            setDescriptionError(notice);
        }
    });

    /** The saved event comes back to the room after any notice: without one the window is done. */
    useMessageEvent<RoomEventEvent>(RoomEventEvent, () => {
        if (!isSavingRef.current) return;

        isSavingRef.current = false;
        setIsEditingPromote(false);
    });

    // AIR RoomEventViewCtrl "end_button": CancelEventMessageComposer(adId), then close the window.
    const endPromote = () => {
        SendMessageComposer(new CancelEventMessageComposer(eventId));
        setIsEditingPromote(false);
    };

    const isHandheld = useIsHandheld();

    if (isHandheld)
        return (
            <HandheldRoomPromoteEditView
                description={newEventDescription}
                descriptionError={descriptionError}
                name={newEventName}
                nameError={nameError}
                onClose={() => setIsEditingPromote(false)}
                onDescription={setNewEventDescription}
                onEnd={endPromote}
                onName={setNewEventName}
                onSave={updatePromote}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                uniqueKey="room-promote-edit"
                className="octane-room-promote-edit min-w-0 w-[min(340px,calc(100vw-16px))] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)]"
                theme="primary-slim"
            >
                <OctaneCardHeaderView headerText={LocalizeText('navigator.eventsettings.editcaption')} onCloseClick={() => setIsEditingPromote(false)} />
                <OctaneCardContentView className="text-black">
                    <div className="flex flex-col">
                        <Text bold className="octane-room-promote-edit__label">
                            {LocalizeText('navigator.eventsettings.name')}
                        </Text>
                        <OctaneInput
                            maxLength={ROOM_EVENT_NAME_MAX_LENGTH}
                            placeholder={LocalizeText('navigator.eventsettings.name')}
                            type="text"
                            value={newEventName}
                            onChange={(event) => setNewEventName(event.target.value)}
                        />
                        {nameError && (
                            <div className="octane-room-promote-edit__error" role="alert">
                                {nameError}
                            </div>
                        )}
                    </div>
                    <div className="flex flex-col">
                        <Text bold className="octane-room-promote-edit__label">
                            {LocalizeText('navigator.eventsettings.desc')}
                        </Text>
                        <textarea
                            className="min-h-[calc(1.5em+ .5rem+2px)] px-2 py-1 rounded-[.2rem] form-control-sm"
                            maxLength={ROOM_EVENT_DESCRIPTION_MAX_LENGTH}
                            placeholder={LocalizeText('navigator.eventsettings.desc')}
                            value={newEventDescription}
                            onChange={(event) => setNewEventDescription(event.target.value)}
                        ></textarea>
                        {descriptionError && (
                            <div className="octane-room-promote-edit__error" role="alert">
                                {descriptionError}
                            </div>
                        )}
                    </div>
                    <div className="flex flex-col gap-1">
                        <Button fullWidth variant="secondary" onClick={() => updatePromote()}>
                            {LocalizeText('navigator.eventsettings.edit')}
                        </Button>
                        <Button fullWidth variant="secondary" onClick={endPromote}>
                            {localizeWithFallback('navigator.eventsettings.end', 'End event')}
                        </Button>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
