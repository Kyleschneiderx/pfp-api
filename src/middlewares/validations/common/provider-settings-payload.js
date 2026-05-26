import { body } from 'express-validator';

export default ({ helper, field = 'settings' }) =>
    body(field)
        .customSanitizer((value) => helper.parseJsonValue(value))
        .custom((settings) => {
            if (!helper.isPlainObject(settings)) {
                throw new Error('Settings should be an object.');
            }

            if (settings.in_person_visit !== undefined && helper.normalizeBoolean(settings.in_person_visit) === undefined) {
                throw new Error('In-person visit should be boolean.');
            }

            return true;
        });
