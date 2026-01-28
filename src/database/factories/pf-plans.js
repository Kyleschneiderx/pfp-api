export default ({ PfPlans }) => ({
    create: async (count = 1, options = {}) => {
        const now = new Date();
        const rows = Array.from({ length: count }, (_, i) => ({
            name: options.name || `Test PF Plan ${i + 1}`,
            description: options.description ?? 'Test Description',
            content: options.content ?? 'Content',
            status_id: options.status_id ?? 5,
            is_custom: options.is_custom ?? false,
            user_id: options.user_id ?? null,
            photo: options.photo ?? null,
            created_at: now,
            updated_at: now,
        }));

        const result = await PfPlans.bulkCreate(rows, { hooks: false });
        return result.length === 1 ? result[0] : result;
    },
});
