import { Sequelize, DataTypes } from 'sequelize';
import config from '../../configs/sequelize.js';
import * as models from '../../database/models/index.js';

const sequelize = new Sequelize(config.settings);

Object.keys(models).forEach((key) => models[key](sequelize, DataTypes));

Object.keys(sequelize.models).forEach(async (key) => {
    if (sequelize.models[key].associate !== undefined) {
        sequelize.models[key].associate();
    }

    sequelize.models[key].prototype.decryptData = function () {
        const { keyManager } = sequelize.models.EncryptKeys;

        const encryptMeta = this?.encrypt_meta;

        if (!encryptMeta) return;

        Object.keys(encryptMeta).forEach((metaKey) => {
            const meta = encryptMeta[metaKey];
            if (!meta?.kid) return;

            const encryptKey = keyManager.getKeyById(meta.kid);

            if (!encryptKey?.key) return;

            let decryptedData = keyManager.decrypt(encryptKey.key, this[metaKey], meta.iv, meta.tag);

            // console.log('here', encryptKey);
            try {
                decryptedData = JSON.parse(decryptedData);
            } catch (e) {
                /** empty */
            }

            this.dataValues[metaKey] = decryptedData;
            this._previousDataValues[metaKey] = decryptedData;
        });
    };
});

export default sequelize;
