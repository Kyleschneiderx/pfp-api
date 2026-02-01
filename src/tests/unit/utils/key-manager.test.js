import { jest } from '@jest/globals';
import crypto from 'crypto';
import KeyManager from '../../../utils/key-manager.js';

describe('KeyManager', () => {
    const masterKey = crypto.randomBytes(32).toString('base64');
    const mockModel = {
        findAll: () => Promise.resolve([]),
        sequelize: { transaction: (fn) => fn({}) },
        update: () => Promise.resolve(),
        create: () => Promise.resolve(),
    };

    describe('encrypt and decrypt', () => {
        it('roundtrips plaintext', () => {
            const km = new KeyManager({ model: mockModel, masterKey });
            const dataKey = crypto.randomBytes(32);
            const plaintext = Buffer.from('secret data', 'utf8');
            const { ciphertext, iv, tag } = km.encrypt(dataKey, plaintext);
            const decrypted = km.decrypt(dataKey, ciphertext, iv, tag);
            expect(decrypted).toBe('secret data');
        });
    });

    describe('wrapKey and unwrapKey', () => {
        it('roundtrips data key', () => {
            const km = new KeyManager({ model: mockModel, masterKey });
            const masterKeyBuf = Buffer.from(masterKey, 'base64');
            const dataKey = crypto.randomBytes(32);
            const wrapped = km.wrapKey(masterKeyBuf, dataKey);
            const unwrapped = km.unwrapKey(masterKeyBuf, wrapped);
            expect(unwrapped).toEqual(dataKey);
        });
    });

    describe('getActiveKey', () => {
        it('returns null when no keys', () => {
            const km = new KeyManager({ model: mockModel, masterKey });
            km.keys = new Map();
            expect(km.getActiveKey()).toBe(null);
        });
        it('returns active key when present', () => {
            const km = new KeyManager({ model: mockModel, masterKey });
            const keyBuf = crypto.randomBytes(32);
            km.keys.set('key-1', { key: keyBuf, isActive: false, createdAt: new Date() });
            km.keys.set('key-2', { key: keyBuf, isActive: true, createdAt: new Date() });
            const result = km.getActiveKey();
            expect(result).toEqual({ keyId: 'key-2', key: keyBuf, isActive: true, createdAt: expect.any(Date) });
        });
    });

    describe('getKeyById', () => {
        it('returns null for unknown key', () => {
            const km = new KeyManager({ model: mockModel, masterKey });
            expect(km.getKeyById('unknown')).toBe(null);
        });
        it('returns key metadata when found', () => {
            const km = new KeyManager({ model: mockModel, masterKey });
            const meta = { key: Buffer.alloc(32), isActive: true, createdAt: new Date() };
            km.keys.set('key-1', meta);
            expect(km.getKeyById('key-1')).toEqual(meta);
        });
    });

    describe('init', () => {
        it('loads keys from model', async () => {
            const wrappedKey = (() => {
                const km = new KeyManager({ model: mockModel, masterKey });
                return km.wrapKey(Buffer.from(masterKey, 'base64'), crypto.randomBytes(32));
            })();
            const modelWithRows = {
                ...mockModel,
                findAll: () =>
                    Promise.resolve([
                        {
                            key_id: 'k1',
                            encrypted_key: wrappedKey,
                            is_active: true,
                            created_at: new Date(),
                        },
                    ]),
            };
            const km = new KeyManager({ model: modelWithRows, masterKey });
            await km.init();
            expect(km.getActiveKey()).not.toBeNull();
        });
    });

    describe('rotate', () => {
        it('creates new key and deactivates old', async () => {
            const updateFn = jest.fn().mockResolvedValue(undefined);
            const createFn = jest.fn().mockResolvedValue(undefined);
            const model = {
                ...mockModel,
                update: updateFn,
                create: createFn,
            };
            const km = new KeyManager({ model, masterKey });
            km.keys.set('old', { key: Buffer.alloc(32), isActive: true, createdAt: new Date() });
            const result = await km.rotate();
            expect(result.ok).toBe(true);
            expect(result.newKeyId).toBeDefined();
        });
    });

    describe('decrypt', () => {
        it('returns ciphertext when decryption fails', () => {
            const km = new KeyManager({ model: mockModel, masterKey });
            const dataKey = crypto.randomBytes(32);
            const result = km.decrypt(dataKey, 'invalid-b64', 'invalid', 'invalid');
            expect(result).toBe('invalid-b64');
        });
    });
});
