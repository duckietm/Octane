/* @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    report: null as unknown,
    sendReport: vi.fn(),
    ignoreUser: vi.fn(),
    isUserIgnored: vi.fn(() => false)
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    CallForHelpMessageComposer: class {},
    GetSessionDataManager: () => ({ userId: 1, ignoreUser: mocks.ignoreUser, isUserIgnored: mocks.isUserIgnored })
}));
vi.mock('../../../hooks', () => ({
    useHelp: () => ({ activeReport: mocks.report, setActiveReport: vi.fn(), sendReport: mocks.sendReport }),
    useModTools: () => ({ cfhCategories: [] })
}));
vi.mock('../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));

import { ReportType } from '../../../api';
import { ReportSummaryView } from './ReportSummaryView';

const submit = (cfhTopic: number, reportedUserId = 42) => {
    mocks.report = { reportType: ReportType.BULLY, reportedUserId, cfhTopic, roomId: 1, message: 'Test 1', reportedChats: [], leaveRoom: false };
    render(<ReportSummaryView />);
    fireEvent.click(screen.getByRole('button'));
};

describe('sending a report', () => {
    beforeEach(() => mocks.isUserIgnored.mockReturnValue(false));

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('puts the reported player on ignore', () => {
        submit(12);

        expect(mocks.sendReport).toHaveBeenCalledTimes(1);
        expect(mocks.ignoreUser.mock.calls).toEqual([[42]]);
    });

    it('does not ignore somebody who may harm themselves, somebody already ignored, or nobody in particular', () => {
        submit(21);
        cleanup();
        submit(12, 0);
        cleanup();
        mocks.isUserIgnored.mockReturnValue(true);
        submit(12);

        expect(mocks.sendReport).toHaveBeenCalledTimes(3);
        expect(mocks.ignoreUser).not.toHaveBeenCalled();
    });
});
