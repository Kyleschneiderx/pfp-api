export default ({ Workouts }) => ({
    create: async (count = 1, options = {}) => {
        const now = new Date();
        const rows = Array.from({ length: count }, (_, i) => ({
            name: options.name || `Test Workout ${i + 1}`,
            description: options.description ?? 'Test Description',
            status_id: options.status_id ?? 5,
            is_premium: options.is_premium ?? false,
            photo: options.photo ?? null,
            created_at: now,
            updated_at: now,
        }));

        const result = await Workouts.bulkCreate(rows, { hooks: false });
        return result.length === 1 ? result[0] : result;
    },
});
