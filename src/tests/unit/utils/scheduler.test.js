import { jest } from '@jest/globals';

const mockSchedule = jest.fn();
jest.unstable_mockModule('node-cron', () => ({
    default: { schedule: mockSchedule },
}));

const { default: Scheduler } = await import('../../../utils/scheduler.js');

describe('Scheduler', () => {
    const mockLogger = { info: jest.fn() };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('returns early when no tasks', () => {
        const scheduler = new Scheduler({ logger: mockLogger, tasks: [] });
        scheduler.run();
        expect(mockSchedule).not.toHaveBeenCalled();
    });

    it('registers tasks when run with tasks', () => {
        const processFn = jest.fn();
        const scheduler = new Scheduler({ logger: mockLogger, tasks: [] });
        scheduler.run([
            { name: 'task1', schedule: '* * * * *', process: processFn },
        ]);
        expect(mockSchedule).toHaveBeenCalledWith('* * * * *', processFn);
    });
});
