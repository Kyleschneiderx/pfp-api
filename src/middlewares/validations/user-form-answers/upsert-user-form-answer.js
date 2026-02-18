import { body } from 'express-validator';

// Validation rules for upserting user form answers
const upsertUserFormAnswerValidation = ({ database }) => [
    body('pf_plan_daily_id').isInt({ gt: 0 }).withMessage('PF plan daily id is required.'),
    body('custom_form_id')
        .isInt({ gt: 0 })
        .withMessage('Custom form id is required.')
        .custom(async (value, { req }) => {
            if (!(await database.models.CustomForms.count({ where: { id: value } }))) {
                throw new Error('Custom form does not exist.');
            }

            return true;
        }),
    body('answers').isArray({ min: 1 }).withMessage('Answers is required.'),
    body('answers.*.question_id').isString().withMessage('Question id is required.'),
    body('answers.*.answer').isString().withMessage('Answer is required.'),
];

export default upsertUserFormAnswerValidation;
