import CustomFormResource from '../resources/custom-form-resource.js';

export default class CustomFormController {
    constructor({ customFormService }) {
        this.customFormService = customFormService;
    }

    async handleGetCustomFormsRoute({ req, res }) {
        const list = await this.customFormService.list({
            auth: req.auth,
            ...req.query,
        });
        const { data, ...metadata } = list;
        return res.json({ data: CustomFormResource.collection(data), ...metadata });
    }

    async handleGetCustomFormRoute({ res, customForm }) {
        return res.json({ data: new CustomFormResource(customForm).toJSON() });
    }
}
