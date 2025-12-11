import { body } from 'express-validator';

export default ({ selectionService }) => {
    const rules = [];

    rules.push(
        body('name')
            .trim()
            .exists({ values: 'falsy' })
            .withMessage('Name is required.')
            .isString()
            .withMessage('Name should be string.')
            .isLength({ max: 100 })
            .withMessage('Name should not exceed 100 characters.')
            .custom(async (value, { req }) => {
                if (await selectionService.isExerciseCategoryExistByValue(value, req.params.exerciseCategory)) {
                    throw new Error('Exercise category already exist.');
                }
                return true;
            }),
    );

    return rules;
};
