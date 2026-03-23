/** Template year for recurring annual windows (non-leap); Feb 29 is not a valid bound. */
export const SCHEDULE_WINDOW_TEMPLATE_YEAR = 2001;

/**
 * @param {number} month 1–12
 * @param {number} year
 */
export function daysInMonth(month, year) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * @param {number} month 1–12
 * @param {number} day 1–31
 */
export function isValidMonthDay(month, day) {
    if (!Number.isInteger(month) || month < 1 || month > 12) {
        return false;
    }
    if (!Number.isInteger(day) || day < 1 || day > 31) {
        return false;
    }
    return day <= daysInMonth(month, SCHEDULE_WINDOW_TEMPLATE_YEAR);
}

/**
 * @param {number} month 1–12
 * @param {number} day 1–31
 * @returns {number} 1–365
 */
export function monthDayToOrdinal(month, day) {
    if (!isValidMonthDay(month, day)) {
        throw new Error('Invalid month/day for schedule window');
    }
    const start = Date.UTC(SCHEDULE_WINDOW_TEMPLATE_YEAR, 0, 1);
    const t = Date.UTC(SCHEDULE_WINDOW_TEMPLATE_YEAR, month - 1, day);
    return Math.floor((t - start) / 86400000) + 1;
}

/**
 * @returns {[number, number][]} inclusive ordinal segments in 1..365 (second segment only when window wraps year-end)
 */
export function windowToOrdinalSegments(monthStart, dayStart, monthEnd, dayEnd) {
    const s = monthDayToOrdinal(monthStart, dayStart);
    const e = monthDayToOrdinal(monthEnd, dayEnd);
    if (s <= e) {
        return [[s, e]];
    }
    return [
        [s, 365],
        [1, e],
    ];
}

function segmentsOverlap(a, b) {
    return !(a[1] < b[0] || b[1] < a[0]);
}

/**
 * @param {number|null} monthStart
 * @param {number|null} dayStart
 * @param {number|null} monthEnd
 * @param {number|null} dayEnd
 */
export function isYearRoundWindow(monthStart, dayStart, monthEnd, dayEnd) {
    return monthStart == null && monthEnd == null && dayStart == null && dayEnd == null;
}

/**
 * @param {number|null} monthStart
 * @param {number|null} dayStart
 * @param {number|null} monthEnd
 * @param {number|null} dayEnd
 * @param {number|null} monthStartB
 * @param {number|null} dayStartB
 * @param {number|null} monthEndB
 * @param {number|null} dayEndB
 */
export function windowsOverlap(monthStart, dayStart, monthEnd, dayEnd, monthStartB, dayStartB, monthEndB, dayEndB) {
    const aYr = isYearRoundWindow(monthStart, dayStart, monthEnd, dayEnd);
    const bYr = isYearRoundWindow(monthStartB, dayStartB, monthEndB, dayEndB);
    if (aYr || bYr) {
        return true;
    }
    const segsA = windowToOrdinalSegments(monthStart, dayStart, monthEnd, dayEnd);
    const segsB = windowToOrdinalSegments(monthStartB, dayStartB, monthEndB, dayEndB);
    for (const sa of segsA) {
        for (const sb of segsB) {
            if (segmentsOverlap(sa, sb)) {
                return true;
            }
        }
    }
    return false;
}

/**
 * @param {{ month_start: number|null, day_start: number|null, month_end: number|null, day_end: number|null }} a
 * @param {{ month_start: number|null, day_start: number|null, month_end: number|null, day_end: number|null }} b
 */
export function scheduleRowWindowsOverlap(a, b) {
    return windowsOverlap(a.month_start, a.day_start, a.month_end, a.day_end, b.month_start, b.day_start, b.month_end, b.day_end);
}

/**
 * @param {number} month 1–12
 * @param {number} day 1–31
 * @param {number|null} monthStart
 * @param {number|null} dayStart
 * @param {number|null} monthEnd
 * @param {number|null} dayEnd
 */
export function dateInWindow(month, day, monthStart, dayStart, monthEnd, dayEnd) {
    if (isYearRoundWindow(monthStart, dayStart, monthEnd, dayEnd)) {
        return true;
    }
    if (!isValidMonthDay(month, day)) {
        return false;
    }
    const L = monthDayToOrdinal(month, day);
    const segs = windowToOrdinalSegments(monthStart, dayStart, monthEnd, dayEnd);
    return segs.some(([lo, hi]) => L >= lo && L <= hi);
}

/**
 * @param {number|null} start
 * @param {number|null} end
 * @returns {Set<number>}
 */
export function monthsInWindow(start, end) {
    if (start == null && end == null) {
        return new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    }
    if (start == null || end == null) {
        throw new Error('month_start and month_end must both be null or both be set');
    }
    const months = new Set();
    if (start <= end) {
        for (let m = start; m <= end; m += 1) {
            months.add(m);
        }
    } else {
        for (let m = start; m <= 12; m += 1) {
            months.add(m);
        }
        for (let m = 1; m <= end; m += 1) {
            months.add(m);
        }
    }
    return months;
}

/**
 * @param {number} month 1–12
 * @param {number|null} start
 * @param {number|null} end
 */
export function monthInWindow(month, start, end) {
    return monthsInWindow(start, end).has(month);
}

/**
 * Month-only overlap (Phase 2). Prefer {@link windowsOverlap} when day bounds exist.
 * @param {[number|null, number|null]} a
 * @param {[number|null, number|null]} b
 */
export function rangesOverlap(a, b) {
    const setA = monthsInWindow(a[0], a[1]);
    const setB = monthsInWindow(b[0], b[1]);
    for (const m of setA) {
        if (setB.has(m)) {
            return true;
        }
    }
    return false;
}
