import {
    type IWiredPermanentVariable,
    WiredPermanentVariableSetComposer,
    WiredPermanentVariablesRequestComposer,
    WiredUserPermanentVariablesListEvent
} from '@octane/renderer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SendMessageComposer } from '../../api';
import { useMessageEvent } from '../events';

/** The server finds a holder by its key alone; every one of them is asked for as entity type 1 (a Habbo). */
const ENTITY_TYPE = 1;

/** A request the server dropped (its rate limit) does not keep the window loading. */
const LOADING_TIMEOUT_MS = 3000;

export interface WiredPermanentVariablesHolder {
    /** 1 a Habbo, 2 a pet, 4 a bot. */
    entityType: number;
    entityId: number;
    name: string;
    figure: string;
    ownerId: number;
    ownerName: string;
    variables: IWiredPermanentVariable[];
}

export interface WiredPermanentVariablesState {
    /** The holder with its permanent variables; null until the server answered for it. */
    holder: WiredPermanentVariablesHolder | null;
    isLoading: boolean;
    refresh: () => void;
    /** `action` is one of the official changes: 0 set, 1 create, 2 delete. */
    change: (variableId: string, value: number, action: number) => void;
}

/**
 * The permanent variables of one user, pet or bot (AIR VariableManagementDetailController), in the room or not.
 * Asked for when a holder key is given and dropped when it is not; the server answers every change with the list as
 * it then is.
 */
export const useWiredPermanentVariables = (holderKey: number | null): WiredPermanentVariablesState => {
    const [holder, setHolder] = useState<WiredPermanentVariablesHolder | null>(null);
    const [pending, setPending] = useState(0);
    const wantedRef = useRef(holderKey);

    wantedRef.current = holderKey;

    const refresh = useCallback(() => {
        if (holderKey === null) return;

        SendMessageComposer(new WiredPermanentVariablesRequestComposer(ENTITY_TYPE, holderKey));
        setPending((count) => count + 1);
    }, [holderKey]);

    useEffect(() => {
        setHolder(null);
        setPending(0);
        refresh();
    }, [refresh]);

    useEffect(() => {
        if (!pending) return;

        const timeout = window.setTimeout(() => setPending(0), LOADING_TIMEOUT_MS);

        return () => window.clearTimeout(timeout);
    }, [pending]);

    useMessageEvent<WiredUserPermanentVariablesListEvent>(WiredUserPermanentVariablesListEvent, (event) => {
        const parser = event.getParser();

        if (!parser || wantedRef.current === null || parser.entityId !== wantedRef.current) return;

        setHolder({
            entityType: parser.entityType,
            entityId: parser.entityId,
            name: parser.entityName,
            figure: parser.entityFigure,
            ownerId: parser.ownerId,
            ownerName: parser.ownerName,
            variables: [...parser.variables]
        });
        setPending(0);
    });

    const change = useCallback(
        (variableId: string, value: number, action: number) => {
            if (holderKey === null || !variableId) return;

            SendMessageComposer(new WiredPermanentVariableSetComposer(ENTITY_TYPE, holderKey, variableId, value, action));
            setPending((count) => count + 1);
        },
        [holderKey]
    );

    return { holder: holder?.entityId === holderKey ? holder : null, isLoading: pending > 0, refresh, change };
};
