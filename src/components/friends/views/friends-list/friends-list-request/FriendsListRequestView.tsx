import type { FC } from 'react';
import type { MessengerRequest } from '../../../../../api';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { FriendsListRequestItemView } from './FriendsListRequestItemView';
import type { FriendRequestRow } from './friendRequestRows';

interface FriendsListRequestViewProps {
    rows: FriendRequestRow[];
    onAccept: (request: MessengerRequest) => void;
    onDecline: (request: MessengerRequest) => void;
}

export const FriendsListRequestView: FC<FriendsListRequestViewProps> = ({ rows, onAccept, onDecline }) => (
    <NativeTextTree>
        <div className="hfl-requests">
            <div className="hfl-request-list">
                {rows.map((row, index) => (
                    <FriendsListRequestItemView
                        key={row.request.id}
                        request={row.request}
                        state={row.state}
                        odd={index % 2 === 1}
                        onAccept={onAccept}
                        onDecline={onDecline}
                    />
                ))}
            </div>
        </div>
    </NativeTextTree>
);
