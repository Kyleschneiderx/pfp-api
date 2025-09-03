import crypto from 'crypto';
import { v7 as uuid } from 'uuid';

class KeyManager {
    constructor({ model, masterKey }) {
        this.model = model;
        this.masterKey = Buffer.from(masterKey, 'base64');
        this.keys = new Map();
    }

    wrapKey(masterKeyBuf, dataKeyBuf) {
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv('aes-256-gcm', masterKeyBuf, iv);
        const ct = Buffer.concat([cipher.update(dataKeyBuf), cipher.final()]);
        const tag = cipher.getAuthTag();
        return Buffer.from(
            JSON.stringify({
                iv: iv.toString('base64'),
                tag: tag.toString('base64'),
                ciphertext: ct.toString('base64'),
            }),
        ).toString('base64');
    }

    unwrapKey(masterKeyBuf, wrappedB64) {
        const obj = JSON.parse(Buffer.from(wrappedB64, 'base64').toString());
        const iv = Buffer.from(obj.iv, 'base64');
        const tag = Buffer.from(obj.tag, 'base64');
        const ct = Buffer.from(obj.ciphertext, 'base64');
        const decipher = crypto.createDecipheriv('aes-256-gcm', masterKeyBuf, iv);
        decipher.setAuthTag(tag);
        const key = Buffer.concat([decipher.update(ct), decipher.final()]);
        return key;
    }

    encrypt(dataKeyBuf, plaintextBuf) {
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv('aes-256-gcm', dataKeyBuf, iv);
        const ct = Buffer.concat([cipher.update(plaintextBuf), cipher.final()]);
        const tag = cipher.getAuthTag();
        return {
            ciphertext: ct.toString('base64'),
            iv: iv.toString('base64'),
            tag: tag.toString('base64'),
        };
    }

    decrypt(dataKeyBuf, ciphertextB64, ivB64, tagB64) {
        try {
            const iv = Buffer.from(ivB64, 'base64');
            const tag = Buffer.from(tagB64, 'base64');
            const ct = Buffer.from(ciphertextB64, 'base64');
            const decipher = crypto.createDecipheriv('aes-256-gcm', dataKeyBuf, iv);
            decipher.setAuthTag(tag);
            const pt = Buffer.concat([decipher.update(ct), decipher.final()]);
            return pt?.toString();
        } catch (error) {
            return null;
        }
    }

    async init() {
        const rows = await this.model.findAll();

        rows.forEach((r) => {
            try {
                const dataKey = this.unwrapKey(this.masterKey, r.encrypted_key);
                this.keys.set(r.key_id, {
                    key: dataKey,
                    isActive: r.is_active,
                    createdAt: r.created_at,
                });
            } catch (err) {
                console.error('Failed to unwrap DEK', r.key_id, err);
            }
        });

        if (!rows.length) {
            await this.rotate();
        }

        return this;
    }

    getActiveKey() {
        console.log('key entries here', this.keys.entries());
        const activeKey = this.keys.entries()?.find((entry) => {
            const meta = entry[1];

            return meta.isActive;
        });

        if (activeKey) {
            return { keyId: activeKey[0], ...activeKey[1] };
        }

        return null;
    }

    getKeyById(keyId) {
        const meta = this.keys.get(keyId);
        if (!meta) return null;
        return meta;
    }

    async rotate() {
        const newKeyId = uuid();

        if (!this.masterKey) throw new Error('Master key not loaded');

        const newDek = crypto.randomBytes(32);

        const wrapped = this.wrapKey(this.masterKey, newDek);

        await this.model.sequelize.transaction(async (t) => {
            await this.model.update({ is_active: false }, { where: { is_active: true }, transaction: t });
            await this.model.create({ key_id: newKeyId, encrypted_key: wrapped, is_active: true }, { transaction: t });
        });

        this.keys.forEach((value, key, map) => {
            map.set(key, { ...value, isActive: false });
        });
        this.keys.set(newKeyId, { key: newDek, isActive: true, createdAt: new Date() });

        return { ok: true, newKeyId };
    }

    async reload() {
        await this.init();

        return this;
    }
}

export default KeyManager;
