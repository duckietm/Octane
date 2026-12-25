import { AddSpamWallPostItMessageComposer, GetRoomEngine, RequestSpamWallPostItMessageEvent, RoomObjectCategory } from '@octane/renderer';
import { useState } from 'react';
import { SendMessageComposer } from '../../../../api';
import { clampStickieText } from '../../../../api/room/stickieText';
import { useMessageEvent } from '../../../events';
import { useInventoryFurni } from '../../../inventory';

const useFurnitureSpamWallPostItWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [, setCategory] = useState(-1);
    const [, setItemType] = useState('');
    const [location, setLocation] = useState('');
    const [color, setColor] = useState('0');
    const [text, setText] = useState('');
    const [canModify, setCanModify] = useState(false);
    const { getWallItemById = null } = useInventoryFurni('getWallItemById');

    /** The bin: the note is thrown away and stays in the inventory, as AIR's `sendDelete` does. */
    const discard = () => {
        setObjectId(-1);
        setCategory(-1);
        setItemType('');
        setLocation('');
        setColor('0');
        setText('');
        setCanModify(false);
    };

    /** Posts the note. The server drops one over its limit without a word, so the text is cut to what it takes. */
    const onClose = () => {
        SendMessageComposer(new AddSpamWallPostItMessageComposer(objectId, location, color, clampStickieText(text)));
        discard();
    };

    useMessageEvent<RequestSpamWallPostItMessageEvent>(RequestSpamWallPostItMessageEvent, (event) => {
        const parser = event.getParser();

        setObjectId(parser.itemId);
        setCategory(RoomObjectCategory.WALL);

        const inventoryItem = getWallItemById(parser.itemId);

        let itemType = 'post_it';

        if (inventoryItem) {
            const wallItemType = GetRoomEngine().getFurnitureWallName(inventoryItem.type);

            if (wallItemType.match('post_it_')) itemType = wallItemType;
        }

        setItemType(itemType);
        setLocation(parser.location);
        setColor('FFFF33');
        setText('');
        setCanModify(true);
    });

    return { objectId, color, setColor, text, setText, canModify, onClose, discard };
};

export const useFurnitureSpamWallPostItWidget = useFurnitureSpamWallPostItWidgetState;
