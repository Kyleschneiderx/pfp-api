import { check } from 'express-validator';

export default ({ database }) => [
    check('user').custom(async (value) => {
        if (!(await database.models.PfPlans.count({ where: { user_id: value } }))) {
            throw new Error('User does not have a personalized PF plan.');
        }

        return true;
    }),
];
