import { param, body } from 'express-validator';
import { ADMIN_ACCOUNT_TYPE_ID } from '../../../constants/index.js';

export default ({ pfPlanService, field = 'id', isRequired = true, isBody = false }) => {
    let rule = param(field);

    if (isBody) rule = body(field);

    if (isRequired) {
        rule.exists({ values: 'falsy' });
    } else {
        rule.optional().notEmpty();
    }

    rule.withMessage('PF Plan id is required.')
        .customSanitizer((value) => (value === 'null' ? null : Number(value)))
        .custom(async (value, { req }) => {
            if (value === null) {
                return true;
            }

            let withArchive = false;

            try {
                withArchive = JSON.parse(req.query.with_archive);
            } catch (e) {
                /** empty */
            }

            let isPfPlanExist = null;

            if (req.auth.account_type_id === ADMIN_ACCOUNT_TYPE_ID) {
                isPfPlanExist =
                    !isBody && withArchive ? await pfPlanService.isPfPlanExistByIdWithArchive(value) : await pfPlanService.isPfPlanExistById(value);
            } else {
                isPfPlanExist = await pfPlanService.isPublishedPfPlanExistById(value);
            }

            if (!isPfPlanExist) {
                throw new Error('PF Plan does not exist.');
            }

            return true;
        });

    return rule;
};
