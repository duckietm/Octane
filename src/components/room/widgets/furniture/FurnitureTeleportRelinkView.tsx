import {
    GetRoomEngine,
    GetSessionDataManager,
    RelinkTeleportComposer,
    RoomObjectCategory,
    RoomObjectVariable,
    TeleportRelinkResultEvent
} from '@octane/renderer';
import { type FC, useState } from 'react';
import { listTeleportRelinkCandidates, localizeWithFallback, SendMessageComposer, type TeleportRelinkObject } from '../../../../api';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import '../../../../css/room/FurniWindowsCAir.css';
import { useFurniWindowLifetime, useMessageEvent, useTeleportRelinkWidget, useUserDataSnapshot } from '../../../../hooks';

/** The floor furni of the active room in the form the candidate list reads. */
const roomTeleportObjects = (): TeleportRelinkObject[] => {
    const engine = GetRoomEngine();

    return (engine.getRoomObjects(engine.activeRoomId, RoomObjectCategory.FLOOR) ?? []).map((object) => {
        const model = object.model;
        const typeId = model?.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID) ?? 0;

        return {
            id: object.id,
            ownerId: model?.getValue<number>(RoomObjectVariable.FURNITURE_OWNER_ID) ?? 0,
            teleportTargetId: Number(model?.getValue<number>(RoomObjectVariable.FURNITURE_TELEPORT_TARGET_ID) ?? 0),
            name: (typeId > 0 && GetSessionDataManager().getFloorItemData(typeId)?.name) || object.type
        };
    });
};

/** Pairs one of the player's teleports with another of their teleports in the room; the old partners are unlinked. */
export const FurnitureTeleportRelinkView: FC = () => {
    const { sourceId, close } = useTeleportRelinkWidget();
    const userData = useUserDataSnapshot();
    const [pendingId, setPendingId] = useState(-1);
    const [error, setError] = useState('');

    // Read from the room on every render: kept from the first render, it listed the teleports of the room the window
    // was opened in (or none, before the next room's furni had loaded).
    const candidates = sourceId === -1 ? [] : listTeleportRelinkCandidates(roomTeleportObjects(), userData?.userId ?? 0, sourceId);

    useFurniWindowLifetime(sourceId, RoomObjectCategory.FLOOR, close);

    useMessageEvent<TeleportRelinkResultEvent>(TeleportRelinkResultEvent, (event) => {
        if (sourceId === -1 || pendingId === -1) return;

        setPendingId(-1);

        if (event.getParser()?.result === 0) {
            setError('');
            close();
        } else {
            setError(localizeWithFallback('furni.teleport.relink.failed', 'These teleports could not be linked.'));
        }
    });

    if (sourceId === -1) return null;

    const relink = (targetId: number) => {
        setError('');
        setPendingId(targetId);
        SendMessageComposer(new RelinkTeleportComposer(sourceId, targetId));
    };

    const onClose = () => {
        setPendingId(-1);
        setError('');
        close();
    };

    return (
        <NativeTextTree>
            <OctaneCardView
                className="octane-teleport-relink"
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                theme="primary-slim"
            >
                <OctaneCardHeaderView headerText={localizeWithFallback('furni.teleport.relink.title', 'Link teleport')} onCloseClick={onClose} />
                <OctaneCardContentView gap={2}>
                    <Text small>
                        {localizeWithFallback('furni.teleport.relink.info', 'Pick the teleport this one should lead to. Both lose their old partner.')}
                    </Text>
                    {error && (
                        <Text small className="text-danger" role="alert">
                            {error}
                        </Text>
                    )}
                    {candidates.length === 0 ? (
                        <Text small>{localizeWithFallback('furni.teleport.relink.none', 'You have no other teleports in this room.')}</Text>
                    ) : (
                        <div className="octane-teleport-relink__list">
                            {candidates.map((candidate) => (
                                <BaseButton
                                    key={candidate.id}
                                    className="octane-teleport-relink__item"
                                    disabled={pendingId !== -1 || candidate.isCurrentPartner}
                                    onClick={() => relink(candidate.id)}
                                >
                                    {candidate.isCurrentPartner
                                        ? `${candidate.name} #${candidate.id} (${localizeWithFallback('furni.teleport.relink.current', 'linked now')})`
                                        : `${candidate.name} #${candidate.id}`}
                                </BaseButton>
                            ))}
                        </div>
                    )}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
