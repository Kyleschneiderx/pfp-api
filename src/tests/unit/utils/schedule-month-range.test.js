import {
    dateInWindow,
    isValidMonthDay,
    monthDayToOrdinal,
    monthInWindow,
    monthsInWindow,
    rangesOverlap,
    scheduleRowWindowsOverlap,
    windowsOverlap,
} from '../../../utils/schedule-month-range.js';

describe('schedule-month-range', () => {
    describe('monthsInWindow', () => {
        it('treats null bounds as full year', () => {
            expect(monthsInWindow(null, null)).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
        });

        it('returns linear inclusive range', () => {
            expect(monthsInWindow(2, 3)).toEqual(new Set([2, 3]));
        });

        it('returns wrap range when start > end', () => {
            expect(monthsInWindow(11, 2)).toEqual(new Set([11, 12, 1, 2]));
        });

        it('throws when only one bound is null', () => {
            expect(() => monthsInWindow(1, null)).toThrow();
            expect(() => monthsInWindow(null, 12)).toThrow();
        });
    });

    describe('monthInWindow', () => {
        it('returns true for March in Feb–Mar', () => {
            expect(monthInWindow(3, 2, 3)).toBe(true);
        });

        it('returns false for April in Feb–Mar', () => {
            expect(monthInWindow(4, 2, 3)).toBe(false);
        });
    });

    describe('rangesOverlap', () => {
        it('returns false for disjoint linear ranges', () => {
            expect(rangesOverlap([2, 3], [4, 8])).toBe(false);
        });

        it('returns true when linear ranges share a month', () => {
            expect(rangesOverlap([2, 4], [4, 8])).toBe(true);
        });

        it('returns true for year-round vs any range', () => {
            expect(rangesOverlap([null, null], [6, 7])).toBe(true);
        });

        it('detects overlap with wrap ranges', () => {
            expect(rangesOverlap([11, 2], [1, 1])).toBe(true);
            expect(rangesOverlap([11, 2], [5, 6])).toBe(false);
        });
    });

    describe('isValidMonthDay', () => {
        it('rejects impossible dates', () => {
            expect(isValidMonthDay(2, 30)).toBe(false);
            expect(isValidMonthDay(4, 31)).toBe(false);
        });

        it('accepts Feb 28 in template year', () => {
            expect(isValidMonthDay(2, 28)).toBe(true);
        });
    });

    describe('monthDayToOrdinal', () => {
        it('maps Jan 1 to 1', () => {
            expect(monthDayToOrdinal(1, 1)).toBe(1);
        });
    });

    describe('windowsOverlap', () => {
        it('returns true when either window is year-round', () => {
            expect(windowsOverlap(null, null, null, null, 3, 1, 4, 1)).toBe(true);
            expect(windowsOverlap(1, 1, 2, 1, null, null, null, null)).toBe(true);
        });

        it('returns false for Jan 20–Feb 21 vs Mar 1–Apr 1', () => {
            expect(windowsOverlap(1, 20, 2, 21, 3, 1, 4, 1)).toBe(false);
        });

        it('returns true for overlapping day-level windows in same months', () => {
            expect(windowsOverlap(3, 1, 4, 15, 3, 10, 5, 1)).toBe(true);
        });

        it('detects wrap window overlap', () => {
            expect(windowsOverlap(11, 15, 2, 10, 1, 1, 1, 5)).toBe(true);
        });
    });

    describe('dateInWindow', () => {
        it('returns true for year-round', () => {
            expect(dateInWindow(6, 15, null, null, null, null)).toBe(true);
        });

        it('returns true on inclusive end day', () => {
            expect(dateInWindow(2, 21, 1, 20, 2, 21)).toBe(true);
        });
    });

    describe('scheduleRowWindowsOverlap', () => {
        it('matches windowsOverlap for row shapes', () => {
            const a = { month_start: 1, day_start: 20, month_end: 2, day_end: 21 };
            const b = { month_start: 3, day_start: 1, month_end: 4, day_end: 1 };
            expect(scheduleRowWindowsOverlap(a, b)).toBe(false);
        });
    });
});
