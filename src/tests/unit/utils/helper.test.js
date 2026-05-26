import { jest } from '@jest/globals';
import Helper from '../../../utils/helper.js';

describe('Helper', () => {
    describe('isPlainObject', () => {
        it('returns true for plain objects', () => {
            expect(Helper.isPlainObject({ key: 'value' })).toBe(true);
        });

        it('returns false for arrays', () => {
            expect(Helper.isPlainObject([])).toBe(false);
        });

        it('returns false for null', () => {
            expect(Helper.isPlainObject(null)).toBe(false);
        });
    });

    describe('parseJsonValue', () => {
        it('parses valid json strings', () => {
            expect(Helper.parseJsonValue('{"enabled":true}')).toEqual({ enabled: true });
        });

        it('returns null for invalid json strings', () => {
            expect(Helper.parseJsonValue('{invalid')).toBeNull();
        });

        it('returns non-string values as-is', () => {
            const value = { enabled: true };
            expect(Helper.parseJsonValue(value)).toBe(value);
        });
    });

    describe('normalizeBoolean', () => {
        it('normalizes boolean-like strings', () => {
            expect(Helper.normalizeBoolean('1')).toBe(true);
            expect(Helper.normalizeBoolean('false')).toBe(false);
            expect(Helper.normalizeBoolean(true)).toBe(true);
            expect(Helper.normalizeBoolean(false)).toBe(false);
            expect(Helper.normalizeBoolean(1)).toBe(true);
            expect(Helper.normalizeBoolean(0)).toBe(false);
            expect(Helper.normalizeBoolean(' TRUE ')).toBe(true);
            expect(Helper.normalizeBoolean('0')).toBe(false);
        });

        it('returns undefined for unsupported values', () => {
            expect(Helper.normalizeBoolean('maybe')).toBeUndefined();
            expect(Helper.normalizeBoolean({})).toBeUndefined();
            expect(Helper.normalizeBoolean(null)).toBeUndefined();
            expect(Helper.normalizeBoolean(undefined)).toBeUndefined();
        });
    });

    describe('normalizeString', () => {
        it('trims string values', () => {
            expect(Helper.normalizeString('  Dallas  ')).toBe('Dallas');
        });

        it('returns empty string for non-string values', () => {
            expect(Helper.normalizeString(null)).toBe('');
            expect(Helper.normalizeString(123)).toBe('');
        });
    });

    describe('normalizeOptionalString', () => {
        it('returns null when trimmed value is empty', () => {
            expect(Helper.normalizeOptionalString('   ')).toBeNull();
        });

        it('returns trimmed string when content exists', () => {
            expect(Helper.normalizeOptionalString(' Suite 100 ')).toBe('Suite 100');
        });

        it('returns null for null input', () => {
            expect(Helper.normalizeOptionalString(null)).toBeNull();
        });
    });

    describe('toFixed', () => {
        it('truncates to zero decimal places by default', () => {
            expect(Helper.toFixed(3.14159)).toBe(3);
        });
        it('truncates to specified decimal places', () => {
            expect(Helper.toFixed(3.14159, 2)).toBe(3.14);
        });
        it('does not round up', () => {
            expect(Helper.toFixed(3.999, 2)).toBe(3.99);
        });
        it('handles zero', () => {
            expect(Helper.toFixed(0, 2)).toBe(0);
        });
    });

    describe('toPercent', () => {
        it('converts decimal to percentage', () => {
            expect(Helper.toPercent(0.5)).toBe(50);
        });
        it('handles zero', () => {
            expect(Helper.toPercent(0)).toBe(0);
        });
        it('handles one', () => {
            expect(Helper.toPercent(1)).toBe(100);
        });
    });

    describe('replacer', () => {
        it('replaces placeholders with object values', () => {
            const template = 'Hello {name}, your code is {code}';
            const result = Helper.replacer(template, { name: 'Alice', code: 'ABC123' });
            expect(result).toBe('Hello Alice, your code is ABC123');
        });
        it('replaces multiple occurrences of same placeholder', () => {
            const template = '{x} and {x}';
            const result = Helper.replacer(template, { x: 'same' });
            expect(result).toBe('same and same');
        });
        it('returns string unchanged when replaceObj is not object', () => {
            expect(Helper.replacer('hello', null)).toBe('hello');
            expect(Helper.replacer('hello', undefined)).toBe('hello');
        });
    });

    describe('splitDateRangeIntoChunks', () => {
        it('splits date range into requested number of chunks', () => {
            const start = new Date('2024-01-01');
            const end = new Date('2024-01-10');
            const chunks = Helper.splitDateRangeIntoChunks(start, end, 3);
            expect(chunks).toHaveLength(3);
            expect(chunks[0]).toEqual({ start: '2024-01-01', end: '2024-01-04' });
            expect(chunks[1]).toEqual({ start: '2024-01-05', end: '2024-01-07' });
            expect(chunks[2]).toEqual({ start: '2024-01-08', end: '2024-01-10' });
        });
        it('handles remainder days across chunks', () => {
            const start = new Date('2024-01-01');
            const end = new Date('2024-01-05');
            const chunks = Helper.splitDateRangeIntoChunks(start, end, 3);
            expect(chunks).toHaveLength(3);
        });
        it('uses custom format when provided', () => {
            const start = new Date('2024-01-01');
            const end = new Date('2024-01-02');
            const chunks = Helper.splitDateRangeIntoChunks(start, end, 1, 'dd/MM/yyyy');
            expect(chunks[0].start).toBe('01/01/2024');
        });
    });

    describe('generatePromoCode', () => {
        it('generates code with default format (3 blocks of 4)', () => {
            const code = Helper.generatePromoCode();
            const parts = code.split('-');
            expect(parts).toHaveLength(3);
            expect(parts.every((p) => p.length === 4)).toBe(true);
        });
        it('generates code with custom options', () => {
            const code = Helper.generatePromoCode({ blocks: 2, blockLength: 3 });
            const parts = code.split('-');
            expect(parts).toHaveLength(2);
            expect(parts.every((p) => p.length === 3)).toBe(true);
        });
    });

    describe('arrayToObject', () => {
        it('maps array to object by key', () => {
            const arr = [
                { id: 1, name: 'a' },
                { id: 2, name: 'b' },
            ];
            const result = Helper.arrayToObject(arr, 'id');
            expect(result).toEqual({ 1: { id: 1, name: 'a' }, 2: { id: 2, name: 'b' } });
        });
        it('maps array to object with value key', () => {
            const arr = [
                { id: 1, name: 'a' },
                { id: 2, name: 'b' },
            ];
            const result = Helper.arrayToObject(arr, 'id', 'name');
            expect(result).toEqual({ 1: 'a', 2: 'b' });
        });
    });

    describe('generateWavHeader', () => {
        it('returns 44-byte buffer', () => {
            const header = Helper.generateWavHeader(100);
            expect(header).toBeInstanceOf(Buffer);
            expect(header.length).toBe(44);
        });
        it('uses default sample rate and channels', () => {
            const header = Helper.generateWavHeader(100);
            expect(header.readUInt32LE(24)).toBe(16000);
            expect(header.readUInt16LE(22)).toBe(1);
        });
        it('uses custom options', () => {
            const header = Helper.generateWavHeader(200, { sampleRate: 44100, channels: 2 });
            expect(header.readUInt32LE(24)).toBe(44100);
            expect(header.readUInt16LE(22)).toBe(2);
        });
        it('includes data length in header', () => {
            const header = Helper.generateWavHeader(500);
            expect(header.readUInt32LE(40)).toBe(500);
        });
    });
});

describe('Helper.generatePublicAssetUrl', () => {
    it('returns path when path is falsy', () => {
        expect(Helper.generatePublicAssetUrl(null)).toBe(null);
        expect(Helper.generatePublicAssetUrl('')).toBe('');
    });
    it('returns path as-is when it is valid URL', () => {
        expect(Helper.generatePublicAssetUrl('https://cdn.example.com/file.png')).toBe('https://cdn.example.com/file.png');
    });
    it('prepends ASSET_URL when path is not valid URL', () => {
        const result = Helper.generatePublicAssetUrl('relative/path.png');
        expect(result).toContain('relative/path.png');
        expect(result.endsWith('relative/path.png')).toBe(true);
    });
});

describe('Helper.parseSortList', () => {
    it('filters out non-sortable fields and maps to database columns', () => {
        const sortable = { name: 'User', id: 'User' };
        const database = { col: (s) => s };
        const result = Helper.parseSortList(
            [
                ['name', 'asc'],
                ['unknown', 'desc'],
            ],
            sortable,
            database,
        );
        expect(result).toHaveLength(1);
        expect(result[0][0]).toBe('User.name');
        expect(result[0][1]).toBe('asc');
    });
    it('uses field name when no alias in sortable', () => {
        const sortable = { id: null };
        const database = { col: (s) => s };
        const result = Helper.parseSortList([['id', 'desc']], sortable, database);
        expect(result[0][0]).toBe('id');
    });
});

describe('Helper.generateAssetUrl', () => {
    it('returns path when path is falsy', () => {
        expect(Helper.generateAssetUrl(null)).toBe(null);
        expect(Helper.generateAssetUrl('')).toBe('');
    });
    it('returns protected URL for relative path', () => {
        const result = Helper.generateAssetUrl('relative/path.png');
        expect(result).toContain('relative');
        expect(result).toContain('path.png');
        expect(result).toMatch(/\d+:[a-f0-9]+/);
    });
    it('returns protected URL for absolute URL without modifying origin', () => {
        const result = Helper.generateAssetUrl('https://cdn.example.com/file.png');
        expect(result).toContain('https://cdn.example.com/');
        expect(result).toMatch(/\d+:[a-f0-9]+\/file\.png/);
    });
});

describe('Helper.generateProtectedUrl', () => {
    it('returns undefined when url is undefined', () => {
        expect(Helper.generateProtectedUrl(undefined)).toBe(undefined);
    });
    it('returns null when url is null', () => {
        expect(Helper.generateProtectedUrl(null)).toBe(null);
    });
    it('generates URL with token and expiration', () => {
        const url = 'https://example.com/assets/audio/file.mp3';
        const result = Helper.generateProtectedUrl(url, { expiration: 15 });
        expect(result).toMatch(/https:\/\/example\.com\/assets\/audio\/\d+:[a-f0-9]+\/file\.mp3/);
    });
    it('uses default expiration when not provided', () => {
        const url = 'https://example.com/file.mp3';
        const result = Helper.generateProtectedUrl(url);
        expect(result).toMatch(/\d+:[a-f0-9]+/);
    });
});

describe('Helper.verifyProtectedUrl', () => {
    const originalEnv = process.env;
    beforeAll(() => {
        process.env = { ...originalEnv, S3_ACCESS_KEY_ID: 'key', S3_SECRET_ACCESS_KEY: 'secret' };
    });
    afterAll(() => {
        process.env = originalEnv;
    });
    it('returns false when token is expired', () => {
        const token = '1:hash';
        expect(Helper.verifyProtectedUrl(token, 'file.mp3')).toBe(false);
    });
    it('returns false when expires is NaN', () => {
        expect(Helper.verifyProtectedUrl('invalid:hash', 'file.mp3')).toBe(false);
    });
    it('returns true when token and hash are valid', () => {
        const url = Helper.generateProtectedUrl('https://example.com/audio/file.mp3', { expiration: 15 });
        const match = url.match(/\/(\d+:[a-f0-9]+)\/file\.mp3/);
        expect(match).toBeTruthy();
        expect(Helper.verifyProtectedUrl(match[1], 'file')).toBe(true);
    });
    it('returns false when hash does not match', () => {
        const expires = Date.now() + 60000;
        expect(Helper.verifyProtectedUrl(`${expires}:wronghash`, 'file.mp3')).toBe(false);
    });
});
