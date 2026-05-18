import * as commonValidation from '../common/index.js';

export default ({ customFormService }) => [
    commonValidation.providerOwnershipValidation({
        param: 'customForm',
        load: (id) => customFormService.getByPk(id),
    }),
];
