import { ROLES, SYSTEM_AUDITS } from '../../constants/index.js';
import CustomFormResource from '../../resources/custom-form-resource.js';

export default class CustomFormControllerAdmin {
    constructor({ customFormService, loggerService }) {
        this.customFormService = customFormService;
        this.loggerService = loggerService;
    }

    async handleCreateCustomFormRoute({ req, res }) {
        const payload = { ...req.body };
        if (typeof payload.schema === 'string') {
            try {
                payload.schema = JSON.parse(payload.schema);
            } catch {
                payload.schema = req.body.schema;
            }
        }
        const providerId = req.auth.roles.includes(ROLES.PROVIDER) ? req.auth.user_id : null;

        const customForm = await this.customFormService.create({
            ...payload,
            provider_id: providerId,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_CUSTOM_FORM, {
            resource_id: customForm.id,
            resource_type: customForm.constructor.getTableName(),
            identifier: customForm.identifier,
        });

        return res.status(201).json({ data: new CustomFormResource(customForm).toJSON() });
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

    async handleUpdateCustomFormRoute({ req, res, customForm }) {
        const payload = { ...req.body };
        if (payload.schema !== undefined && typeof payload.schema === 'string') {
            try {
                payload.schema = JSON.parse(payload.schema);
            } catch {
                payload.schema = req.body.schema;
            }
        }
        customForm = await this.customFormService.update(customForm, payload);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_CUSTOM_FORM, {
            resource_id: customForm.id,
            resource_type: customForm.constructor.getTableName(),
            identifier: customForm.identifier,
        });

        return res.json({ data: new CustomFormResource(customForm).toJSON() });
    }

    async handleRemoveCustomFormRoute({ req, res, customForm }) {
        await this.customFormService.remove(customForm);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_CUSTOM_FORM, {
            resource_id: customForm.id,
            resource_type: customForm.constructor.getTableName(),
            identifier: customForm.identifier,
        });

        return res.json({ msg: 'Successfully removed custom form.' });
    }
}
