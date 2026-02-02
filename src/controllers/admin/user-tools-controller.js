import { SYSTEM_AUDITS } from '../../constants/index.js';
import UserToolsResource from '../../resources/user-tools-resource.js';

export default class UserToolsControllerAdmin {
    constructor({ userToolsService, loggerService }) {
        this.userToolsService = userToolsService;
        this.loggerService = loggerService;
    }

    async handleGetUserToolsRoute({ req, res }) {
        const userId = req.query.user_id ?? req.body.user_id;
        const record = await this.userToolsService.get(userId);
        return res.json({ data: new UserToolsResource(record).toJSON() });
    }

    async handleUpdateUserToolsRoute({ req, res }) {
        const userId = req.body.user_id ?? req.query.user_id;
        const data = {
            user_id: userId,
            bladder_diary_enabled: req.body.bladder_diary_enabled,
            bowel_diary_enabled: req.body.bowel_diary_enabled,
        };
        const { record } = await this.userToolsService.upsert(data);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_USER_TOOLS, {
            resource_id: record.id,
            resource_type: record.constructor.getTableName(),
            ...(record.user_id !== req.auth.user_id && { target_user_id: record.user_id }),
        });

        return res.status(200).json({ data: new UserToolsResource(record).toJSON() });
    }
}
