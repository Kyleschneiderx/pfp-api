import { body } from 'express-validator';

export default () => [
    body('bladder_diary_enabled').optional().isBoolean().withMessage('Bladder diary enabled must be a boolean').toBoolean(),
    body('bowel_diary_enabled').optional().isBoolean().withMessage('Bowel diary enabled must be a boolean').toBoolean(),
];
