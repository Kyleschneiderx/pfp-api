import crypto from 'crypto';
import * as dateFns from 'date-fns';
import { ASSET_URL, ASSETS_ENDPOINT_EXPIRATION_IN_MINUTES, DEEPLINK_URL } from '../constants/index.js';

export default class Helper {
    static isPlainObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    static parseJsonValue(value) {
        if (typeof value !== 'string') {
            return value;
        }

        try {
            return JSON.parse(value);
        } catch (error) {
            return null;
        }
    }

    static normalizeBoolean(value) {
        if (typeof value === 'boolean') {
            return value;
        }

        if (typeof value === 'number') {
            return value !== 0;
        }

        if (typeof value === 'string') {
            const normalized = value.trim().toLowerCase();

            if (normalized === 'true' || normalized === '1') {
                return true;
            }

            if (normalized === 'false' || normalized === '0') {
                return false;
            }
        }

        return undefined;
    }

    static normalizeString(value) {
        return typeof value === 'string' ? value.trim() : '';
    }

    static normalizeOptionalString(value) {
        const normalized = this.normalizeString(value);
        return normalized || null;
    }

    static validateOptionalString(value, { label, maxLength }) {
        if (value === undefined || value === null || value === '') {
            return;
        }

        if (typeof value !== 'string') {
            throw new Error(`${label} should be string.`);
        }

        if (value.trim().length > maxLength) {
            throw new Error(`${label} should not exceed ${maxLength} characters.`);
        }
    }

    static parseCoordinateValue(value) {
        if (value === undefined || value === null || value === '') {
            return null;
        }

        const parsed = Number(value);

        return Number.isFinite(parsed) ? parsed : Number.NaN;
    }
    /**
     * Parse sort parameter for report query
     *
     * @param {Array} sort Array of sort query
     * @example [ [ { field }, { order } ] ]
     * @param {object} sortable Sortable fields
     * @example { { field }: { alias } }
     * @param {object} database Database instance to tailor the parsed sort to provided database instance
     * @returns {Array}
     */
    static parseSortList(array, sortable, database) {
        return array
            .filter((sort) => Object.keys(sortable).includes(sort[0]))
            .map((sort) => {
                sort[0] = database.col(sortable[sort[0]] ? `${sortable[sort[0]]}.${sort[0]}` : sort[0]);
                return sort;
            });
    }

    static generatePublicAssetUrl(path) {
        if (!path) return path;

        try {
            new URL(path);

            return path;
        } catch (error) {
            /** empty */
            return `${ASSET_URL}/${path}`;
        }
    }

    static generateAssetUrl(path) {
        if (!path) return path;

        try {
            new URL(path);
        } catch (error) {
            /** empty */
            path = `${ASSET_URL}/${path}`;
        }
        return this.generateProtectedUrl(path, { expiration: ASSETS_ENDPOINT_EXPIRATION_IN_MINUTES });
    }

    static generateProtectedUrl(url, options = { expiration: 15 }) {
        if (url === undefined || url === null) return url;

        const urlObject = new URL(url);

        let urlBreakdown = urlObject.pathname.split('/');

        const file = urlBreakdown.pop();

        const [filename, filetype] = file.split('.');

        const expires = Date.now() + options.expiration * 60 * 1000;

        const secret = `${process.env.S3_ACCESS_KEY_ID}|${process.env.S3_SECRET_ACCESS_KEY}`;

        const hash = crypto.createHmac('sha256', secret).update(`${filename}:${expires}`).digest('hex');

        urlBreakdown = [...urlBreakdown, `${expires}:${hash}`, `${filename}.${filetype}`];

        return `${urlObject.origin}${urlBreakdown.join('/')}`;
    }

    static verifyProtectedUrl(token, filename) {
        const [expires, hash] = token.split(':');

        if (Date.now() > Number(expires) || Number.isNaN(Number(expires))) {
            return false;
        }

        const secret = `${process.env.S3_ACCESS_KEY_ID}|${process.env.S3_SECRET_ACCESS_KEY}`;

        const validHash = crypto.createHmac('sha256', secret).update(`${filename}:${expires}`).digest('hex');

        return hash === validHash;
    }

    static replacer = (string, replaceObj) => {
        if (replaceObj != null && typeof replaceObj === 'object') {
            Object.keys(replaceObj).forEach((key) => {
                string = string.replace(new RegExp(`{${key}}`, 'g'), replaceObj[key]);
            });
        }
        return string;
    };

    static toFixed(number, decimalPlace = 0) {
        const factor = 10 ** decimalPlace;

        return Math.trunc(number * factor) / factor;
    }

    static toPercent(number) {
        return number * 100;
    }

    static splitDateRangeIntoChunks(start, end, splitCount, format = 'yyyy-MM-dd') {
        const totalDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        const baseChunkSize = Math.floor(totalDays / splitCount);
        const remainder = totalDays % splitCount;
        const chunks = [];
        let currentStart = start;

        for (let i = 0; i < splitCount; i += 1) {
            const extraDay = i < remainder ? 1 : 0;
            const chunkSize = baseChunkSize + extraDay;
            const currentEnd = dateFns.addDays(currentStart, chunkSize - 1);

            chunks.push({
                start: dateFns.format(currentStart, format),
                end: dateFns.format(currentEnd > end ? end : currentEnd, format),
            });

            currentStart = dateFns.addDays(currentEnd, 1);
        }

        return chunks;
    }

    static generateWavHeader(dataLength, options = {}) {
        const header = Buffer.alloc(44);
        const sampleRate = options?.sampleRate ?? 16000;
        const channels = options?.channels ?? 1;

        // RIFF identifier 'RIFF'
        header.write('RIFF', 0);
        // RIFF chunk length
        header.writeUInt32LE(36 + dataLength, 4);
        // RIFF type 'WAVE'
        header.write('WAVE', 8);
        // Format chunk identifier 'fmt '
        header.write('fmt ', 12);
        // Format chunk length
        header.writeUInt32LE(16, 16);
        // Audio format (1 = PCM)
        header.writeUInt16LE(1, 20);
        // Number of channels
        header.writeUInt16LE(channels, 22);
        // Sample rate
        header.writeUInt32LE(sampleRate, 24);
        // Byte rate (sample rate * block align)
        header.writeUInt32LE(sampleRate * channels * 2, 28);
        // Block align (channels * bytes per sample)
        header.writeUInt16LE(channels * 2, 32);
        // Bits per sample
        header.writeUInt16LE(16, 34);
        // Data chunk identifier 'data'
        header.write('data', 36);
        // Data chunk length
        header.writeUInt32LE(dataLength, 40);

        return header;
    }

    static arrayToObject(array, key, value = null) {
        return Object.fromEntries(array.map((item) => [item[key], value ? item[value] : item]));
    }

    /**
     * Generate a promo code
     *
     * @param {object} options
     * @param {number=} options.blocks Number of character per block
     * @param {number=} options.blockLength Number of block
     * @param {string=} options.chars Characters to use for generating code
     * @returns {string}
     */
    static generatePromoCode(options = {}) {
        const { blocks = 3, blockLength = 4, chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' } = options;

        const randomBlock = () => Array.from({ length: blockLength }, () => chars[Math.floor(Math.random() * chars.length)]).join('');

        return Array.from({ length: blocks }, randomBlock).join('-');
    }

    static generateDeepLinkUrl(options = {}) {
        const queryString = new URLSearchParams(options).toString();
        return `${DEEPLINK_URL}?${queryString}`;
    }

    static hasRole(user, roleId) {
        return user.roles?.some((role) => role.role_id === roleId);
    }
}
