export default class SelectionController {
    constructor({ selectionService }) {
        this.selectionService = selectionService;
    }

    async handleSelectionsRoute({ req, res }) {
        return res.json({
            data: await this.selectionService.getSelections(req.query),
        });
    }

    async handleCreateExerciseCategoryRoute({ req, res }) {
        const category = await this.selectionService.createExerciseCategory({
            value: req.body.name,
        });

        return res.status(201).json(category);
    }

    async handleUpdateExerciseCategoryRoute({ req, res, exerciseCategory }) {
        const category = await this.selectionService.updateExerciseCategory(exerciseCategory, {
            value: req.body.name,
        });

        return res.json(category);
    }

    async handleRemoveExerciseCategoryRoute({ res, exerciseCategory }) {
        await exerciseCategory.destroy();

        return res.json({ msg: 'Successfully removed category.' });
    }

    async handleCreateContentCategoryRoute({ req, res }) {
        const category = await this.selectionService.createContentCategory({
            value: req.body.value,
            description: req.body.description,
            questionId: req.body.question_id,
        });

        return res.status(201).json(category);
    }

    async handleUpdateContentCategoryRoute({ req, res, contentCategory }) {
        const category = await this.selectionService.updateContentCategory(contentCategory, {
            value: req.body.value,
            description: req.body.description,
            questionId: req.body.question_id,
        });

        return res.json(category);
    }

    async handleRemoveContentCategoryRoute({ res, contentCategory }) {
        await this.selectionService.removeContentCategory(contentCategory);

        return res.json({ msg: 'Successfully removed category.' });
    }

    async handleGetRolePermissionsRoute({ req, res }) {
        const permissions = await this.selectionService.getRolePermissions(req.params.role);

        return res.json({ data: permissions });
    }

    async handleUpdateRolePermissionRoute({ req, res, permission }) {
        const rolePermission = await this.selectionService.updateRolePermission({
            role_id: req.params.role,
            permission_id: permission.id,
            is_active: req.body.is_active,
        });

        return res.json(rolePermission);
    }
}
