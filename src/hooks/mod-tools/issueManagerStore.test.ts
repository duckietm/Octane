import type { IssueMessageData } from '@octane/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    forgetPendingPicks,
    ISSUE_STATE_OPEN,
    ISSUE_STATE_PICKED,
    type IssueManagerContext,
    onIssueInfo,
    pickBundle,
    resetTrackedIssues,
    useIssueManagerStore
} from './issueManagerStore';

const ME = 5;

const issue = (state: number, pickerUserId: number) =>
    ({
        issueId: 40,
        state,
        categoryId: 1,
        reportedCategoryId: 1,
        issueAgeInMilliseconds: 0,
        priority: 0,
        groupingId: 0,
        reporterUserId: 1,
        reporterUserName: 'a',
        reportedUserId: 2,
        reportedUserName: 'b',
        pickerUserId,
        pickerUserName: '',
        message: '',
        chatRecordId: 0,
        patterns: []
    }) as unknown as IssueMessageData;

const context = (): IssueManagerContext => ({
    userId: ME,
    pick: vi.fn(),
    release: vi.fn(),
    openHandler: vi.fn(),
    closeHandler: vi.fn(),
    refreshHandler: vi.fn(),
    notifyNewIssue: vi.fn(),
    isBrowserOpen: () => true
});

// The picked issue stayed in the pending list: releasing it later reopened the handler of a ticket nobody held.
describe('issue manager picks', () => {
    beforeEach(() => resetTrackedIssues());

    it('opens the handler for the pick answer, but not again after a release', () => {
        const ctx = context();

        onIssueInfo(issue(ISSUE_STATE_OPEN, -1), ctx);
        const bundleId = [...useIssueManagerStore.getState().bundles.keys()][0];
        pickBundle(bundleId, 'test', ctx);

        onIssueInfo(issue(ISSUE_STATE_PICKED, ME), ctx);
        expect(ctx.openHandler).toHaveBeenCalledTimes(1);
        expect(useIssueManagerStore.getState().pendingPick).toEqual([]);

        // Released: the server answers with the open state.
        onIssueInfo(issue(ISSUE_STATE_OPEN, -1), ctx);
        expect(ctx.openHandler).toHaveBeenCalledTimes(1);
    });

    it('forgets a pick that failed', () => {
        const ctx = context();

        onIssueInfo(issue(ISSUE_STATE_OPEN, -1), ctx);
        pickBundle([...useIssueManagerStore.getState().bundles.keys()][0], 'test', ctx);
        forgetPendingPicks([40]);

        onIssueInfo(issue(ISSUE_STATE_PICKED, 9), ctx);
        expect(ctx.openHandler).not.toHaveBeenCalled();
    });
});
