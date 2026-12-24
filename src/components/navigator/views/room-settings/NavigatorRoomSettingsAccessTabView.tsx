import { GetSessionDataManager, RoomDataParser } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { CreateLinkEvent, type IRoomData, LocalizeText, localizeWithFallback, type RoomSettingsSaveErrorResult } from '../../../../api';
import { canSaveRoomPassword, ROOM_PASSWORD_MAX_LENGTH } from '../../../../api/navigator/roomPassword';
import { Button, Column, Flex, Text } from '../../../../common';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldRoomSettingsAccessView } from './HandheldRoomSettingsTabs';
import { NavigatorRoomSettingsFieldErrorView } from './NavigatorRoomSettingsFieldErrorView';
import { NavigatorRoomSettingsSectionView } from './NavigatorRoomSettingsSectionView';

interface NavigatorRoomSettingsTabViewProps {
    roomData: IRoomData;
    handleChange: (field: string, value: string | number | boolean) => void;
    errors?: RoomSettingsSaveErrorResult['errors'];
}

export const NavigatorRoomSettingsAccessTabView: FC<NavigatorRoomSettingsTabViewProps> = (props) => {
    const { roomData = null, handleChange = null, errors = {} } = props;
    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isTryingPassword, setIsTryingPassword] = useState(false);
    const isHandheld = useIsHandheld();

    const saveRoomPassword = () => {
        if (!isTryingPassword || !canSaveRoomPassword(password, confirmPassword)) return;

        handleChange('password', password);

        setPassword('');
        setConfirmPassword('');
        setIsTryingPassword(false);
    };

    // Picking another door mode leaves the password mode, also when it is the mode the room already has.
    const handleAccessChange: typeof handleChange = (field, value) => {
        if (field === 'lock_state') setIsTryingPassword(false);

        handleChange(field, value);
    };

    /** A room that kept its password goes straight back to the password mode; a new password can still be typed. */
    const pickPasswordMode = () => {
        if (roomData.hasPassword && roomData.lockState !== RoomDataParser.PASSWORD_STATE) {
            handleChange('lock_state', RoomDataParser.PASSWORD_STATE);
            return;
        }

        setIsTryingPassword(true);
    };

    const roomId = roomData?.roomId;
    const lockState = roomData?.lockState;

    // Another room, or a door mode the save changed: every other setting saved meanwhile (allow pets, ...) gave a new
    // roomData, and keyed on it the half-typed password was wiped and the password mode jumped back.
    useEffect(() => {
        setPassword('');
        setConfirmPassword('');
        setIsTryingPassword(false);
    }, [roomId, lockState]);

    // Habbo covers the door modes with the Builders Club notice while the room is locked; moderators still see them.
    const lockedByBuildersClub = !!roomData.hiddenByBc && !GetSessionDataManager().hasSecurity(4);

    if (isHandheld) {
        return (
            <HandheldRoomSettingsAccessView
                confirmPassword={confirmPassword}
                errors={errors}
                handleChange={handleAccessChange}
                isTryingPassword={isTryingPassword}
                lockedByBuildersClub={lockedByBuildersClub}
                password={password}
                roomData={roomData}
                saveRoomPassword={saveRoomPassword}
                onBuildersClubInfo={() => CreateLinkEvent('habbopages/builders-club/faq')}
                onConfirmPassword={setConfirmPassword}
                onPassword={setPassword}
                onPickPasswordMode={pickPasswordMode}
                onTryPassword={() => setIsTryingPassword(true)}
            />
        );
    }

    return (
        <NativeTextTree>
            <Column gap={1}>
                <Text bold className="octane-room-settings-caption">
                    {LocalizeText('navigator.roomsettings.roomaccess.caption')}
                </Text>
                <Text small>{LocalizeText('navigator.roomsettings.roomaccess.info')}</Text>
                {roomData.groupId > 0 && <Text small>{LocalizeText('navigator.roomsettings.roomaccess.guild.disclaimer')}</Text>}
            </Column>
            <Column gap={2}>
                {lockedByBuildersClub && (
                    <Column gap={1} className="rounded border p-2">
                        <Text bold>{LocalizeText('notification.builders_club.room_locked.title')}</Text>
                        <Text small>{LocalizeText('notification.builders_club.room_locked.message')}</Text>
                        <Button variant="secondary" onClick={() => CreateLinkEvent('habbopages/builders-club/faq')}>
                            {LocalizeText('notification.builders_club.room_locked.linkTitle')}
                        </Button>
                    </Column>
                )}
                {!lockedByBuildersClub && (
                    <NavigatorRoomSettingsSectionView title={LocalizeText('navigator.roomsettings.doormode')} gap={1}>
                        <Flex alignItems="center" gap={1}>
                            <Radio
                                name="lockState"
                                checked={roomData.lockState === RoomDataParser.OPEN_STATE && !isTryingPassword}
                                onCheckedChange={() => handleAccessChange('lock_state', RoomDataParser.OPEN_STATE)}
                            />
                            <Text>{LocalizeText('navigator.roomsettings.doormode.open')}</Text>
                        </Flex>
                        <Flex alignItems="center" gap={1}>
                            <Radio
                                name="lockState"
                                checked={roomData.lockState === RoomDataParser.DOORBELL_STATE && !isTryingPassword}
                                onCheckedChange={() => handleAccessChange('lock_state', RoomDataParser.DOORBELL_STATE)}
                            />
                            <Text>{LocalizeText('navigator.roomsettings.doormode.doorbell')}</Text>
                        </Flex>
                        <Flex alignItems="center" gap={1}>
                            <Radio
                                name="lockState"
                                checked={roomData.lockState === RoomDataParser.INVISIBLE_STATE && !isTryingPassword}
                                onCheckedChange={() => handleAccessChange('lock_state', RoomDataParser.INVISIBLE_STATE)}
                            />
                            <Text>{LocalizeText('navigator.roomsettings.doormode.invisible')}</Text>
                        </Flex>
                        <Flex alignItems="center" gap={1}>
                            <Radio
                                name="lockState"
                                checked={roomData.lockState === RoomDataParser.FRIENDS_ONLY_STATE && !isTryingPassword}
                                onCheckedChange={() => handleAccessChange('lock_state', RoomDataParser.FRIENDS_ONLY_STATE)}
                            />
                            <Text>{localizeWithFallback('roomsettings.access_rights.friends', 'Friends Only')}</Text>
                        </Flex>
                        <Flex fullWidth gap={1}>
                            <Radio
                                name="lockState"
                                checked={roomData.lockState === RoomDataParser.PASSWORD_STATE || isTryingPassword}
                                onCheckedChange={pickPasswordMode}
                            />
                            {!isTryingPassword && roomData.lockState !== RoomDataParser.PASSWORD_STATE && (
                                <Text>{LocalizeText('navigator.roomsettings.doormode.password')}</Text>
                            )}
                            {(isTryingPassword || roomData.lockState === RoomDataParser.PASSWORD_STATE) && (
                                <Column gap={1}>
                                    <Text>{LocalizeText('navigator.roomsettings.doormode.password')}</Text>
                                    <input
                                        type="password"
                                        className="form-control form-control-sm"
                                        maxLength={ROOM_PASSWORD_MAX_LENGTH}
                                        value={password}
                                        onChange={(event) => setPassword(event.target.value)}
                                        placeholder={LocalizeText('navigator.roomsettings.password')}
                                        onFocus={() => setIsTryingPassword(true)}
                                    />
                                    <NavigatorRoomSettingsFieldErrorView error={errors.password} />
                                    {!errors.password && isTryingPassword && password.length <= 0 && (
                                        <Text bold small variant="danger">
                                            {LocalizeText('navigator.roomsettings.passwordismandatory')}
                                        </Text>
                                    )}
                                    <input
                                        type="password"
                                        className="form-control form-control-sm"
                                        maxLength={ROOM_PASSWORD_MAX_LENGTH}
                                        value={confirmPassword}
                                        onChange={(event) => setConfirmPassword(event.target.value)}
                                        onBlur={saveRoomPassword}
                                        placeholder={LocalizeText('navigator.roomsettings.passwordconfirm')}
                                    />
                                    {isTryingPassword && password.length > 0 && password !== confirmPassword && (
                                        <Text bold small variant="danger">
                                            {LocalizeText('navigator.roomsettings.invalidconfirm')}
                                        </Text>
                                    )}
                                </Column>
                            )}
                        </Flex>
                    </NavigatorRoomSettingsSectionView>
                )}
                <NavigatorRoomSettingsSectionView title={LocalizeText('navigator.roomsettings.pets')} gap={1}>
                    <Flex alignItems="center" gap={1}>
                        <Checkbox checked={roomData.muteAllPets} onCheckedChange={(nextChecked) => handleChange('mute_all_pets', nextChecked)} />
                        <Text>{LocalizeText('navigator.roomsettings.mute_all_pets')}</Text>
                    </Flex>
                    <Flex alignItems="center" gap={1}>
                        <Checkbox checked={roomData.allowPets} onCheckedChange={(nextChecked) => handleChange('allow_pets', nextChecked)} />
                        <Text>{LocalizeText('navigator.roomsettings.allowpets')}</Text>
                    </Flex>
                    <Flex alignItems="center" gap={1}>
                        <Checkbox checked={roomData.allowPetsEat} onCheckedChange={(nextChecked) => handleChange('allow_pets_eat', nextChecked)} />
                        <Text>{LocalizeText('navigator.roomsettings.allowfoodconsume')}</Text>
                    </Flex>
                </NavigatorRoomSettingsSectionView>
            </Column>
        </NativeTextTree>
    );
};
