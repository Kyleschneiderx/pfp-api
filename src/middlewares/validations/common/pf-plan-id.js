import { param, body } from 'express-validator';
import { ADMIN_ACCOUNT_TYPE_ID, ROLES } from '../../../constants/index.js';

const verifyPfPlanExist = async (pfPlanService, pfPlanId, isAdmin, withArchive) => {
    let isExist = false;
    if (isAdmin) {
        isExist = withArchive ? await pfPlanService.isPfPlanExistByIdWithArchive(pfPlanId) : await pfPlanService.isPfPlanExistById(pfPlanId);
    } else {
        isExist = await pfPlanService.isPublishedPfPlanExistById(pfPlanId);
    }

    if (!isExist) {
        throw new Error('PF Plan does not exist.');
    }
};

const customValidation =
    ({ pfPlanService }) =>
    async (value, { req }) => {
        if (!value) return;

        let withArchive = false;

        try {
            withArchive = JSON.parse(req.query.with_archive);
        } catch (e) {
            /** empty */
        }

        await verifyPfPlanExist(
            pfPlanService,
            value,
            req.roles?.some((r) => [ROLES.ADMIN, ROLES.PROVIDER].includes(r)),
            withArchive,
        );
    };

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
        .custom(customValidation({ pfPlanService }));

    return rule;
};
